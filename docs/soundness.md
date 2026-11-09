# Soundness criteria

These are the qualities that make the features feel right, beyond doing what the feature descriptions say. Each item can be checked off once it is verified. Items marked **(technical)** concern implementation rather than something the user sees directly.

## Timing and responsiveness

- [x] A played MIDI note is reflected on screen within one animation frame of arriving.
- [x] Playback timing is driven by the audio clock, not by UI timers, so notes do not drift or stutter when the UI is busy. **(technical)**
- [ ] Changing tempo or hands during playback does not cause a skipped or doubled note.
- [ ] Rendering a typical piece (up to about 200 measures) completes within two seconds on a mid-range laptop; longer pieces show a loading indicator rather than a frozen screen.
- [ ] Scrolling and zooming the score stay smooth while a piece is playing.

## Correctness of the step model

- [x] Every note in the rendered score belongs to exactly one step, and the cursor position shown always matches the step the practice and playback logic consider current. **(technical)**
- [ ] Repeats, voltas, and jumps in the score are followed in listening and practicing in the order a performer would play them.
- [x] A section is played once, as one continuous stretch of the performance. When repeats bring a section's measures round more than once, the stretch kept is the one that reaches the section's last measure, covering the most measures. It runs to the end of the piece when the performance never leaves the section, and otherwise ends after the last time the section's last measure is played. So a section inside a repeated passage is played once, a section holding a whole repeated passage follows its repeat, and a section that crosses the end of a repeat without its start skips the first ending.
- [ ] Grace notes do not form steps of their own; they are attached to the step they ornament.
- [ ] Tied notes sound once for their combined duration and are required once in practice.
- [x] Notes in the same hand that start at the same time are required together, in any order, in practice.
- [x] The notes of a step, in both hands, count as played together when each one is still held down, or was let go no more than about 200 milliseconds before the last one was struck. This accepts a slightly spread chord and lets the user hold part of a chord while finding the rest, but striking the notes one by one and letting each go does not count. **(technical)**
- [x] A wrong note is attributed to the hand whose expected notes at that step are nearest in pitch, so that hints target the hand that is actually struggling. The same rule decides which hand's hint shows a held key, so a key the step expects appears on its own hand's hint and any other held key on exactly one hint. A key whose note from an earlier step is still sounding belongs to no hand: striking it again is neither wrong nor expected, and it appears on no hint.
- [x] Enharmonic spellings (for example F♯ and G♭) are treated as the same key.
- [x] Octave-transposing instructions (8va, 8vb) are applied to the pitches expected.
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

## Library

- [x] With every built-in piece in the library, the library is shown within one second of opening the app on a mid-range laptop.
- [x] Search results and filters update as the user types, without a noticeable delay.
- [x] The built-in pieces' sight-reading analyses are not all read before the library is shown, and the analyses kept in memory stay small enough that a phone can hold them. **(technical)**
- [x] A composer spelled the same way in different pieces is one composer, and composers are sorted by family name, so that "Johann Sebastian Bach" is listed under B.
- [x] A piece's grade follows the ABRSM repertoire grades, not the sight-reading levels. Each pattern counts for a grade of its own in pieces, and wherever that differs from the level at which sight-reading introduces it, the reason is recorded.
- [x] A piece's grade is the lowest grade that covers most of its measures, so a feature that appears only briefly never sets it by itself.
- [x] A passage is called much harder than the rest only when it is at least two grades above the piece's grade, since one grade of difference is within the estimate's error.
- [x] For a set of about thirty reference pieces with published grades, the grade is within one of the published grade for most of them and never more than two away; a test checks this. **(technical)**
- [x] A piece whose notation fits a grade but whose texture or tempo is clearly harder is shown at a higher grade rather than a misleadingly low one.
- [x] Every built-in piece belongs to exactly one collection, and every piece a collection lists exists; a test checks both. **(technical)**

## Data safety

- [ ] Every change to the library, sections, progress, or settings is written to storage before the UI confirms it, so closing the tab at any time loses nothing. **(technical)**
- [x] An import never partially applies: either the whole bundle is merged or nothing changes.
- [x] A piece's MusicXML is kept in full, so that an export holds exactly the music that was imported, though a compressed `.mxl` file comes back uncompressed.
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
- [ ] On a phone, the toolbar leaves most of the screen's height to the score.
- [x] All controls are reachable with a touch target of at least 44 pixels.
- [ ] On a touch screen, a chord can be played on the on-screen keyboard with several fingers at once.
- [x] The app respects the system light or dark appearance by default.
- [x] Color is never the only indicator of correct or wrong notes; shape or text accompanies it.
- [x] Only the notes actually played are marked as correct, never the other notes of the same chord.
- [x] A score shows a dash rather than a percentage until there is something to score: accuracy before the first note is played, and timing when no note was right. Averages over several attempts leave such attempts out.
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
- [x] No suggested section begins inside a first, second, or later ending: a place that falls inside one moves to the measure after the endings, since the endings belong to the repeated passage they close.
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

