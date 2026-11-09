# piopiano

Learn piano pieces from your own MusicXML scores with a MIDI keyboard: see the notation, listen at any tempo, practice step by step with the score waiting for the right notes, divide pieces into your own sections, and track your progress. All data stays on the device and can be exported as one file.

The product is described in [`docs/`](docs/): [foundation](docs/foundation.md), [feature descriptions](docs/features/), [soundness criteria](docs/soundness.md), and [architecture](docs/architecture.md).

## Repository layout

- `src/elm/` — the Elm application: domain logic, pages, and the port protocol.
- `src/web/` — TypeScript entry point, the bridges (MIDI, audio, storage, files, assistant), and the `<score-sheet>` custom element around OpenSheetMusicDisplay.
- `tests/` — Elm unit tests (elm-test).
- `e2e/` — Playwright end-to-end tests and score fixtures.
- `scripts/` — the build script for the built-in pieces' analyses.
- `public/built-in/` — the built-in pieces, their manifest, and their analyses.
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

To try the assistant against a server that does not answer the browser's CORS requests, let the development server forward to it. Put the server's address in a `.env.local` file, which is not committed:

```bash
OLLAMA_PROXY_TARGET=https://ollama.example.org
```

Then enter `/ollama` as the server address in the app's settings, along with the username and password if the server asks for them.

## Checks

```bash
npm run lint        # Biome, elm-review, elm-format
npm run typecheck   # TypeScript
npm test            # elm-test and Vitest
npm run test:e2e    # Playwright (builds and serves the app first)
npm run format      # fix formatting
```

Lefthook runs the formatters on staged files before each commit. GitHub Actions runs every check on push.

The built-in pieces in `public/built-in/` ship with their sight-reading analyses in `analyses.json`. After adding or changing a built-in piece, or changing the analyser version, rebuild the file and commit it. Only new and changed pieces are analysed:

```bash
npm run analyse:built-ins
```

`npm run check:built-ins`, which CI runs, fails if any shipped analysis is missing or out of date.

The end-to-end tests also check the keys the app works out against reference scores whose keys are known, listed in `e2e/key-reference.json`. The scores themselves are not in the repository; put each one at `e2e/reference-scores/<folder>/score.mxl` to include it, and the tests for missing scores are skipped.

Likewise, they check suggested sections against expert phrase annotations in the [DCML corpora](https://github.com/DCMLab/dcml_corpora) of piano music by Schumann, Grieg, Chopin, and Tchaikovsky, whose licence keeps them out of the repository. To include them, clone the corpora and build the reference set with MuseScore 4 installed (set `MSCORE` if its command is not in the usual macOS location):

```bash
node e2e/build-phrase-reference.ts path/to/schumann_kinderszenen path/to/grieg_lyric_pieces path/to/chopin_mazurkas path/to/tchaikovsky_seasons
```

This writes each score and its phrase starts to `e2e/reference-scores/phrases/`. The test reports how many suggested section starts fall on a phrase start and writes each piece's results to `test-results/phrase-reference.json`.

## Build

```bash
npm run build
```

The output in `dist/` is a static site. Mobile builds (Capacitor) are planned; see the architecture document.
