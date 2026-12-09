# Architecture

This document records the technical shape of piopiano and the reasoning behind the main decisions. It is the companion to the feature documents, which say what the app does; this says how.

## Stack

- **TypeScript** throughout. All domain logic (library, step model, practice engine, progress, sections, bundle format) is pure functions under `src/state/`, with no knowledge of the DOM or of how the browser is reached.
- **Redux**, used in the style of the Elm architecture, holds the app's state; **React** draws it. The approach is described under "Application shape".
- **Effects** reach what the browser offers: MIDI, audio, storage, file import/export, and the notation renderer. Each kind is implemented by one module under `src/web/effects/`, which implements its part of the app's `Effects` interface with the app's own types and has no domain logic of its own.
- **OpenSheetMusicDisplay (OSMD)** renders MusicXML to SVG. It is wrapped in a custom element, `<score-sheet>`, so that the views treat it like any other HTML element.
- **Vite** builds and serves the app. **Biome** formats and lints.
- **Vitest** for unit tests, **Playwright** for end-to-end tests.
- **Mise** pins the Node version; **lefthook** runs formatting and linting before each commit; **GitHub Actions** runs everything on push.

## Where the step model comes from

The step model is the sequence of steps in performance order. Each step carries its notes, and for each note the hand, the voice, the notated value and its duration, whether it is tied from an earlier step, and any grace-note, ornament, or articulation marks; each step also carries the tempo, time signature, key signature, and clefs in effect, and the rests that precede it. It is derived from OSMD's parsed score rather than from a second MusicXML parser written in Elm.

Reasons:

- The cursor the user sees _is_ OSMD's iterator over the score. If the step model were produced by a separate parser, every disagreement between the two (repeats, grace notes, voices, tuplets) would show up as a cursor drifting away from the sound. Deriving the steps from the same iterator makes "step _n_" and "cursor position _n_" the same thing by construction.
- OSMD already expands repeats and jumps into performance order, handles ties and chords across voices, and exposes tempo changes. Reproducing that is a large project with no user-visible benefit.

The cost is that the step model is built from the renderer's own data structures, in `src/web/`. That code does nothing but walk the iterator and build the `Step` and `Measure` values of `src/state/score/`; the app owns everything from there.

The timeline is extracted when a piece is opened, not when it is added, so adding files to the library is fast and does not depend on rendering.

## Application shape

The app follows the Elm architecture, with Redux as the store:

- **The state** is one immutable value (`AppState` in `src/state/app/appState.ts`): the route, the stored data, the settings, the instrument state, the state of each screen, and the random seed that new ids come from. Routes are `/`, `/piece/:id`, `/settings`, `/sight-reading`, `/sight-reading/exercise`, and others for the library and scales.
- **Actions** say what happened: the user pressed a button, or something outside the app reported an event, such as stored data arriving or a key being played on the instrument. Each feature lists its actions in its `…ActionTypes.ts` and `…Actions.ts` files, which are gathered into `ActionType` and `actions` in `src/state/app/`.
- **Updates** are pure functions from a state and an action to the next state and a list of **effects**: data describing what to do outside the app, such as reading storage, playing sound, a timer, or a change of address.
- **Subscriptions** describe, as data, the outside events the current state listens to, such as a key press or a click outside an open menu.
- A Redux middleware performs the effects after each action, through the `Effects` interface (`src/state/app/effects.ts`), which `src/web/webEffects.ts` implements for the browser. Another middleware starts and stops listeners as the subscriptions change.
- **Views** are React components under `src/view/` that draw the state and dispatch actions.

Modules under `src/state/` are grouped by domain rather than by layer:

