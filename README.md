# piopiano

Learn piano pieces from your own MusicXML scores with a MIDI keyboard: see the notation, listen at any tempo, practice step by step with the score waiting for the right notes, divide pieces into your own sections, and track your progress. All data stays on the device and can be exported as one file.

The product is described in [`docs/`](docs/): [foundation](docs/foundation.md), [feature descriptions](docs/features/), [soundness criteria](docs/soundness.md), and [architecture](docs/architecture.md).

## Repository layout

- `src/state/` — the app's state and all its domain logic, as pure functions, with Redux actions and updates; unit tests sit beside each module.
- `src/view/` — the React components that draw the state.
- `src/core/` — general helpers on lists, maps, sets, JSON decoding, time, and random numbers.
- `src/web/` — the entry point, the browser side of the app's effects (MIDI, audio, storage, files, assistant, and more, in `src/web/effects/`), and the `<score-sheet>` custom element around OpenSheetMusicDisplay.
- `e2e/` — Playwright end-to-end tests and score fixtures.
- `scripts/` — the build script for the built-in pieces' analyses, and the code that runs parts of the app in Node.
- `benchmarks/` — measurements of key finding, section suggestions, and the harmonic analysis engine against local reference scores.
- `public/built-in/` — the built-in pieces, their manifest, their grades, and their exercise index.
- `docs/` — product documentation.

## Setup

Requires [Mise](https://mise.jdx.dev/), which installs the pinned Node version.

```bash
mise install && npm install
```

## Development

```bash
npm run dev
```

Serves on all interfaces, so another device on the LAN can open the app at `http://<your-ip>:5173`. MIDI access in the browser needs a secure context: `localhost` works directly; for another device use HTTPS or a browser flag that treats the LAN origin as secure.

In development, a **Feedback** button in the bottom-left corner sends a note together with a log of recent MIDI activity and of the app's actions and effects to the dev server, which saves it as `docs/feedback-<time>.tmp.md`. This is meant for testing on a device without developer tools, such as a tablet.

Also in development only, `/dev/exercises` shows three example exercises for each pattern of a level, picked from the exercise index, with each one's source, measures, tempo, adaptations, and patterns. The picks stay the same until **Shuffle** is pressed, so reloading the page after `npm run analyse:built-ins` shows comparable examples from the rebuilt index. In a production build the address shows "Not found".

Likewise, `/dev/scales` shows every scale and arpeggio of a scales level with its score, kinds, speed, and the number of notes the score reader found.

`/analysis` shows the harmonic analysis screen for one passage, the opening of Clementi's Sonatina in C major, both as the analysis engine works it out from the notes and as written by hand. Nothing in the app links to it yet. The engine and the example are in `src/state/harmonicAnalysis/`.

To see what the engine concludes about a passage without the screen, run:

```bash
node scripts/harmonic-analysis-checks.ts [steps.json[:measures] ...]
```

This prints the keys and chords the engine hears, and checks that need no expert analysis to compare against: how the music answered what the reading expects, whether each cadence comes to rest, and the notes and events the reading does not account for. Each report is also written to `.cache/harmonic-analysis-checks/`. Without arguments it reads the Clementi passage.

To make sure a change to the engine's code changes none of its conclusions, record what it concludes before the change and check against that afterwards:

```bash
node scripts/harmonic-analysis-digests.ts record   # before the change, on the code you start from
npm run check:analysis-digests                      # after it
```

The check runs the engine on a few passages and names the first event at which any of them differs. Passages whose scores are not on your machine are skipped.

To try the assistant against a server that does not answer the browser's CORS requests, let the development server forward to it. Put the server's address in a `.env.local` file, which is not committed:

```bash
OLLAMA_PROXY_TARGET=https://ollama.example.org
```

Then enter `/ollama` as the server address in the app's settings, along with the username and password if the server asks for them.

## Checks

```bash
npm run lint        # Biome
npm run typecheck   # TypeScript
npm test            # Vitest
npm run test:e2e    # Playwright (builds and serves the app first)
npm run format      # fix formatting
```

Lefthook runs the formatters on staged files before each commit. GitHub Actions runs every check on push.

The built-in pieces in `public/built-in/` ship already analysed for sight-reading: `exercise-index.json` holds the excerpts that exercises are chosen from, and `piece-grades.json` each piece's grade. `scripts/built-in-score-hashes.json` records which version of each score was analysed. After adding or changing a built-in piece, or changing either version in the code (`version` in `src/state/sightReading/analysis.ts` for how pieces are segmented and their candidate excerpts described, `indexingVersion` in `src/state/sightReading/pieceIndex.ts` for what is worked out from the candidates, such as the levels' fits and the grades), rebuild these files and commit them. Only new and changed pieces are analysed:

```bash
npm run analyse:built-ins
```

The script keeps two caches in `.cache/`, which git ignores, and prints its progress as it goes:

- **`built-in-extractions/`** holds the steps and measures read from each score. A score is read again only when it changes or the bundled extraction code does: the script bundles `src/web/score-extraction.ts` and what it imports with Vite and hashes the bundle, so edits to other web code invalidate nothing. Scores are read on several threads at once, each with its own jsdom window.
- **`built-in-analyses/`** holds each piece's candidates. A piece is segmented again only when what was read from its score or `version` in `analysis.ts` changes; a change to `indexingVersion` in `pieceIndex.ts` alone re-indexes the whole library from the kept candidates in seconds.

Without the caches, a rebuild reads and segments every score, which is much slower than a run that finds them warm. To try an analysis change quickly, analyse a few pieces afresh and leave the others as they were; don't commit what this writes:

```bash
npm run analyse:built-ins -- --sample=40                    # a fixed sample from every grade, mostly short pieces
npm run analyse:built-ins -- --only=<piece id>,<piece id>   # the named pieces
```

These pieces' candidates are worked out again even when nothing is out of date, and they are not kept, so an experiment without a new `version` in `analysis.ts` leaves the cache as it was.

`npm run check:built-ins`, which CI runs, fails if any shipped analysis is missing or out of date.

## Benchmarks

Key finding and section suggestions are measured against reference scores whose answers are known. The scores are not in the repository, because of their licences; put them in `benchmarks/reference-scores/`, which is ignored by git. Run the measurements with:

```bash
npm run bench:references
```

This reads each score with the app's own code in Node, reports the shares of keys found and of suggested sections that start on an expert's phrase start, and fails if either falls short of the soundness criteria. Each piece's results are written to `test-results/reference-benchmarks.json`. The first run reads every score, which takes a few minutes; later runs reuse what was read, unless a score or the code that reads scores has changed.