## Sight-reading levels

- [x] Each level's bounds follow the ABRSM piano sight-reading parameters for the matching grade, as in the table below. The table is taken from the ABRSM Piano Practical Grades Qualification Specification 2025 & 2026 (pages 15 and 16), which the 2027 & 2028 specification repeats unchanged. ABRSM's Initial Grade is folded into Level 1. Each row lists only what is new at that level; everything from earlier rows still applies.
- [x] Beyond ABRSM's parameters, the app orders some finer patterns of its own by judgment: leaps beyond a fifth and position changes at Level 3, where ABRSM leaves five-finger positions; leger lines at Level 3; broken chords and Alberti figures at Levels 4 and 5; double notes (thirds, sixths) at Level 6; inner voices at Level 7; polyphonic textures and a change of key within an excerpt at Level 8. These are marked as the app's own in the pattern catalog.
- [x] A pattern that fewer than five segments of the available pieces contain is not introduced and is not needed to unlock the level check, since the user could never read it well.
- [x] An exercise fits a level only when every pattern in it is introduced at that level or below and it stays within the level's bounds for keys, time signature, length, range, and tempo. **(technical)**
- [x] An accidental counts as one of Level 1's occasional accidentals only when it raises the sixth or seventh note of a minor key, as G sharp does in A minor. Any other accidental is a chromatic note, introduced at Level 4.
- [x] ABRSM gives no tempo parameters, so an exercise's tempo is the source's marked tempo scaled down into a tempo band chosen per level, never faster than written.
- [x] The time to look an exercise over is half a minute, as in the ABRSM test, during which the user may try out any of it.
- [ ] The thresholds start as: a pattern is read well at 90% of its notes right in three of the last five exercises containing it; a level check passes at 85% notes and 85% timing on average; placement stops at the first level below 70%. They are to be tuned on real attempts.
- [x] How well a pattern is read is worked out from recorded attempts, not stored, and ignores repeats and stretch exercises. **(technical)**
- [x] Placement exercises count towards how well each pattern is read, but not towards today's set, the streak, or the calendar of completed days.
- [x] A pattern chip shows how well it is read by icon or text as well as colour.
- [ ] Every notation feature in the table below has a pattern in the catalog, including dynamics, hairpins, slurs, and pedal marks.
- [x] Excerpts in 2/4 at Levels 1 and 2 have four or eight measures rather than ABRSM's six, since music is seldom phrased in sixes and too few excerpts would fit.
- [x] Some patterns are left out of practice: accents, since how loudly a note is played is not judged; hands in turn, since reading with one hand at a time already practices ABRSM's hands played separately; and 5/8, 5/4, 7/8, and 7/4 time, since few pieces are written in them. Excerpts may still contain them, but they are never introduced, focused on, or needed for a level check, and the sight-reading home lists them for the level with the reason.
- [x] Note values and other notation terms are the American ones (quarter note, eighth note, measure, pickup), in the app and in these documents; ABRSM's British terms are translated.

