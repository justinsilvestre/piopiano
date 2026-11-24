---

paths:
- "src/state/harmonicAnalysis/**/*.ts"

---

# Harmonic analysis folders

`docs/harmonic-analysis-engine.md` describes how the engine works and which folder holds each part.

- The engine works an analysis out from the notes. The top of `harmonicAnalysis/` holds the analysis as the app reads it, and `patterns/` the music vocabulary both use. A module that only the engine needs goes under `engine/`.
- `engine/layers/` has one folder per layer or kind of reading the engine hears. `engine/ranking/` and `engine/collections/` hold what every layer uses, and `engine/expectations/` and `engine/output/` read what the layers worked out. A new module goes in the folder of the subject it serves. The top of `engine/` holds only the engine itself, the hypotheses and their revisions, and the test helpers every folder uses.
- Nothing outside `engine/output/` imports from it. Its modules read what the engine has worked out, for the worker, the screen and the checks, and the engine never depends on them.
