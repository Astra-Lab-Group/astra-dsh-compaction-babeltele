import { describe, expect, it } from 'vitest'
import BabelTeleCompactionEngine, { BABELTELE_INSTRUCTION, capabilities } from '../src/index.ts'
import BasicCompactionEngine from '@astra-lab-group/astra-dsh-compaction'

// Unit surface: the experimental constraints and the encoder prompt.
// Decoding behaviour is model-dependent by design and is evaluated
// experimentally, not asserted here.

type Summarize = (
  input: { messages: readonly { role: string; content: readonly { type: string; text?: string }[] }[] },
  agent: unknown,
  signal?: AbortSignal,
) => Promise<{ summary: { type: string; text?: string }[]; provider: string; model: string }>

describe('babeltele backend', () => {
  it('extends the distribution engine', () => {
    expect(Object.getPrototypeOf(BabelTeleCompactionEngine.prototype)).toBe(BasicCompactionEngine.prototype)
  })

  it('declares the non-auditable, model-dependent capabilities', () => {
    expect(capabilities).toEqual({ lossless: false, auditable: false, modelDependent: true })
  })

  it('instructs the encoder to emit notation for a model reader', () => {
    expect(BABELTELE_INSTRUCTION).toContain('dense compact notation')
    expect(BABELTELE_INSTRUCTION).toContain('readability is not required')
    expect(BABELTELE_INSTRUCTION).toContain('decodability is')
  })

  it('refuses to encode without a routed model', async () => {
    const summarize = (BabelTeleCompactionEngine.prototype as unknown as { summarize: Summarize }).summarize
    await expect(
      summarize.call({ ctx: { llm: { stream: () => [] } } }, { messages: [] }, {}, undefined),
    ).rejects.toThrow('no provider/model')
  })
})
