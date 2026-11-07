# Architecture

This document records the technical shape of piopiano and the reasoning behind the main decisions. It is the companion to the feature documents, which say what the app does; this says how.

## Stack

- **Elm** for the whole user interface and all domain logic: library, step model, practice engine, progress, sections, bundle format.
- **TypeScript** only for the thin bridges Elm cannot reach itself: MIDI, audio, storage, file import/export, and the notation renderer. Each bridge is one module under `src/web/bridges/`, talks to Elm through ports, and has no domain logic of its own.
- **OpenSheetMusicDisplay (OSMD)** renders MusicXML to SVG. It is wrapped in a custom element, `<score-sheet>`, so that Elm treats it like any other HTML node.
- **Vite** builds and serves the app. **Biome** formats and lints TypeScript; **elm-format** and **elm-review** do the same for Elm.
- **elm-test** for Elm unit tests, **Vitest** for TypeScript unit tests, **Playwright** for end-to-end tests.
- **Mise** pins the Node version; **lefthook** runs formatting and linting before each commit; **GitHub Actions** runs everything on push.

## Where the step model comes from

The step model (the sequence of steps, each with its notes, hand, duration, and tempo) is derived from OSMD's parsed score rather than from a second MusicXML parser written in Elm.

Reasons:

- The cursor the user sees _is_ OSMD's iterator over the score. If the step model were produced by a separate parser, every disagreement between the two (repeats, grace notes, voices, tuplets) would show up as a cursor drifting away from the sound. Deriving the steps from the same iterator makes "step _n_" and "cursor position _n_" the same thing by construction.
- OSMD already expands repeats and jumps into performance order, handles ties and chords across voices, and exposes tempo changes. Reproducing that is a large project with no user-visible benefit.

The cost is that the step model is built in TypeScript inside the renderer bridge. That code does nothing but walk the iterator and emit plain JSON; Elm decodes the JSON into the `Score.Step` type and owns everything from there.

The timeline is extracted when a piece is opened, not when it is added, so adding files to the library is fast and does not depend on rendering.

## Elm application shape

One `Browser.application` with URL routing (`/`, `/piece/:id`, `/settings`). The model holds the library, settings, instrument state, and the state of the currently open piece, if any.

Modules are grouped by domain rather than by layer:

- `Score.*`: the step model and operations on it (hand filtering, section slicing, playback scheduling, key finding).
- `Practice.*`: the pure state machine for Practice mode. It receives steps and played notes and produces the next state and any effects (advance, flag wrong note, finished). It has no knowledge of MIDI, audio, or the DOM.
- `Progress.*`: attempts, their storage shape, and mastery calculations.
- `Library.*`, `Section.*`, `Settings.*`: the persistent user data and its JSON codecs.
- `Bundle.*`: the export/import format, built from the codecs above.
- `Page.*`: views and update logic for each route.
- `Ports.elm`: every port, in one place, each documented.

Pure logic is tested with elm-test. Views are tested end to end.

## Bridges and ports

Elm sends every message through one outgoing port and receives every event through one incoming port. `src/web/main.ts` offers each outgoing message to the bridges in turn, and each bridge handles the messages meant for it and emits events of its own. The port messages are tagged JSON values, decoded in Elm with explicit decoders, so a mistake in a bridge fails loudly in development.

- **midi**: lists inputs and outputs, reports connection changes, forwards note-on and note-off with the time they arrived, sends notes to the chosen output. Elm decides which input is active; the bridge only listens to the one it is told to. Each note-on also holds a screen wake lock for a couple of minutes, since browsers do not count MIDI input as user activity. It implements a `MidiBackend` interface. The browser implementation uses the Web MIDI API; the mobile builds will provide a native implementation behind the same interface.
- **audio**: a built-in synthesizer on the Web Audio API, used for playback and for sounding the user's notes when wanted. Playback of a scheduled sequence runs on the audio clock with a look-ahead scheduler, and reports the current step index back to Elm.
- **storage**: IndexedDB, through a small set of stores (pieces, sections, attempts, settings). Elm sends a full record on each change; the bridge writes it and acknowledges.
- **files**: reading picked files (decompressing `.mxl`), downloading the export bundle, reading an import bundle.
- **score-sheet**: the custom element wrapping OSMD. Elm sets the MusicXML string and cursor index as properties and attributes; the element emits `score-loaded` with the step model, `score-error`, and `measure-selected`.

## Data model

Persistent records, all with string ids (UUIDs) so that merging bundles from different devices never collides:

- `Piece { id, title, composer, fileName, musicXml, chosenKey, addedAt, lastOpenedAt }`
- `Section { id, pieceId, name, startMeasure, endMeasure, chosenKey, createdAt, updatedAt }`, where `chosenKey` in both is the key the user picked, or their choice of no key, and is absent when the app's own key is shown. Records from older bundles have no `chosenKey` and decode as absent.
- `Attempt { id, pieceId, sectionId, mode, hands, tempoPercent, accuracy, wrongNotes, stepsPlayed, startedAt, durationMs }`
- `Settings { soundOutput, preferredInputs, hearOwnNotes, appearance }`, where `preferredInputs` lists the names of MIDI inputs the user has chosen, most recent first. Names are used rather than ids because Web MIDI port ids are not guaranteed to stay the same between sessions or browsers.

A bundle is `{ formatVersion, exportedAt, pieces, sections, attempts, settings }`. Import merges by id: a record with an id already present replaces it if newer, judged by `lastOpenedAt` for pieces and `updatedAt` for sections; attempts are merged as a set by id.

Scores are stored as the original MusicXML text (decompressed from `.mxl` if needed). The step model is not stored; it is recomputed from the score when the piece is opened. Keys are not stored either: they are worked out from the step model, and only a key the user chose is kept.

## Mobile plan

The web app will be wrapped with Capacitor for iOS and Android. Three things change for mobile and are isolated now:

- **MIDI**: a Capacitor plugin implementing `MidiBackend` over CoreMIDI (iOS) and the Android MIDI API, chosen at startup based on the platform.
- **Files**: the file picker and bundle download go through the platform's share and document-picker APIs instead of `<input type="file">` and `<a download>`.
- **Audio**: the Web Audio API is available in both platforms' web views; MIDI output through the plugin is the preferred sound source on mobile.

Everything else, including storage, is unchanged, because IndexedDB is available in the web views.