- `score/`: the step model and operations on it (hand filtering, section slicing, playback scheduling, key finding, section suggestions). `score/notation.ts` defines the notation details recorded on each step: note values, articulations, ornaments, clefs, and spellings. How keys, returning passages, and cadences are found is described in the doc comments of `score/keyFinding.ts`, `score/returns.ts`, and `score/cadences.ts`.
- `assistant/`: the prompt sent to the assistant, checks on its reply, and how its details are merged into a piece's.
- `practice/`: the pure state machine for Learn mode. It receives steps and played notes and produces the next state and any effects (advance, flag wrong note, finished). It has no knowledge of MIDI, audio, or the DOM.
- `play/`: scoring and timing for Perform mode, both pure. `play/engine.ts` matches each key press to the step whose due time is nearest, then scores the run for notes, timing, and flow. `play/timing.ts` works out the count-in, when each step is due, when the metronome clicks, and how early or late a press may be. `page/piecePlay.ts` runs Perform mode from the playback's and the instrument's events, and both the piece page and the exercise screen use it.
- `progress/`: attempts, their storage shape, and the scores and medals worked out from them.
- `sightReading/`: the logic behind sight-reading, pure like `practice/`. It covers the pattern catalog, the levels, cutting pieces into candidate excerpts, adapting an excerpt to a level, choosing the daily set, tracking standing, judging level checks, and the records it stores. The sight-reading section below describes each module.
- `library/`, `settings.ts`, `settings/`: the persistent user data and its JSON codecs; sections are in `library/section.ts`. `library/builtIn.ts` lists the built-in pieces, which are shipped with the app rather than stored.
- `bundle.ts`: the export/import format, built from the codecs above.
- `page/`: the state, actions, and update of each screen, whose views are under `src/view/page/`.
- `effects/`: the effects that reach outside the app, one kind per prefix: storage, MIDI, sound, files, scores, built-in pieces, and the assistant. For each kind, `…Effects.ts` declares its part of the `Effects` interface and builds its effects, `…EffectRunners.ts` performs them and turns what comes back into actions, and `…Actions.ts` holds those actions.
- `app/`: the root state, update, and subscriptions, and the machinery that performs effects.

`src/core/` holds general helpers on lists, maps, sets, JSON decoding, time, and random numbers.

Pure logic is tested with Vitest, in a test file beside each module. Views are tested with Vitest where they hold logic of their own, and end to end with Playwright.

## Effects in the browser

Each module under `src/web/effects/` implements one part of the `Effects` interface, such as `StorageEffects`, and `src/web/webEffects.ts` puts them together with navigation, timers, and the page's events. An update asks for something by returning an effect; the effect's runner calls the matching method and reports the answer, or the reason it failed, as an action. Events that arrive on their own, such as notes played on the instrument, reach the app through listeners subscribed when the store is created. These modules take and give the app's own types, so only what they read from outside the app, the stored records and the files shipped with the built-in pieces, is checked against a schema before the app uses it.

- **midi**: lists inputs and outputs, reports connection changes, forwards note-on and note-off with the time they arrived, sends notes to the chosen output. The app decides which input is active; the module only listens to the one it is told to. Each note-on also holds a screen wake lock for a couple of minutes, since browsers do not count MIDI input as user activity. It implements a `MidiBackend` interface. The browser implementation uses the Web MIDI API; the desktop and mobile apps will provide a native implementation behind the same interface.
- **audio**: a built-in synthesizer on the Web Audio API, used for playback and for sounding the user's notes when wanted. Playback of a scheduled sequence runs on the audio clock with a look-ahead scheduler that hands sounds to the audio system about a second early, so they stay on time while the page is busy, and reports the current step index back to the app as each step is heard. When playback starts, it also reports the wall-clock time at which the start of the sequence reaches the speakers, allowing for output latency. The MIDI module stamps key presses with the time the browser received them, on the same clock, so the app can line up the user's presses with the steps.
- **storage**: IndexedDB, through a small set of stores (pieces, sections, attempts, exercises, exercise attempts, analyses, and settings). The settings store also holds the sight-reading record and the assistant's password. The app sends a full record on each change; the module writes it and reports only a failure.
- **analysis**: reads a piece's MusicXML with OSMD, without displaying it, and returns the piece's step model and measures. It handles one piece at a time, so that pieces can be analysed for sight-reading without the user opening them.
- **excerpt**: runs the excerpt builder described below. Given a piece's MusicXML, a range of measures, and a list of adaptations, it returns the MusicXML of a sight-reading excerpt.
- **files**: reading picked files (decompressing `.mxl`), downloading the export bundle, reading an import bundle.
- **score-sheet**: the custom element wrapping OSMD. The views set the MusicXML string and cursor index as properties and attributes; the element emits `score-loaded` with the step model, `score-error`, and `measure-selected`.
- **assistant**: sends a request to the user's language model server and reports the reply or a failure. It lists the server's models and checks the connection. It knows nothing about music: the app gives it the prompt and the shape the reply must have.

