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
- [x] A piano written as two parts of one staff each, both with the same name, is read as one piano part: the upper part is the right hand and the lower part the left.

## Keys

- [x] The key signature makes its two keys (a major key and its relative minor, such as G major and E minor for one sharp) the likeliest, but does not decide on its own. A piece written with a signature that does not match its key, such as a Baroque piece in G minor written with one flat, still gets its actual key.
- [x] When the score states the mode of its opening key signature (major, minor, or a church mode such as Dorian), the piece's key is taken from the score as written.
- [x] A key is spelled to match the key signature, so a piece with six sharps is in F♯ major, not G♭ major. Without a matching signature, the spelling with fewer sharps or flats is used.
- [x] Notes count towards the key in proportion to how long they sound, so a long held note weighs more than a quick passing note. Tied notes count once, for their combined length. **(technical)**
- [x] A passage in another key in the middle of a piece does not change the piece's key. The piece's key is the one it begins and ends in, when those agree.
- [x] A section's key that differs from the piece's is set apart by text or shape as well as color.
- [ ] Working out keys does not noticeably delay opening a piece, selecting measures, or saving a section.
- [x] On a reference set of scores whose keys are known, the app finds the right key for at least 95% of pieces, and shows a wrong key, rather than no key, for at most 2% of them. **(technical)**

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

## Section suggestions

- [x] Suggested sections cover the whole piece, in order, without overlapping, and none is shorter than two measures. **(technical)**
- [x] Every suggested section begins at a place the score gives a reason for, such as a double bar, a key change, a cadence, or the return of earlier material, never at an arbitrary count of measures.
- [x] A passage that returns in another key, or with small changes, is still recognized as a return.
- [x] A passage counts as a return only when at least four measures of it come back, so a repeated bar or two of accompaniment does not start a new section.
- [x] Only cadences that clearly close in their key count: the tonic chord arriving over the tonic in the bass after the dominant chord, together with signs of closing such as a held melody note or a rest. Half cadences, which end on the dominant, are not used, since the app cannot yet tell them apart reliably.
- [x] Music played a second time because of repeat signs is not taken for a return of itself: suggestions are worked out from the measures as printed, each counted once.
- [x] Measures are counted by their position in the score, so that split measures and pickups do not shift suggestions, while the user sees the printed measure numbers. **(technical)**
- [x] On a reference set of scores with expert phrase annotations, at least half of the suggested section starts fall exactly on a phrase start, and about two thirds within one measure of one. **(technical)**
- [x] Suggestions for a piece of up to about 200 measures appear within a second. **(technical)**

## Assistant

- [x] Nothing is sent to the assistant except to fill in the details of a piece being added, or one the user asks about, and then only the text the file declares about itself and its file name. The notes, progress, and other pieces are never sent.
- [x] The app does not contact the assistant's server while the assistant is off, not even to check the connection.
- [x] The assistant's password is stored only on the device, is never shown in full once entered, and is left out of exported bundles.
- [x] Adding pieces never waits for the assistant: each piece is usable at once, and the assistant's details arrive later or not at all.
- [x] A detail the assistant filled in can always be told apart from one the user typed or the file gave, until the user has reviewed it.
- [x] The assistant's reply is checked before use: details are plain text of reasonable length, and a genre or period outside the app's lists is dropped. **(technical)**
- [x] The assistant never fills in a composer from a generic title alone, such as "Prelude" or "Impromptu in A-flat", and never takes the holder of the copyright for the composer.
- [x] A title or composer the file gives is replaced only by a fuller form of the same, such as "Frédéric Chopin" for "Chopin", and a catalogue number in the file's title, such as "Op. 15 No. 7", is kept.

## Engineering

- [x] Elm compiles with no warnings and all TypeScript type-checks. **(technical)**
- [x] The step model, practice engine, progress calculations, and bundle codec have unit tests. **(technical)**
- [x] One end-to-end test covers adding a piece, practicing a section with simulated MIDI input, and seeing the attempt recorded. **(technical)**
- [ ] Continuous integration runs formatting checks, linting, unit tests, the production build, and end-to-end tests on every push. **(technical)**
