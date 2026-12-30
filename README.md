---
description: "An experimental compaction backend for Astra Harness: the host model re-encodes context into a dense notation for a model reader."
kind: "package-reference"
---

# astra-dsh-compaction-babeltele

English | [中文](README.zh.md)

## Summary


The experimental BabelTele compaction backend: the host model re-encodes context into a dense notation for a model reader. NEVER the default; not human-auditable; model-dependent.

The toolchain is the distribution manifest: `guix shell -m ../astra-harness/.guix/manifest.scm`.

See `docs/design/` for the contract (English and Chinese).
## Table of Contents

## Dev Note

Build and test with the repository's standard workflow (`pnpm run build`, `pnpm run test`); see `AGENTS.md` for the loop.

## Model Experience

### Request context and condition

#### What the model sees

Its own dense notation in place of the compacted range: a single LLM call re-encodes the range into the model's own shorthand, and the same model reads it back at inference. No external service, no local encoder — only the host `ctx.llm`.

#### Token effect

Shrinks the range substantially; the instruction asks for dense notation and the evaluation harness measures characters, estimated tokens and identifier retention. The saving is the point of the backend, and it is lossy by construction.

#### KV Cache effect

Replacing earlier request tokens invalidates reuse from the first shadowed node onward. A session that already carries summaries from an earlier backend keeps them, and that switch point is where the prefix stops being reusable.

## Known Limitations and Deferred Work

- **Never the default** — the loader refuses a profile that selects this backend without an explicit `experimental: true` flag.
- **Not human-auditable** — the notation cannot be read by a person, so what was compressed away cannot be audited.
- **Model-dependent** — decode quality depends on the encoding/reading model pair; cross-model transfer varies strongly and is not a promise. A session that forked to a different model must re-declare the backend.
- **No tools of its own** — retrieval falls back to the base compaction tool.
