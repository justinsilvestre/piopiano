# piopiano

Learn piano pieces from your own MusicXML scores with a MIDI keyboard: see the notation, listen at any tempo, practice step by step with the score waiting for the right notes, divide pieces into your own sections, and track your progress. All data stays on the device and can be exported as one file.

The product is described in [`docs/`](docs/): [foundation](docs/foundation.md), [feature descriptions](docs/features/), [soundness criteria](docs/soundness.md), and [architecture](docs/architecture.md).

## Repository layout

- `src/state/` — the app's state and all its domain logic, as pure functions, with Redux actions and updates; unit tests sit beside each module.
- `src/view/` — the React components that draw the state.
- `src/core/` — general helpers on lists, maps, sets, JSON decoding, time, and random numbers.
- `src/web/` — the entry point, the browser side of the app's effects (MIDI, audio, storage, files, assistant, and more, in `src/web/effects/`), and the `<score-sheet>` custom element around OpenSheetMusicDisplay.
- `src-tauri/` — the Tauri project that wraps the built site as a desktop app: its settings, icons, and Rust entry point.
- `e2e/` — Playwright end-to-end tests and score fixtures.
- `e2e-desktop/` — a smoke test of the built desktop app.
- `scripts/` — the build script for the built-in pieces' analyses, and the code that runs parts of the app in Node.
- `benchmarks/` — measurements of key finding and section suggestions against local reference scores.
- `public/built-in/` — the built-in pieces, their manifest, their grades, and their exercise index.
- `docs/` — product documentation.

## Setup

Requires [Mise](https://mise.jdx.dev/), which installs the pinned versions of Node and Rust. Rust is needed only for the desktop app, as are the [system packages Tauri lists for your platform](https://tauri.app/start/prerequisites/) and, on Linux, the ALSA headers (`libasound2-dev` on Debian and Ubuntu).

```bash
mise install && npm install
```

## Development

```bash
npm run dev
```

Serves on all interfaces, so another device on the LAN can open the app at `http://<your-ip>:5173`. MIDI access in the browser needs a secure context: `localhost` works directly; for another device use HTTPS or a browser flag that treats the LAN origin as secure.

```bash
npm run dev:desktop
```

Opens the desktop app on the same development server, which it starts itself, so stop `npm run dev` first. The app reloads as the web code changes and is rebuilt when the Rust code does.

In development, a **Feedback** button in the bottom-left corner sends a note together with a log of recent MIDI activity and of the app's actions and effects to the dev server, which saves it as `docs/feedback-<time>.tmp.md`. This is meant for testing on a device without developer tools, such as a tablet.

Also in development only, `/dev/exercises` shows three example exercises for each pattern of a level, picked from the exercise index, with each one's source, measures, tempo, adaptations, and patterns. The picks stay the same until **Shuffle** is pressed, so reloading the page after `npm run analyse:built-ins` shows comparable examples from the rebuilt index. In a production build the address shows "Not found".

Likewise, `/dev/scales` shows every scale and arpeggio of a scales level with its score, kinds, speed, and the number of notes the score reader found.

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
npm run test:desktop  # smoke test of the desktop app (build it first)
cargo test --manifest-path src-tauri/Cargo.toml  # the desktop app's Rust tests
npm run format      # fix formatting
```

Lefthook runs the formatters on staged files before each commit. GitHub Actions runs every check on push, apart from the Rust tests and the desktop smoke test, which the Desktop workflow runs.

The desktop smoke test launches the app that `npm run build:desktop` built and checks that it opens and draws a score. It runs on Linux only, and needs [`tauri-driver`](https://tauri.app/develop/tests/webdriver/) (`cargo install tauri-driver --locked`) and `WebKitWebDriver` (the `webkit2gtk-driver` package on Debian and Ubuntu). Without a display, run it as `xvfb-run npm run test:desktop`. The Desktop workflow runs it whenever a pull request changes `src-tauri/`, `e2e-desktop/`, or the dependencies.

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

The output in `dist/` is a static site.

```bash
npm run build:desktop
```

Builds the site and then the desktop app for the platform you are on, and writes its installers to `src-tauri/target/release/bundle/`: a `.dmg` on macOS, `.msi` and `.exe` installers on Windows, and `.deb`, `.rpm`, and AppImage packages on Linux. The desktop app reaches MIDI through its own Rust code rather than Web MIDI, which has not yet been tried with a real keyboard. Mobile apps are planned; see the architecture document.

## Releases

1. Set the new version in `package.json` and in `src-tauri/Cargo.toml`.
2. Tag that commit `v<version>` and push the tag.

The Desktop workflow then builds the app on macOS (for both Apple silicon and Intel), Windows, and Linux, and attaches the installers to a draft release on GitHub, to be reviewed and published by hand.

### Still to do before a public release

The installers are not signed, so macOS blocks the downloaded app until the user allows it in System Settings, and Windows warns of an unknown publisher. Linux needs nothing.

- **Sign and notarize the macOS app.** This needs a membership of the Apple Developer Program and a Developer ID Application certificate from it. Give the Desktop workflow the certificate and the notarization credentials as repository secrets, passed to the build step under the names in [Tauri's guide to signing for macOS](https://tauri.app/distribute/sign/macos/).
- **Sign the Windows installers.** This needs a code-signing certificate from a certificate authority, or a signing service such as Azure Trusted Signing. Set it up in `bundle.windows` in `src-tauri/tauri.conf.json`, as in [Tauri's guide to signing for Windows](https://tauri.app/distribute/sign/windows/).
- **Settle the app's identifier**, `com.justinsilvestre.piopiano` in `src-tauri/tauri.conf.json`. The operating system keeps the app's data under it, so changing it after people have installed the app leaves their library behind.
- **Replace the placeholder icon.** Its source is `src-tauri/app-icon.svg`. With a square image of 1024 pixels or an SVG in its place, `npx tauri icon <file>` writes every size to `src-tauri/icons/`; delete the `android` and `ios` folders it adds there until the mobile apps exist.