## Assistant

The assistant is an Ollama server, or any server with Ollama's HTTP API, at an address the user enters. The app calls `/api/tags` to list models and `/api/chat` to fill in a piece's details. Requests pass a JSON schema as `format`, so the reply is JSON of a known shape rather than free text, and use `stream: true`, since proxies in front of such servers may cut off a long reply that is sent in one piece. Streams sometimes break off, so the app's request is tried up to three times before it is reported as failed.

### Reaching the server from a browser

A browser page may call another origin only if that server answers the CORS preflight request. Ollama does this for the origins listed in its `OLLAMA_ORIGINS` setting. A server behind a reverse proxy that requires a password must let the preflight `OPTIONS` request through without one, since browsers send it without credentials. In development, Vite's proxy can forward requests instead, which avoids CORS altogether. The desktop and mobile apps send these requests through Tauri's HTTP plugin, which runs outside the web view and is not subject to CORS.

Browsers refuse to send requests to addresses with a username and password written into them, so they are passed separately and sent in an `Authorization` header.

## Data model

Persistent records, all with string ids (UUIDs) so that merging bundles from different devices never collides:

- `Piece { id, title, composer, arranger, genre, period, fileName, musicXml, chosenKey, filledByAssistant, addedAt, lastOpenedAt }`, where `genre` and `period` are each one of a fixed set or absent, and `filledByAssistant` lists the details the assistant filled in that the user has not yet reviewed, each with where it came from. Records from older bundles have none of these and decode with no arranger, genre, or period and an empty list.
- `Section { id, pieceId, name, startMeasure, endMeasure, chosenKey, createdAt, updatedAt }`, where `chosenKey` in both is the key the user picked, or their choice of no key, and is absent when the app's own key is shown. Records from older bundles have no `chosenKey` and decode as absent.
- `Attempt { id, pieceId, sectionId, mode, hands, tempoPercent, accuracy, timing, wrongNotes, stepsPlayed, startedAt, durationMs }`. `timing` is the fraction of correct notes that were played on time. Only Play mode attempts have it, and only when at least one note was correct.
- `Settings { soundOutput, preferredInputs, hearOwnNotes, appearance, assistant }`, where `preferredInputs` lists the names of MIDI inputs the user has chosen, most recent first. Names are used rather than ids because Web MIDI port ids are not guaranteed to stay the same between sessions or browsers. `assistant` is `{ enabled, serverUrl, username, model, fillNewPieces }` and is absent in settings from older bundles.
- The assistant's password is kept in its own storage record, outside `settings.ts`, so that it never enters a bundle.
- `Exercise { id, pieceId, firstMeasure, lastMeasure, adaptations, level, patternIds, tempoBpm, musicXml, createdAt }`: one sight-reading excerpt. The first and last measures are counted in the order they are written in the source piece, starting from 0, as everywhere else in the app. The excerpt's MusicXML is kept so that its history survives a deleted source piece.
- `ExerciseAttempt { id, exerciseId, kind, notes, timing, flow, patternResults, tempoBpm, startedAt, durationMs }`, where `kind` is daily, extra, stretch, repeat, placement, or level check, `timing` is absent when no note was correct, and `patternResults` gives each pattern's correct and total note counts. Standing, streaks, and today's set are derived from these, as mastery is from attempts. Placement attempts count towards standing but not towards today's set or streaks; stretch attempts count towards today's set and streaks but not towards standing.
- `SightReading { level, levelSetAt, dailyGoal, tempoPreference, sources, playOtherHand }`: the user's current level and options. The level is stored rather than derived because it is the user's decision as much as the app's.
- `ScaleAttempt { id, itemId, kind, level, notes, timing, flow, tempoBpm, startedAt, durationMs }`: one scale or arpeggio played from memory. `itemId` names the scale or arpeggio by its shape, key, hands, and range, whatever level asks for it, and `kind` is daily, again, or level check. How well each scale or arpeggio is played and today's scales set are derived from these.
- `Scales { level, levelSetAt, dailyGoal }`: the user's scales level, absent until they choose one.
- `PieceIndex { pieceId, analyserVersion, grade, excerpts }` is a cache rather than user data: what sight-reading and the library need from a piece's analysis. `grade` is the piece's grade, with its harder passage if it has one, and `excerpts` are the piece's entries in the exercise index, described under Sight-reading. Indexes worked out on the device are stored by piece id, left out of bundles, cleared on import, and redone whenever the analyser version changes. The built-in pieces' analyses ship with the app instead, as described under Sight-reading.

