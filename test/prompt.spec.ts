import { describe, expect, it } from 'vitest'
import { BABELTELE_INSTRUCTION, PROMPT_VERSION, declarePrompt, promptDigest } from '../src/prompt.ts'

describe('the BabelTele prompt declaration', () => {
  it('carries a stable version and digest', () => {
    const declared = declarePrompt()
    expect(declared.version).toBe(PROMPT_VERSION)
    expect(declared.digest).toBe(promptDigest())
    expect(declared.digest).toMatch(/^[0-9a-f]{16}$/)
    expect(declared.instruction).toBe(BABELTELE_INSTRUCTION)
  })

  it('changes the digest when the wording changes, so a re-declaration is detectable', () => {
    const edited = `${BABELTELE_INSTRUCTION} Prefer symbols over words.`
    expect(promptDigest(edited)).not.toBe(promptDigest())
  })
})