- **Keys.** The scores with known keys are listed in `benchmarks/key-reference.json`. Put each one at `benchmarks/reference-scores/<folder>/score.mxl`.
- **Harmonic analysis.** `npm run bench:analysis -- <folder>` runs the analysis engine over whole pieces of a reference set, given the path of the [When in Rome](https://github.com/MarkGotham/When-in-Rome) corpus's `Corpus` folder, and compares the readings it offers with each expert's Roman-numeral analysis in RomanText format. The set, declared in `benchmarks/reference-set.ts`, holds Mozart and Beethoven sonata movements and the themes of variation sets that two experts analysed independently, along with pieces in `benchmarks/reference-scores/` that one expert analysed; the themes' scores are read from `.cache/tavern-scores/` (or `--tavern <folder>`), the Beethoven movements' from `.cache/beethoven-scores/` (or `--beethoven <folder>`), and a piece whose score is missing is left out with a notice. The Beethoven scores are DCML's own MuseScore files converted to MusicXML with MuseScore 4 by `node benchmarks/convert-beethoven-scores.ts <Corpus folder> <DCML beethoven_piano_sonatas/MS3 folder>`, which converts only the scores not yet converted and writes a `manifest.tsv` with each score's source file and hash. Each piece is analysed from its first measure to its end, or to the end of its theme, as written: each measure once, the last of each set of endings, without repeats. Every figure is a share of the music's duration, for keys and for chords, by kind of piece and by piece, and the report gives what the engine offers before what it prefers. It first gives how often each expert's key and chord are among the readings the engine offers, at the time a passage is heard and in hindsight. Then, where the two experts name the same reading: how much of it the engine offers and prefers; how it parts from them, most serious first (offered while the passage was heard and dropped once the whole piece is heard, never offered, offered but not preferred), with the time offered only in hindsight; how soon it comes to offer their reading (by the passage's first note, within a beat, by the passage's end, later, or never); and the same shares with "offered" corrected as a user would see it, counting unlikely chords the engine still follows and leaving out spans it never brought up to date. Where the experts differ, it says whether the engine offers both readings, one, or neither; it then gives how many keys and chords the engine offers per moment where the experts differ beside where they agree, also with chords of the same root counted once, and how much of the music it leaves without any chord. Then come how far the experts agree with each other, and last how often the reading the engine prefers is the expert's. For a kind of piece with one expert, that expert's readings stand in for the shared ones. A further section takes the moments where an expert labels a single idea, such as an applied dominant, a Neapolitan, or a change of key, and says what the engine does there. Another compares the engine's cadences with the experts' cadences: DCML's own cadence labels, read from DCML's harmonies tables in a `dcml` folder two levels above the `Corpus` folder (or `--dcml <folder>`), the TAVERN encoders' marks of where phrases end, and, for the other experts, cadences derived from their numerals. It says whether the engine names each cadence at the time and in hindsight, prefers it, or drops it, and counts the cadences it names where no expert gives one, per minute of music and as places. Each piece's report lists the places where the experts agree and the engine prefers another reading, those it never offers first. It also lists the places where the engine prefers the experts' chord but has another member in the bass than theirs, and says where a bass on the experts' note stands among the engine's readings of the bass there: never opened, set aside, offered behind its bass, missing because its chord lacks that member, or taken as the bass while the chord keeps another member. A piece whose analysis does not clearly line up with its score's measures is listed and left out of the totals. `--set core`, the default, runs a quick subset in about two minutes and `--set full` every piece but the held-out ones; `--set held-out` runs five Mozart sonatas and the Beethoven sonata movements, set aside for the end of a stage of work, and writes only their totals by kind; `--measures <n>` stops each piece after its first measures, `--only <text>` runs the pieces whose name holds the text, and `--threads <n>` sets how many pieces are analysed at once. The reports are written to `.cache/harmonic-analysis-agreement/`, and `summary.json` there holds every figure of the summary. The summary counts the places behind each way the engine parts from the experts' shared reading, a place being an unbroken stretch of a piece, and shows how much each figure varies from piece to piece within a kind; each piece's report lists every such place, the most serious first and then the longest. To judge a change to the engine, keep the `summary.json` of a run before it and run `node benchmarks/compare-summaries.ts <before.json> <after.json>`, which prints each figure before and after, with the change, in the summary's order (`--changed` leaves out figures that stayed the same). An expert's analysis is one reading of a piece, and experts differ from each other, so full agreement is not the aim and the benchmark sets no threshold: compare the summary before and after a change to the engine, and against how far the experts agree with each other, which `npm run bench:analysts <folder>` measures on every piece of the corpus that two or more of them analysed. `npm run check:label-free` runs the checks that need no expert's analysis (how often the preferred reading changes, how much music is left without a chord or key, readings preferred only in hindsight, and readings offered per moment) over a spread of library pieces declared in `scripts/unanalysed-pieces.ts`, in about twenty seconds once their scores are extracted. It writes `summary.md` and `summary.json` to `.cache/harmonic-analysis-spread/`, and `compare-summaries.ts` compares two runs' `summary.json` in the same way.
- **Looking at a place on the analysis screen.** In development, the analysis screen can open a passage of the harmonic-analysis reference set, with each expert's chords and keys as rows beside the app's readings. Prepare the passage with `npm run analysis:passage -- <Corpus folder> "<piece>" [--until <measure>]`, naming the piece as `benchmarks/reference-set.ts` does (such as `"Mozart K545/1"` or `"Beethoven WoO_64 theme"`); this writes it to `.cache/analysis-passages/` and prints its address. Then open `/analysis?passage=<name>&measure=<m>&beat=<b>` on the development server: the app analyses the passage in the browser and puts the cursor at that measure and beat. Once a piece's whole passage is prepared, its report from `npm run bench:analysis` gives the address of each place it lists. Production builds do not open prepared passages.
- **Grades.** `benchmarks/grade-reference.json` lists built-in pieces with a published grade and its source: an ABRSM syllabus grade from 1990 on where there is one, otherwise Henle's level h converted as round(1.4 h − 0.4), otherwise Piano Street's level. Pieces whose sources disagree by more than two grades are left out, with the reason. A Vitest test checks the shipped grades against this list, so it needs no reference scores.
- **Phrases.** The phrase reference set is built from expert phrase annotations in the [DCML corpora](https://github.com/DCMLab/dcml_corpora) of piano music by Schumann, Grieg, Chopin, and Tchaikovsky. Clone the corpora and build the set with MuseScore 4 installed (set `MSCORE` if its command is not in the usual macOS location):

  ```bash
  node benchmarks/build-phrase-reference.ts path/to/schumann_kinderszenen path/to/grieg_lyric_pieces path/to/chopin_mazurkas path/to/tchaikovsky_seasons
  ```

  This writes each score and its phrase starts to `benchmarks/reference-scores/phrases/`. When the set is present, the end-to-end tests also check that suggestions for its longest pieces appear within a second in the app.

## Build

```bash
npm run build
```

The output in `dist/` is a static site. Mobile builds (Capacitor) are planned; see the architecture document.
