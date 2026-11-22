# BabelTele compaction (experimental)

Status: contract. Scope: an experimental `CompactionBackend` that re-encodes a compactable range into a compact, model-readable notation that sacrifices human readability. Derived from the BabelTele concept (arXiv 2606.19857, "Large Language Models Do Not Always Need Readable Language"); the prompt design is ours, no paper code is used.

## Mechanism

The range is replaced by a notation the **model itself** produces: a single LLM call asks the host model to re-encode the range into its own dense form, preserving semantic content while discarding ordinary prose. Decoding happens at inference: the model reads its own notation back. There is no external service and no local program: the backend uses only the host `ctx.llm` service, the same one the lossy default uses.

## Capabilities

| capability | value | consequence |
|---|---|---|
| `lossless` | **false** | detail is deliberately discarded |
| `auditable` | **false** | humans cannot read the notation: the user cannot audit what was compressed away |
| `modelDependent` | **true** | decoding quality depends on the encoding/reading model pair. The paper's cross-model experiments show a different model *can* read another's notation, but transfer is not universal: it varies strongly with which model compresses and which reads. Declared `true` conservatively; the practical risk is degraded decode quality, not guaranteed illegibility. |

## Prompt versioning

The instruction is contract, not configuration. It carries a version
(`babeltele/v1`) and a digest; a session records the pair, and a wording change
is a version bump. The module `src/prompt.ts` is the only place the wording
lives, and `declarePrompt()` is what a decision record or an evaluation report
should cite.

## Evaluation

`pnpm eval` runs `scripts/eval.ts` over a fixture conversation and compares the
lossy baseline, a deterministic proxy encoding, and (when a route is
configured) the model's own encoding. It reports characters, an estimated token
count and identifier retention. The proxy stands in when no model is available:
it is a measurement of the encoding target, not a claim about the model.
Nothing in the harness calls a model unless `BABELTELE_EVAL_LLM=1` and
`AIGATE_BASE_URL` / `AIGATE_EXECUTABLE_KEY` are set.

## Hard constraints

1. **Never the default.** The loader refuses a profile that selects this backend without an explicit experimental flag.
2. **Model switch requires re-declaration.** A session that forked to a different model must re-declare the backend: cross-model reading is possible but pair-sensitive, so another model's decode quality is not a promise.
3. **No silent use.** Decision records carry `backend: babeltele`, `auditable: false`; the log makes the trade visible.
4. **Retrieval falls back to the base tool.** This backend contributes no tools of its own.

## Configuration

```yaml
- id: astra-compaction
  config:
    backend: babeltele
    experimental: true        # required; without it the loader refuses
    lossyFallback: true       # keep the default as the recovery path
```

## Why it exists

It is an empirical probe: how far can context shrink while the model still recovers semantics? It is not a production default and never becomes one without the auditability question being answered.

## Non-goals

- No claim of fidelity: the notation is lossy by construction.
- No new retrieval interface.
- No external API, no local encoder: prompt-driven only.

## Removal condition

Delete this plugin when the experiment concludes, or when a model-independent, auditable dense representation replaces it.
