import { createHash } from 'node:crypto'

/**
 * The prompt is part of the contract: changing its wording changes what the
 * model is asked to produce, so a session that switches model or prompt must
 * say so. The version is bumped by hand; the digest is what a session records.
 */
export const PROMPT_VERSION = 'babeltele/v1'

/** The re-encoding instruction. A reader of this notation is a model. */
export const BABELTELE_INSTRUCTION = [
  'Re-encode the preceding conversation into your own dense compact notation.',
  'Rules: drop prose and pleasantries; keep every fact, decision, identifier,',
  'path, command, number, and unresolved question; use your own symbols;',
  'emit only the notation, never an explanation. The reader is a model,',
  'not a human: readability is not required, decodability is.',
].join(' ')

/** Stable fingerprint of the instruction, for decision records and reports. */
export function promptDigest(instruction: string = BABELTELE_INSTRUCTION): string {
  return createHash('sha256').update(instruction, 'utf8').digest('hex').slice(0, 16)
}

/** Everything that must travel together for a reading model to decode. */
export interface PromptDeclaration {
  readonly version: string
  readonly digest: string
  readonly instruction: string
}

export function declarePrompt(instruction: string = BABELTELE_INSTRUCTION): PromptDeclaration {
  return { version: PROMPT_VERSION, digest: promptDigest(instruction), instruction }
}