Built-in pieces are not records in storage. They ship with the app as compressed MusicXML files, a manifest (id, title, composer, arranger, genre, period, license, source URL), and a list of collections in display order (id, title, description, and the ids of its pieces in the order of the set); the library merges them with the stored pieces, and sections, attempts, chosen keys, and exercises refer to them by their stable ids. A built-in piece's file never changes once shipped.

The manifest is read at startup, but a built-in file is fetched and unzipped only when it is needed: when the piece is opened, when an exercise is cut from it, and when its steps are extracted for analysis because no current analysis of it was shipped. The app holds the MusicXML of the open piece only. Requests that carry a score name either its text or a built-in file, and the browser side reads the file itself.

- `BuiltInChoice { id, chosenKey, lastOpenedAt }`: what the user chose for a built-in piece, stored in its own object store, since the piece itself is not stored.

A bundle is `{ formatVersion, exportedAt, pieces, builtInChoices, sections, attempts, exercises, exerciseAttempts, scaleAttempts, sightReading, scales, settings }`. Import merges by id: a record with an id already present replaces it if newer, judged by `lastOpenedAt` for pieces and `updatedAt` for sections; attempts, exercise attempts, and scale attempts are merged as sets by id. Of two sight-reading records, or two scales records, the one whose level was set later is kept. Built-in pieces are not exported, since every install has them, but the user's choices for them are.

Scores are stored as the original MusicXML text (decompressed from `.mxl` if needed). The step model is not stored; it is recomputed from the score when the piece is opened. Keys are not stored either: they are worked out from the step model, and only a key the user chose is kept.

## Sight-reading

Sight-reading exercises are excerpts of real pieces, rendered by the same `<score-sheet>` element as any score and run by the Play engine with the metronome. Exercises are built and selected in three stages:

- **Analysis**, in pure TypeScript under `src/state/sightReading/`, finds the candidate excerpts in each piece and records what selection needs to know about them.
- **The excerpt builder**, in TypeScript in the `src/web/excerpt*.ts` modules, writes the MusicXML of a chosen excerpt.
- **Selection and progression**, in pure TypeScript under `src/state/sightReading/`, adapts candidates to a level, chooses each day's exercises, and tracks the user's standing.

### Analysis

The pattern catalog (`sightReading/pattern.ts`) is a plain list. Each pattern has an id, a level, a kind, a name, an explanation, and a detector. The detectors, in the `sightReading/detect*.ts` modules, scan the step model and name the notes each pattern covers, so that an exercise's result can be credited to patterns note by note. `sightReading/level.ts` holds a table of the levels, with limits taken from the ABRSM piano sight-reading parameters listed in the soundness criteria, and uses it to decide whether a candidate fits a level.

`sightReading/cutting.ts` cuts a piece's step model at phrase boundaries into candidate excerpts of every length that some level allows. These candidates overlap heavily, so the analysis does its measuring one measure at a time rather than one candidate at a time. Each measure is measured once for each version of its music that a candidate needs: as written, and as each adaptation that changes notes or rhythm would leave it (`sightReading/part.ts`). A candidate's measurements are then added up from its measures' results (`sightReading/measured.ts`), and the candidates that start at the same measure are measured together, each longer one continuing from the shorter. This keeps the work on a long piece from growing with the number of candidates. For each candidate, the analysis records the range of each hand, the longest leap, the note density, and how self-contained it sounds, among other measurements.