| Level | Length                             | Time               | Keys (major; minor) | Hands and chords                                              | Also introduced                                                                                                                                                                                                       |
| ----- | ---------------------------------- | ------------------ | ------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | 4 measures in 4/4 or 3/4, 6 in 2/4 | 2/4, 3/4, 4/4      | C, G, F; A, D       | Each hand on its own, in any five-finger position             | Half, quarter, and dotted half notes; eighth notes in pairs and fours; whole-measure, half, and quarter rests; occasional accidentals in minor keys; legato, staccato, slurs, accents; _p_, _mp_, _mf_, _f_, hairpins |
| 2     | same                               | same               | adds D; E, G        | Hands together                                                | Whole notes; dotted quarter and eighth; ties; _pp_                                                                                                                                                                    |
| 3     | up to 8                            | adds 3/8           | adds A, B♭, E♭; B   | Outside five-finger positions; two-note chords in either hand | Dotted eighth and sixteenth; simple sixteenth-note patterns; eighth rests                                                                                                                                             |
| 4     | about 8                            | adds 6/8           | same                | same                                                          | Pickup; chromatic notes; fermata; tenuto                                                                                                                                                                              |
| 5     | 8 to 12                            | same               | adds E, A♭; F♯, C   | Four-part chords, at most two notes in either hand            | Simple syncopation; _ff_; slowing at the end                                                                                                                                                                          |
| 6     | 12 to 16                           | adds 9/8, 5/8, 5/4 | adds C♯, F minor    | Right pedal                                                   | Triplets; clef changes                                                                                                                                                                                                |
| 7     | 16 to 20                           | adds 7/8, 7/4      | same                | Una corda pedal                                               | Tempo changes; 8va                                                                                                                                                                                                    |
| 8     | about a page                       | adds 12/8          | adds B, D♭          | Three-part chords in either hand; spread chords               | Simple ornaments; acceleration                                                                                                                                                                                        |

## Sight-reading exercises

- [x] An excerpt is rendered as a piece of its own: the clef, key signature, time signature, and tempo in effect at its first measure are written at its start, a pickup before its first full measure is kept, and the source's measure numbers, title, and part name are not shown. **(technical)**
- [x] An excerpt shows the tempo the exercise is played at, written once at its start, and none of the source's tempo markings. A cut-time symbol is written as numbers, since the exercise is counted in its beats. Colors from the source are dropped, and a white rest, which is how some score editors hide a rest, stays hidden.
- [x] An excerpt read with one hand is described by the patterns of that hand's part alone, and notes tied into its first measure count as struck there, as the excerpt shows them. **(technical)**
- [x] An excerpt cut from a piano written as two single-staff parts keeps both hands.
- [ ] The only adaptations are transposition, one hand only, an octave shift of one hand, thinning chords to their outer notes, and removing ornaments and grace notes, tried in that order of preference. Rhythms are never changed and notes are never recomposed. A segment that no adaptation makes fit is not used.
- [x] One hand only is used at Levels 1 and 2. Besides its preferred way of fitting a level, an excerpt is also offered transposed into each key that level adds, of its own mode, so that the new keys have enough music; these versions are chosen only when no excerpt as first fitted would do.
- [x] An excerpt keeps one key signature throughout, so that a transposition never produces an impossible key signature.
- [ ] A transposition moves the music by at most six semitones, spells the notes for the target key, and keeps every hand within the level's range.
- [ ] A transposed exercise names the source's key with its mode, so that an excerpt in a minor key is not described by its relative major.
- [x] Every pattern detector names the steps it covers, so that an exercise's result can be attributed to patterns note by note. **(technical)**
- [x] The pattern detectors, the segmentation, and the excerpt builder are tested against fixture scores with known patterns, segments, and excerpts. **(technical)**
- [x] The analysis of a user-added piece into candidate segments runs in the background, never delays opening the piece, and is cached by piece id and analyser version so that it is redone only when the analysis changes. **(technical)**
- [x] Each built-in piece ships with its sight-reading analysis, so the app never has to analyse a built-in piece on the user's device. These analyses are produced by the app's own analysis code, and CI fails if any of them is missing or out of date. **(technical)**
- [ ] While pieces are analysed in the background, no single frame takes longer than about 100 milliseconds, including while a score is read for analysis. **(technical)**
- [x] The timing tolerance is wide at Level 1 and narrows with each level, so that early learners are judged on keeping going, not on precision.
- [x] A daily set never repeats a segment used in the last four weeks, never follows a segment with its transposition the next day, and alternates composers and pieces where the sources allow.
- [x] An exercise's MusicXML is stored with it, so that its history can be shown after the source piece is deleted. **(technical)**
- [ ] A built-in piece's file never changes once shipped; a corrected edition is a new piece with a new id, so that sections and exercise history keep pointing at the right measures. **(technical)**
- [ ] The exercise header and countdown fit beside four measures of notation on a phone in landscape.

## Engineering

- [x] Elm compiles with no warnings and all TypeScript type-checks. **(technical)**
- [x] The step model, practice engine, progress calculations, and bundle codec have unit tests. **(technical)**
- [x] One end-to-end test covers adding a piece, practicing a section with simulated MIDI input, and seeing the attempt recorded. **(technical)**
- [ ] Continuous integration runs formatting checks, linting, unit tests, the production build, and end-to-end tests on every push. **(technical)**
