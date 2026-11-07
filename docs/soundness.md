# Soundness criteria

These are the qualities that make the features feel right, beyond doing what the feature descriptions say. Each item can be checked off once it is verified. Items marked **(technical)** concern implementation rather than something the user sees directly.

## Timing and responsiveness

- [x] A played MIDI note is reflected on screen within one animation frame of arriving.
- [x] Playback timing is driven by the audio clock, not by UI timers, so notes do not drift or stutter when the UI is busy. **(technical)**
- [ ] Changing tempo during playback does not cause a skipped or doubled note.
- [ ] Rendering a typical piece (up to about 200 measures) completes within two seconds on a mid-range laptop; longer pieces show a loading indicator rather than a frozen screen.
- [ ] Scrolling and zooming the score stay smooth while a piece is playing.

## Correctness of the step model

- [x] Every note in the rendered score belongs to exactly one step, and the cursor position shown always matches the step the practice and playback logic consider current. **(technical)**
- [ ] Repeats, voltas, and jumps in the score are followed in listening and practicing in the order a performer would play them.
- [ ] Grace notes do not form steps of their own; they are attached to the step they ornament.
- [ ] Tied notes sound once for their combined duration and are required once in practice.
- [x] Notes in the same hand that start at the same time are required together, in any order, in practice.
- [x] The notes of a step, in both hands, count as played together when each one is still held down, or was let go no more than about 200 milliseconds before the last one was struck. This accepts a slightly spread chord and lets the user hold part of a chord while finding the rest, but striking the notes one by one and letting each go does not count. **(technical)**
- [x] A wrong note is attributed to the hand whose expected notes at that step are nearest in pitch, so that hints target the hand that is actually struggling. The same rule decides which hand's hint shows a held key, so a key the step expects appears on its own hand's hint and any other held key on exactly one hint. A key whose note from an earlier step is still sounding belongs to no hand: striking it again is neither wrong nor expected, and it appears on no hint.
- [x] Enharmonic spellings (for example F♯ and G♭) are treated as the same key.
- [ ] Octave-transposing instructions (8va, 8vb) are applied to the pitches expected.
- [ ] In a score with several parts (for example piano and voice), the user can choose which part is the piano part to practice; by default it is the first part with two staves.
- [x] Hands are assigned by staff: the top staff of the piano part is the right hand and the lower staff the left hand, and a note moved to the other staff by cross-staff notation follows the staff it is written on.

## Data safety

- [ ] Every change to the library, sections, progress, or settings is written to storage before the UI confirms it, so closing the tab at any time loses nothing. **(technical)**
- [x] An import never partially applies: either the whole bundle is merged or nothing changes.
- [ ] The original MusicXML file is stored byte for byte so that exporting returns exactly what was imported.
- [x] Bundle files carry a format version so that older bundles can be read by newer app versions. **(technical)**
- [x] Storage quota exhaustion is reported clearly, and the failed write does not corrupt existing data.

## Instrument handling

- [x] Granting or denying MIDI permission is handled without a reload, and the instrument panel explains the current state.
- [ ] Note-off, sustain pedal, and velocity-zero note-on messages are all understood as the key being released. **(technical)**
- [x] Stuck notes (a note-on without a note-off) do not block practice from advancing, and count only towards the step at which they were struck.
- [x] Playback through MIDI output sends note-off for every note-on, including when playback is stopped early.
- [x] The MIDI layer sits behind one interface so that the native mobile bridge can replace the browser's without touching the rest of the app. **(technical)**

## Presentation

- [ ] The score is readable on a phone in landscape and a tablet in either orientation.
- [x] All controls are reachable with a touch target of at least 44 pixels.
- [x] The app respects the system light or dark appearance by default.
- [x] Color is never the only indicator of correct or wrong notes; shape or text accompanies it.
- [x] Only the notes actually played are marked as correct, never the other notes of the same chord.
- [x] Measures outside the selected range are dimmed with rectangles of the same height across each line of music, aligned with the staves rather than with each measure's contents.
- [x] The view scrolls only when the line after the cursor's is not fully in view, and then brings the cursor's line to the top, so that it does not jump at every line when several fit on the screen.

## Practice hints

- [x] A hint spans whole groups of black keys (C to E, F to B), so that each key can be told apart at a glance.
- [x] A hint sits to the left of the cursor, over music already played: the right hand's in the upper half of the line, the left hand's in the lower half. At the start of a line, where there is no room, it sits above the music for the right hand and below it for the left.
- [x] A hint widens for held keys outside its range without moving: its own keys stay where they were, and beside the cursor it widens only away from the music.
- [ ] Text uses real labels and controls have accessible names, so the app can be operated with a screen reader.

## Engineering

- [x] Elm compiles with no warnings and all TypeScript type-checks. **(technical)**
- [x] The step model, practice engine, progress calculations, and bundle codec have unit tests. **(technical)**
- [x] One end-to-end test covers adding a piece, practicing a section with simulated MIDI input, and seeing the attempt recorded. **(technical)**
- [ ] Continuous integration runs formatting checks, linting, unit tests, the production build, and end-to-end tests on every push. **(technical)**
