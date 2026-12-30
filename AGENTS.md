# AGENTS.md — astra-dsh-compaction-babeltele

## Scope

An experimental compaction backend for the Astra harness: the host model
re-encodes a compactable range into a dense notation that the model reads back
at inference, published as `@astra-lab-group/astra-dsh-compaction-babeltele`.

Out of scope, deliberately: the compaction seam and its trigger policies
(`@astra-lab-group/astra-dsh-compaction`, which this package is a backend for),
and the session log itself (`astra-dsh-session`).

## Working style

- `npm run build` compiles; `npm run typecheck` checks without emitting;
  `npm test` runs the suite; `pnpm eval` runs the evaluation harness.
- Changes go to `development`. `main` takes pull requests only; a release
  is a tag on `main` whose version matches `package.json`.
- `README.md` / `README.zh.md` stay paired: after restructuring headings,
  run `python3 scripts/check-pairing.py --write` to re-record.
- The toolchain is declared, not discovered: every gate runs through
  `sh scripts/ci/intoolchain.sh <command>`, which resolves `pnpm`, `node` and
  `python` from `.guix/manifest.scm` at the commit `.guix/channel-pin` names.
- This backend is never the default: the loader refuses a profile that selects
  it without `experimental: true`. Do not add a path that makes it default.
