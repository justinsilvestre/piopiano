---

paths:
- "src/state/harmonicAnalysis/**/*.ts"
- "benchmarks/**/*.ts"
- "scripts/harmonic-analysis-*.ts"

---

# Harmonic analysis engine

The engine listens to a piece note by note and offers one or more readings of each passage: which key it is in and which chord is sounding. It gives each reading a likelihood and revises them as the music goes on. It does not produce one analysis, and it is not judged as if it did.

## What counts as success

**The authority is the section "Harmonic analysis" of `docs/soundness.md`. Read it before you measure the engine, tune a cost or margin, or change how readings are offered, ranked, or dropped.** In short:

- **Harmonic analysis has no answer key.** Trained musicians often hear the same passage differently, and a listener's understanding of a passage changes as more of the piece is heard.
- **An expert's analysis is one trained musician's reading, not a target to match in full.** Success is that the engine's readings are ones a trained musician would find reasonable, offered at the point where a listener could hear them, without hiding a reasonable reading or burying it among far-fetched ones.
- **The checks in that section are evidence to weigh together, with a person's judgement.** No figure is a score to push up. The checks themselves will change as we learn what they show.

## How to read a benchmark figure

- **How far two experts agree with each other is the most we can expect the engine's preferred reading to agree with either of them.** Nobody has published this figure for classical piano music, so we measure it with `npm run bench:analysts <When in Rome Corpus folder>`. The engine's agreement with experts comes from `npm run bench:analysis`.
- **Measured on 2026-11-16** over 149 pairs of independent analyses, by share of the music's duration: two experts name the same chord (root and triad quality) for 96% of variation sets, 90% of Mozart's sonatas, 87% of Chopin's pieces, and 84% of Beethoven's sonatas. They name the same key for 92% of Mozart's sonatas and 76% of Beethoven's and of Chopin's. About half of their disagreement is the same chord read in another key. These figures compare one expert's labels with another's, so they sit beside the engine's figure for its preferred reading. How far experts agree when every reading the engine offers is counted has not been measured yet.
- **What the engine offers comes before what it prefers.** When it parts ways with two experts who agree, the most serious case is a reading it offered and later dropped, then one it never offered, and the mildest is one it offers but does not prefer. An expert writes knowing the whole piece, so ask how soon the engine comes to offer the expert's reading, not whether it is there the moment the passage sounds. Where experts differ, the engine should go on offering each of their readings, and a stretch where it offers no chord at all is reported on its own.
- **A figure of agreement with one expert means nothing on its own.** Show it beside the experts' agreement on the same pieces and beside the same figure before your change. A gap to 100% is not, by itself, an error of the engine.
- **No percentage is a target.** Each figure is read beside the experts' agreement on the same kind of piece. Figures from other sets of pieces, and published figures of other systems, cannot be compared with ours.
- **Where the engine differs from an expert, look at the passage before counting it wrong.** Does another expert, or the textbook, hear it the engine's way? Where experts differ, the engine should offer each of their readings. Never tune a cost or margin to make one expert's reading win there.
- **A change is judged on all the checks together and on what it changed in actual passages.** It is not kept because one number went up, and a gain with one expert that comes from dropping another expert's reading is not a gain. When a check turns out to be misleading, undo what was decided on it.

## What follows for the code

- Nothing reads ahead: every part of the engine reads the music through `Heard` (`engine/observations/heard.ts`).
- Every definition and rule comes from a named source with its page, restated and never copied, and every cost says which rule it rests on.
- Constants in the engine are not fitted to one piece or one figure, and no switch that exists only for an experiment stays in `src/`. Run experiments from a copy or behind a change that is taken out again.
- The working notes are `docs/harmonic-analysis-plan.tmp.md` (the design), `docs/harmonic-analysis-tension.tmp.md` (tension and expectation), and `docs/harmonic-analysis-next-steps.tmp.md` (where things stand and what is open). They are not in the repository; where they are present, read the next-steps note first.
