import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import type { Agent } from '@deepseek-ai/dsh-agent'
import BasicCompactionEngine from 'astra-dsh-compaction'
import type { SummarizationInput, SummaryResult } from 'astra-dsh-compaction/summary'

/**
 * Declared capabilities (see the distribution contract): lossy by
 * construction, not human-auditable. Cross-model reading is possible (the
 * paper's finding) but pair-sensitive, so model dependence is declared
 * conservatively.
 */
export const capabilities = {
  lossless: false,
  auditable: false,
  modelDependent: true,
} as const

/**
 * The BabelTele instruction: re-encode the conversation into a dense notation
 * whose only reader is a model. Re-derived from the BabelTele concept
 * (arXiv 2606.19857); no paper code is used.
 */
export const BABELTELE_INSTRUCTION = [
  'Re-encode the preceding conversation into your own dense compact notation.',
  'Rules: drop prose and pleasantries; keep every fact, decision, identifier,',
  'path, command, number, and unresolved question; use your own symbols;',
  'emit only the notation, never an explanation. The reader is a model,',
  'not a human: readability is not required, decodability is.',
].join(' ')

/**
 * Experimental backend: prompt-driven dense encoding. No external service and
 * no local encoder — it uses only the host LLM seam.
 *
 * Hard constraints (contract): never the default; a model switch requires a
 * new declaration; decision records make the non-auditable trade visible.
 */
export class BabelTeleCompactionEngine extends BasicCompactionEngine {
  protected override async summarize(
    input: SummarizationInput,
    agent: Agent,
    signal?: AbortSignal,
  ): Promise<SummaryResult> {
    const ctx = (this as unknown as { ctx: { llm: { stream: (options: unknown) => AsyncIterable<{ type: string; text?: string }> } } }).ctx
    const options = (agent as unknown as { options?: { provider?: string; model?: string } }).options
    const target = options?.provider !== undefined && options?.model !== undefined
      ? { provider: options.provider, model: options.model }
      : undefined
    if (target === undefined) {
      throw new Error('babeltele: no provider/model on the agent options')
    }
    const messages = [
      ...input.messages,
      { role: 'user', content: [{ type: 'text', text: BABELTELE_INSTRUCTION }] },
    ]
    let output = ''
    const stream = ctx.llm.stream({
      provider: target.provider,
      model: target.model,
      messages,
      purpose: 'compaction',
      sessionId: agent.session.id,
      ...(signal === undefined ? {} : { signal }),
    })
    for await (const chunk of stream) {
      if (chunk.type === 'text' && typeof chunk.text === 'string') output += chunk.text
    }
    if (output.trim().length === 0) {
      throw new Error('babeltele: encoder produced no notation')
    }
    const blocks: ContentBlock[] = [{ type: 'text', text: output }]
    return {
      summary: blocks,
      provider: target.provider,
      model: target.model,
      rawOutput: blocks,
      llmStreamCall: true,
    }
  }
}

export default BabelTeleCompactionEngine
