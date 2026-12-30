import type { ContentBlock } from '@deepseek-ai/dsh-llm'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { Context } from '@deepseek-ai/cordis'
import BasicCompactionEngine from '@astra-lab-group/astra-dsh-compaction'
import type { SummarizationInput, SummaryResult } from '@astra-lab-group/astra-dsh-compaction/summary'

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
 * The instruction and its version live in `prompt.ts`: the wording is part of
 * the contract, so it carries a version and a digest that decision records and
 * evaluation reports can name.
 */
export {
  BABELTELE_INSTRUCTION,
  PROMPT_VERSION,
  declarePrompt,
  promptDigest,
} from './prompt.ts'
import { BABELTELE_INSTRUCTION, PROMPT_VERSION, promptDigest } from './prompt.ts'

/**
 * Experimental backend: prompt-driven dense encoding. No external service and
 * no local encoder — it uses only the host LLM seam.
 *
 * Hard constraints (contract): never the default; a model switch requires a
 * new declaration; decision records make the non-auditable trade visible.
 */
export class BabelTeleCompactionEngine extends BasicCompactionEngine {
  /** Recorded on every decision: which prompt, and which model pair, wrote it. */
  readonly provenance = {
    promptVersion: PROMPT_VERSION,
    promptDigest: promptDigest(),
  }

  constructor(ctx: Context, config: Record<string, unknown> = {}) {
    if ((config as { experimental?: boolean }).experimental !== true) {
      throw new Error('babeltele is experimental: set experimental: true to select it')
    }
    super(ctx, config)
  }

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
