---

paths:
- "benchmarks/**"

---

# Benchmarks

- Entry points (`run-…`, `check-…`, `compare-…`, `build-…`, `convert-…`), the thread scripts they start, and the JSON data files stay at the top of `benchmarks/`, because `package.json`, the README and the notes name them by path and they find `reference-scores/` and `.cache/` from their own folder. The modules they use go in the folder of what they measure, as `docs/harmonic-analysis-engine.md` lists them.
- File names are kebab-case.
