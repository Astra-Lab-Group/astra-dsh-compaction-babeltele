#!/usr/bin/env node
/**
 * BabelTele evaluation harness.
 *
 * Compares three encodings of the same conversation on measurable axes:
 *
 *   baseline   the lossy digest (what a summary would look like)
 *   proxy      a deterministic identifier-only encoding — stands in for the
 *              model's dense notation when no model is available
 *   model      the real instruction-driven encoding, when an LLM route is set
 *
 * Metrics are deliberately mechanical: characters, an estimated token count,
 * and identifier retention (paths, commands, numbers, quoted names). Fidelity
 * of *meaning* needs a reader model; the harness records the proxy numbers and
 * leaves the reading test to the caller. Nothing here calls a model unless
 * BABELTELE_EVAL_LLM=1 and AIGATE_BASE_URL / AIGATE_EXECUTABLE_KEY are set.
 */

import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BABELTELE_INSTRUCTION, PROMPT_VERSION, promptDigest } from '../src/prompt.ts'

interface Turn {
  role: string
  text: string
}

interface Metrics {
  chars: number
  estTokens: number
  identifiersKept: number
  identifiersTotal: number
  retention: number
}

const here = dirname(fileURLToPath(import.meta.url))

/** Paths, commands, numbers, dotted names and quoted strings. */
function identifiers(text: string): string[] {
  const patterns = [
    /\/[\w./-]{2,}/g, // paths
    /\b[a-z]+(?:-[a-z0-9]+)+\b/g, // hyphenated commands and flags
    /\b\d+(?:\.\d+)?\b/g, // numbers
    /\b[A-Z][A-Za-z0-9]+(?:[A-Z][a-z0-9]+)+\b/g, // CamelCase identifiers
    /"[^"]{2,40}"/g, // quoted strings
  ]
  const found = new Set<string>()
  for (const pattern of patterns) {
    for (const match of text.matchAll(pattern)) found.add(match[0])
  }
  return [...found]
}

function metrics(original: string, encoded: string): Metrics {
  const ids = identifiers(original)
  const kept = ids.filter((id) => encoded.includes(id)).length
  return {
    chars: encoded.length,
    estTokens: Math.ceil(encoded.length / 4),
    identifiersKept: kept,
    identifiersTotal: ids.length,
    retention: ids.length === 0 ? 1 : kept / ids.length,
  }
}

/** The lossy digest: one line per turn. */
function baseline(turns: Turn[]): string {
  return turns.map((t, i) => `${i + 1}. ${t.role} — ${t.text.length} chars`).join('\n')
}

/** Deterministic stand-in for the model's dense notation. */
function proxy(turns: Turn[]): string {
  const parts: string[] = []
  for (const turn of turns) {
    const ids = identifiers(turn.text)
    parts.push(`${turn.role[0]}:${ids.join('|')}`)
  }
  return parts.join(';')
}

async function modelEncoding(turns: Turn[]): Promise<string | undefined> {
  if (process.env.BABELTELE_EVAL_LLM !== '1') return undefined
  const base = process.env.AIGATE_BASE_URL
  const key = process.env.AIGATE_EXECUTABLE_KEY
  const model = process.env.AIGATE_EVAL_MODEL ?? 'auto/coding'
  if (!base || !key) {
    console.error('BABELTELE_EVAL_LLM=1 but AIGATE_BASE_URL / AIGATE_EXECUTABLE_KEY are unset')
    return undefined
  }
  const transcript = turns.map((t) => `${t.role}: ${t.text}`).join('\n')
  const response = await fetch(`${base.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      temperature: 0,
      messages: [
        { role: 'system', content: BABELTELE_INSTRUCTION },
        { role: 'user', content: transcript },
      ],
    }),
  })
  if (!response.ok) {
    console.error(`model encoding failed: ${response.status} ${await response.text()}`)
    return undefined
  }
  const body = (await response.json()) as { choices?: { message?: { content?: string } }[] }
  return body.choices?.[0]?.message?.content ?? undefined
}

async function main(): Promise<void> {
  const fixturePath = process.argv[2] ?? join(here, '..', 'test', 'fixtures', 'conversation.json')
  const turns = JSON.parse(await readFile(fixturePath, 'utf8')) as Turn[]
  const original = turns.map((t) => `${t.role}: ${t.text}`).join('\n')

  const encodings: { name: string; text: string }[] = [
    { name: 'baseline', text: baseline(turns) },
    { name: 'proxy', text: proxy(turns) },
  ]
  const modelled = await modelEncoding(turns)
  if (modelled !== undefined) encodings.push({ name: 'model', text: modelled })

  const rows = encodings.map((e) => ({ encoding: e.name, ...metrics(original, e.text) }))
  const report = {
    prompt: { version: PROMPT_VERSION, digest: promptDigest() },
    fixture: fixturePath,
    generatedAt: new Date().toISOString(),
    modelEncoded: modelled !== undefined,
    originalChars: original.length,
    rows,
  }

  const out = join(here, 'eval-report.json')
  await writeFile(out, `${JSON.stringify(report, null, 2)}\n`)
  console.table(rows)
  console.log(`report: ${out}`)
}

void main()