Score extraction supplies the step model when a piece is added or imported, or when the library loads from storage with pieces whose analysis is missing or out of date, so no piece has to be opened. The app shows a progress dialog until every waiting piece is analysed. Analysing a piece is split into many small updates, each doing a bounded amount of work, so that the dialog can show progress. The result (`sightReading/analysis.ts`) is stored by piece id and analyser version, and is redone only when the analyser changes. While pieces are still waiting, the sight-reading screens say how many are left instead of saying that nothing fits.

**The exercise index.** What selection needs from an analysis is worked out once, when the analysis is made, rather than each time a set is chosen. For each candidate and each level it can be fitted to, the analysis records the adaptation that fits it and the patterns it contains once adapted, since a transposition changes the key pattern and reading one hand drops the patterns of the other. These fits are gathered into an index from a level to the candidates that fit it; a slot for a pattern tests each entry's pattern bit set. An entry is kept small: a piece number, the first and last measure, the tempo, and for each group of levels sharing a fit, an adaptation code and the patterns as a bit set. Candidates that fit no level are left out. The built-in pieces' index is built by `scripts/build-built-in-analyses.ts` with the same code as the app, shipped in compact form, and read only when sight-reading first needs it, so that it never delays the library. Each piece's grade, which the library shows and filters by, ships separately in a small file read at startup. The analysis works the grade out from its exercise candidates as written, using a table of the grade each pattern counts for in pieces. The user's own pieces are indexed on the device in the same form and merged in.

Analysis is tested with Vitest over fixture scores with known patterns and segments.

### Built-in pieces ship already analysed

No device has to analyse the built-in pieces, so the library can grow without slowing anyone's first launch. `scripts/build-built-in-analyses.ts` analyses them by running the app's own code in Node: the app's score extraction under jsdom, and the analysis itself on worker threads (`scripts/analysis-thread.ts`). It writes three files:

- `public/built-in/exercise-index.json`, the built-in pieces' exercise index.
- `public/built-in/piece-grades.json`, each piece's grade.
- `scripts/built-in-score-hashes.json`, a hash of each score file as it was analysed, so that only new and changed pieces are analysed again.

Between runs, the script keeps what it read from each score and the candidates it found in each piece, in caches outside version control. A score is read again only when it or the code that reads scores changes, and a piece's candidates are worked out again only when what was read from it or the analyser version changes. The index and grades are always rebuilt from the kept candidates, which takes seconds. CI fails if any shipped analysis is missing or out of date.

The app uses a shipped analysis whenever it is current. Otherwise it analyses the piece on the device, as it does the user's own pieces.

### Excerpt builder

The excerpt builder runs on the browser side, through the `buildExcerpt` effect. It is a pure function from a piece's MusicXML, a measure range, and a list of adaptations to the excerpt's MusicXML: it writes the attributes in effect at the first measure (clef, key, time, divisions, tempo) at the start, keeps a pickup, merges a piano written as two single-staff parts into one part with two staves, hides the part name, transposes with the spelling of the target key, drops a staff, shifts a staff by an octave, thins chords to their outer notes, and removes ornaments and grace notes. It is placed in `src/web/` because it transforms the renderer's input; the app requests an excerpt with an effect and receives the XML. It is tested with Vitest on the fixture scores.

### Selection and progression

Adaptation (`sightReading/adapt.ts`) finds a way to make a candidate fit a level. It tries the candidate unchanged first, then transposed into one of the level's keys, then with one hand only, and finally with both changes. Selection (`sightReading/select.ts`) chooses each slot of a daily set by looking up the candidates for its level and target pattern in the exercise index, leaving out segments used recently, and then applying the variety rules (no repeat within four weeks, alternating composers, at least two from the user's own pieces when enough fit). When several candidates are equally good, it picks among them using a seed, so the same seed always gives the same set. Standing (`sightReading/standing.ts`) derives how well each pattern is read from the recorded exercise attempts, decides when a new pattern is introduced, and judges level checks. All three are tested with Vitest.

