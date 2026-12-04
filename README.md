# astra-dsh-compaction-babeltele

The experimental BabelTele compaction backend: the host model re-encodes context into a dense notation for a model reader. NEVER the default; not human-auditable; model-dependent.

Toolchain: `guix shell -m ../astra-harness/.guix/manifest.scm`. Contract: `docs/design/main.md`.

---

## 中文摘要

实验性的 BabelTele 压缩后端：由宿主模型把上下文重编码成供模型读取的稠密记法。**绝不作为默认**；不可人工审计，且依赖具体模型。