When an exercise is shown, its patterns are found again in the excerpt's own steps, and its result is credited to those. The analysis only predicts which patterns an adapted candidate contains, while the excerpt builder writes the music separately, so the patterns credited are the ones in what the user actually read.

## Scales and arpeggios

Scales and arpeggios are pure TypeScript under `src/state/scales/`, apart from their screens.

- **Requirements.** `scales/requirements.ts` lists what each level asks for as data: each item has a shape, a key or starting note, the hands that play it, and a range. `scales/speed.ts` gives the speed of each item at each level.
- **Notation.** `scales/pitches.ts` works out an item's notes with the spelling of its key, `scales/staffing.ts` chooses each staff's clef and octave signs, and `scales/musicXml.ts` writes the score. The score is written in `src/state/` rather than in `src/web/` because which notes a scale has is domain logic, and no existing score is being transformed.
- **Progress.** `scales/standing.ts`, `scales/choice.ts`, and `scales/check.ts` work out how well each item is played, which items Home offers today, and a level check's items and verdict from the stored scale attempts. `scales/played.ts` tells whether an item has been played through from its score.

A generated score is shown, played, and judged by the same score view and engines as a piece. Practicing from the score opens `page/piece.ts` with a generated piece. When the user plays the whole item from its score, with the hand or hands the item calls for, the run is stored as a scale attempt of the `FromScore` kind. That attempt marks the item as played through from the score and counts as practice on Home's calendar. It does not count towards how well the item is played. The from-memory exercise, `page/scalesExercise.ts`, mounts the score hidden, so that the score view can report its steps before the user plays, and shows it when the exercise ends.

In development builds, `/dev/scales` shows every scale and arpeggio of a level with its score. An end-to-end test uses it to check, for every item of every level, that the notes read from the score are the notes the item should have.

## Desktop and mobile apps

The web app is wrapped with Tauri, which builds desktop apps for macOS, Windows, and Linux and mobile apps for iOS and Android from one project. The project is in `src-tauri/`. So far it builds the desktop apps, with MIDI on the native side; the mobile apps and the other native parts below are still to come.

Tauri shows the app in the operating system's own web view, so only the parts that web views do not all offer will be replaced. They are isolated now:

- **MIDI**: a native implementation of `MidiBackend`, used on every platform Tauri builds for, since the web views of macOS, iOS, and Linux offer no Web MIDI. On the desktop it is written in Rust with the `midir` crate, over CoreMIDI, Windows MIDI, and ALSA: `src-tauri/src/midi.rs` and the modules under `src-tauri/src/midi/` offer the page commands to list the ports, choose the input, and send to an output, and tells it of each message and of each change in the ports, which it checks for every second. Messages to an output are sent by one thread from a queue in order of their times, and messages for the same time go out in the order the page asked for them. An "all notes off" message sent at once withdraws the messages still waiting for its output and channel, so that stopping playback leaves no note to start afterwards. `src/web/effects/midi-native-backend.ts` is the `MidiBackend` over these. On mobile it is a Tauri plugin over CoreMIDI (Swift) and the Android MIDI API (Kotlin). Note-on and note-off events carry the operating system's arrival time, converted to the page's clock, so that the delay of passing an event from the native side to the page does not shift the user's presses against playback. The native side also keeps the screen awake while the user plays.
- **Assistant requests**: sent through Tauri's HTTP plugin rather than `fetch`, as described above. The app's permissions must allow any address, since the user enters the server's.
- **Files**: the file picker and bundle download go through Tauri's dialog and file system plugins instead of `<input type="file">` and `<a download>`.
- **Audio**: the Web Audio API is available in every platform's web view. MIDI output through the native backend is the preferred sound source where the instrument can play sounds.

Everything else, including storage, is unchanged, because IndexedDB is available in the web views. The platform is detected at startup, and `src/web/webEffects.ts` puts together the matching implementations.
