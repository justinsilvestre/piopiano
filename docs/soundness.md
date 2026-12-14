# Soundness criteria

These are the qualities that make the features feel right, beyond doing what the feature descriptions say. Each item can be checked off once it is verified. Items marked **(technical)** concern implementation rather than something the user sees directly.

## Timing and responsiveness

- [x] A played MIDI note is reflected on screen within one animation frame of arriving.
- [x] Playback timing is driven by the audio clock, not by UI timers, so notes do not drift or stutter when the UI is busy. **(technical)**
- [x] Sounds the app plays in answer to a key press, such as the other hand in Learn mode or the user's own notes, start as soon as the audio system or the MIDI output can play them. Only timed playback, such as Listen and Perform mode, holds notes for a MIDI output back by the built-in sound's output latency, so that they are heard together with the metronome clicks. **(technical)**
- [ ] Changing tempo or hands during playback does not cause a skipped or doubled note.
- [ ] Rendering a typical piece (up to about 200 measures) completes within two seconds on a mid-range laptop; longer pieces show a loading indicator rather than a frozen screen.
- [ ] Scrolling and zooming the score stay smooth while a piece is playing.

## Correctness of the step model

- [x] Every note in the rendered score belongs to exactly one step, and the cursor position shown always matches the step the practice and playback logic consider current. **(technical)**
- [ ] Repeats, voltas, and jumps in the score are followed in listening and practicing in the order a performer would play them.
- [x] At a repeat sign or another jump, the music goes back or on only once the measure before it has lasted its full length, so the note held there is not cut short.
- [x] A section is played once, as one continuous stretch of the performance. When repeats bring a section's measures round more than once, the stretch kept is the one that reaches the section's last measure, covering the most measures. It runs to the end of the piece when the performance never leaves the section, and otherwise ends after the last time the section's last measure is played. So a section inside a repeated passage is played once, a section holding a whole repeated passage follows its repeat, and a section that crosses the end of a repeat without its start skips the first ending.
- [x] Grace notes do not form steps of their own. Each grace note belongs to the note in its voice that it ornaments: the note written just after it, or, for grace notes written after the last note of a measure, the note just before them. A note led into by grace notes is played by striking its own key, with or without the grace notes. A grace note's key, struck before or together with its note and through the step at which that note ends, is neither wrong nor expected, in either hand. In Perform mode, a grace key struck just before its note belongs to that note's step even when an earlier step is due nearer, and the note is timed by its own strike, not by the grace note's. **(technical)**
- [ ] Tied notes sound once for their combined duration and are required once in practice.
- [x] Notes in the same hand that start at the same time are required together, in any order, in practice.
- [x] The notes of a step, in both hands, count as played together when each one is still held down, or was let go no more than about 200 milliseconds before the last one was struck. This accepts a slightly spread chord and lets the user hold part of a chord while finding the rest, but striking the notes one by one and letting each go does not count. **(technical)**
- [x] A wrong note is attributed to the hand whose expected notes at that step are nearest in pitch, so that hints target the hand that is actually struggling. The same rule decides which hand's hint shows a held key, so a key the step expects appears on its own hand's hint and any other held key on exactly one hint. A key whose note from an earlier step is still sounding belongs to no hand: striking it again is neither wrong nor expected, and it appears on no hint.
- [x] A note marked with a trill, mordent, or turn is played by striking its main note, with or without the ornament. Through the step at which the note ends, striking the main note again, or a key a half step or a whole step from it on the ornament's side, is neither wrong nor expected, even once a step in the other hand has begun. The ornament's side is above for a trill and an upper mordent, below for a lower mordent, and both sides for a turn. **(technical)**
- [x] In Perform mode, the first key struck of an ornament counts as the start of the marked note, so a trill begun on the note above is in time when that note is struck in time.
- [x] A note next to an ornamented note is always taken by its own key, even when the ornament shares that key. In Perform mode, when the ornament could account for a strike of the next note's key before that note is due, a later strike of the key within the note's window takes its place, so the note is timed by its own strike.
- [x] In Learn mode, the cursor moves on as soon as a step's keys are struck, so a trill may run on past its note, and its keys may complete the next note early. The ornament's keys then stay neither wrong nor expected until a key outside them is struck.
- [x] In Perform mode, striking a key again at a step that already had it is wrong, and the note is marked wrong instead of correct, though it still counts as played. Striking it again is neither wrong nor expected only when its note still sounds at that step (a held, tied, or ornamented note), when its note has a tremolo, or when the other hand plays it, as below. Every wrong strike counts, including a wrong key struck again at the same step, as in Learn mode. A trouble spot still counts the same wrong key at one step as one mistake.
- [x] When one hand is practiced alone, a key the other hand plays is neither wrong nor expected: it is not marked, not counted, and does not move the cursor. A key outside these notes is still wrong.
  - In Learn mode, these are the other hand's notes at every step from the practiced hand's previous step through the current one, and earlier notes of the other hand still sounding at the current step. The previous step is included because the cursor moves on as soon as the practiced hand's keys are struck, so the other hand's key of the same chord may come a moment later.
  - In Perform mode, these are the other hand's notes at any step due within half a beat of the strike (the window in which a key can belong to a step), and its notes still sounding at the latest step due by the time of the strike, including one that begins there.
  - While a hint for the practiced hand is showing, such a key held down is shown on that hint with a neutral mark of its own and named in the hint's label, never marked as wrong, but only when it lies within the keys the hint shows with no keys held. It never widens the hint or marks its edge. A key still sounding from an earlier step of the practiced hand stays off the hint, even when the other hand also plays it.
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

- [ ] With every built-in piece in the library, Home and the library are each shown within one second of opening the app on a mid-range laptop.
- [ ] Search results, chips, and their counts update as the user types or taps, without a noticeable delay.
- [x] The built-in pieces' sight-reading analyses are not all read before Home or the library is shown, and the analyses kept in memory stay small enough that a phone can hold them. **(technical)**
- [x] A composer spelled the same way in different pieces is one composer, and composers are sorted by family name, so that "Johann Sebastian Bach" is listed under B.
- [x] A piece's grade follows the ABRSM repertoire grades, not the sight-reading levels. Each pattern counts for a grade of its own in pieces, and wherever that differs from the level at which sight-reading introduces it, the reason is recorded.
- [x] A piece's grade is the lowest grade that covers most of its measures, so a feature that appears only briefly never sets it by itself.
- [x] A passage is called much harder than the rest only when it is at least two grades above the piece's grade, since one grade of difference is within the estimate's error.
- [x] For a set of about thirty reference pieces with published grades, the grade is within one of the published grade for most of them and never more than two away; a test checks this. **(technical)**
- [x] A piece whose notation fits a grade but whose texture or tempo is clearly harder is shown at a higher grade rather than a misleadingly low one.
- [ ] A piece easier than Grade 1 is graded Initial. The patterns of the Initial sight-reading level count for Initial in pieces. So do hands together, 3/4 time, dotted half notes, whole notes, ties, half and quarter rests, and eighth notes in fours, by the app's own judgment, since ABRSM's Initial Grade pieces commonly use them. A few reference pieces from ABRSM's Initial Grade lists check this.
- [x] A key counts in pieces for the grade whose scale requirements first ask for it, since by then a learner has it under the fingers: C and D minor for Initial; G, F, and A minor for Grade 1; D, A, E minor, and G minor for Grade 2; B♭, E♭, E, B minor, and C minor for Grade 3; B, F♯, A♭, F♯ minor, and F minor for Grade 4; and D♭, C♯ minor, G♯ minor, E♭ minor, and B♭ minor for Grade 5. No key counts above Grade 5. When a passage's notes do not show whether its key is major or minor, its key signature counts for the lower of its two keys' grades.
- [x] A tuplet of ten or more notes that does not come to a whole number of notes per beat, such as eleven notes in the time of six, counts for Grade 7 in pieces, by the app's own judgment, since such runs appear in pieces published at Grade 7 and above, like Chopin's nocturnes.
- [x] Each row of the table that grades patterns in pieces records its source: an ABRSM requirement, or the app's own judgment, which is checked only against the reference pieces as a whole.
- [x] Every built-in piece belongs to exactly one collection, and every piece a collection lists exists; a test checks both. **(technical)**

## Home

- [x] A day on the calendar and in the streak runs from midnight to midnight in the user's own time zone.
- [x] A streak that reached yesterday is still shown until today ends, so a user who has not practiced yet today keeps it.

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
- [x] The MIDI layer sits behind one interface so that the native backend of the desktop and mobile apps can replace the browser's without touching the rest of the app. **(technical)**

## Presentation

- [ ] The score is readable on a phone in landscape and a tablet in either orientation.
- [ ] On a phone, the header, section bar, and dock leave most of the screen's height to the score.
- [x] All controls are reachable with a touch target of at least 44 pixels.
- [ ] On a touch screen, a chord can be played on the on-screen keyboard with several fingers at once.
- [x] The app respects the system light or dark appearance by default.
- [x] Color is never the only indicator of correct or wrong notes; shape or text accompanies it.
- [x] Only the notes actually played are marked as correct, never the other notes of the same chord.
- [x] A score shows a dash rather than a percentage until there is something to score: accuracy before the first note is played, and timing when no note was right. Averages over several attempts leave such attempts out.
- [x] Measures outside the selected range are dimmed with rectangles of the same height across each line of music, aligned with the staves rather than with each measure's contents.
- [x] The view scrolls only when the line after the cursor's is not fully in view, and then brings the cursor's line to the top, so that it does not jump at every line when several fit on the screen.
- [x] A chord symbol is drawn over the score only where the score names a chord.
- [x] A score on a single line glides sideways to a cursor nearby, and jumps to one more than a screen away.

## Note colors

- [x] Accidental fills are worked out from the palette's own colors, as lighter shades of the same hue, so a palette of the user's own needs only its seven colors.
- [x] The bright shade over a raised note and the dark shade under a lowered one are worked out from the palette's own colors too. The dark shade is a fixed step darker than the note's own color, so it shows as clearly beside a light color as beside a dark one.
- [x] Staff lines, stems, and the rest of the notation are drawn over the glow and the accidental fills, so they stay as crisp as in a plain score.
- [x] A pale line of the note's color lies between each note head and its glow, so the head's edge stays sharp against a strong color.
- [x] A note's color keeps to the note's own place on the staff. The glow of a note in a space stops at the lines above and below it, and the shade beside a raised or lowered note stops short of the next line or space.
- [x] Just outside the staff, a note in a space has no line drawn on its far side. There its glow rounds off, as it does around a note on a line.
- [ ] A score with note colors on draws about as quickly as one without.
- [x] Changing the palette, the way colors are counted, or turning colors on or off redraws the score at once.

## Piece page

- [x] Controls appear only when they can do something: pause only while listening, stop only during a run, and nothing to stop while nothing runs.
- [x] Play, pause, and stop are icons large enough to hit from the piano bench, each with an accessible name.
- [x] The dock shows no measure numbers, since the cursor on the score shows where a run starts or is.
- [x] Loop is a quiet control with no border or background, since it is used less often than the controls in the dock.
- [x] The on-screen keyboard sits just above the dock, so the controls stay in view while it is shown.
- [x] The section menu and the section offer have no close button and no dimmed backdrop; they close on a choice, Escape, or a tap outside.
- [x] In the section menu, nesting indents only the name, with no guide lines or borders, so the key and medal columns stay lined up.
- [x] The section offer never covers the measure that was tapped.
- [x] A press on the score that moves only a few pixels before it is let go counts as a tap, so that an unsteady click still moves the cursor or offers sections as it always has.
- [ ] On a touch screen, a drag across measures starts only after the finger has stayed still for about half a second, and the phone's own long-press menu and text selection do not appear.
- [x] While dragging, a pointer between lines of music or beside the score keeps the last measure it passed over as the end of the selection.
- [x] Dragging near the top or bottom of the window scrolls the score faster the closer the pointer is to the edge, and stops at the ends of the score.
- [x] Selecting a section scrolls its first line into view when it is not already shown.
- [x] In the section menu, a long history of attempts scrolls within its own area, so the section's controls stay in reach.
- [x] The explanation of the key and grade reads like a person talking, in a sentence or two each.
- [x] A scale or arpeggio shows no section menu, details, key, grade, or scores; a piece for one hand shows no hands control.
- [x] The score looks the same as elsewhere in the app, in both light and dark themes.
- [x] On a phone, the section bar gives the section's name a line of its own, with the medals below it, so that a long name never runs under the medals or breaks after each word.
- [x] A key and its "Key change" tag stay on one line in the section bar and the section menu.
- [x] A range of one measure is named as one measure, as in "m. 5" or "Measure 5", never "m. 5–5".
- [x] When a run's summary opens, its main action takes the keyboard focus, so that Space takes that action and not a control clicked earlier. A control in the dock clicked with the mouse does not keep the focus, so that Space goes on starting runs.
- [x] In a section's history, two attempts that began in the same minute are given to the second, so that their rows can be told apart.

## Progress

- [x] A medal is never told apart by color alone: each has its name or a distinct mark, and the Learn and Perform medals carry different icons.
- [x] The score needed for the next medal is stated as a target, such as "Score 95% for Gold", never as a count that could be read as a number of runs.
- [x] A Perform run's share of notes is the number of notes played correctly divided by the number of required notes plus the number of wrong strikes, as Learn's accuracy counts the right keys against all keys struck. So extra or wrong keys lower the Perform score, its medal, and a sight-reading exercise's notes score, and the "wrong notes" shown in a summary are the same strikes.
- [x] Perfect is earned only by a run with no wrong or missed notes, and in Perform every note in time at full tempo or faster; a score that rounds to 100% is not enough.
- [x] Scores are rounded down for display, so a medal is never shown beside a score that seems to fall short of it, or missing beside one that seems to reach it.
- [x] Attempts recorded before medals existed keep counting towards the scores, with no change to what is stored. **(technical)**
- [x] Only a run through every step of a section sets its scores and medals, so that a run begun partway through cannot earn a medal from a few measures. Such runs are still kept in the history with their own scores. Attempts recorded before this was tracked count as whole runs. **(technical)**
- [x] Only a run that sets a section's scores is called a new best or a new medal in its summary.
- [ ] A section's first run is never celebrated as a new best, since there was nothing to beat; it earns its medal as usual.
- [ ] A celebration lasts about a second, never covers or delays "Go again", and is kept still when the device asks for reduced motion.
- [ ] Improvements are measured against earlier runs of the same section in the same mode and with the same hands, so a run with both hands is never praised for beating a run with one.
- [ ] A section contained in a run is scored once, from the stretch of the run that the section itself would play, so a section inside a repeated passage takes the pass that reaches its last measure.
- [ ] A score taken for a contained section adds nothing to the piece's practice time, which the run already counts.
- [ ] Contained sections are scored only from runs recorded after the feature arrives, since earlier attempts keep no record of each note. **(technical)**

## Practice hints

- [x] A hint spans whole groups of black keys (C to E, F to B), so that each key can be told apart at a glance.
- [x] A hint sits to the left of the cursor, over music already played: the right hand's in the upper half of the line, the left hand's in the lower half. At the start of a line, where there is no room, it sits above the music for the right hand and below it for the left.
- [x] A hint widens for held keys outside its range without moving: its own keys stay where they were, and beside the cursor it widens only away from the music.
- [ ] Text uses real labels and controls have accessible names, so the app can be operated with a screen reader.

## Trouble spots

- [ ] Each mistake belongs to one step: a wrong note in Learn mode to the step the cursor was waiting at, and in Perform mode to the step it was matched to, or else the step due nearest in time. A measure's mistakes are those of its steps.
- [x] Mistakes are counted for each hand at each step. A hand's count is the number of different wrong keys it played there or the number of its notes it missed, whichever is larger, and a hand that missed every one of its notes there counts one. So a wrong key played in place of the right note is one mistake, the same wrong key struck twice is one mistake, and a missed left-hand chord is one mistake even when the right hand played its notes.
- [x] A wrong key an exact number of octaves from a note that only one hand strikes at its step belongs to that hand, as a slip of an octave. So a G struck an octave too low while the right hand plays a G over a held left-hand chord belongs to the right hand.
- [x] Any other wrong key belongs to the hand whose notes are nearest to it in pitch. A hand that strikes nothing at the key's step is taken to be where it last played, such as on a chord it still holds, or, before it first plays, where it begins. So a low key struck while the right hand plays alone over a held left-hand chord belongs to the left hand.
- [x] In Perform mode, a wrong key that has the pitch of a note missed at the step just before or just after is that note played too late or too early, whichever hand missed it. It counts only as the missed note, and is not drawn as a wrong note. So a right-hand note played so late that it lands next to a left-hand note of the following beat is still that missed right-hand note, not a left-hand wrong key.
- [x] A measure is troubled when it has at least two mistakes. A trouble spot is the stretch of up to four troubled measures side by side that holds the most mistakes, and the earliest of those that hold as many. These numbers are to be tuned on real runs.
- [x] A trouble spot is offered only when it holds at least a third of the run's mistakes. So a run with two clear clusters of mistakes is still offered one of them, while mistakes spread evenly across the run do not single out one place.
- [x] Practicing a trouble spot starts one measure before it, its lead-in measure, as piano teachers commonly advise, so that the user comes into it as they would in the piece. That measure is the one the run played just before the spot, and only when it is also the measure printed just before it. A trouble spot reached by a jump, such as a second ending, starts at its own first measure, and so does a trouble spot at the measure where the run began, so that practice never reaches before the run's start or outside its section. The app keeps the spot and its lead-in measure apart, so that the rules below that speak of the spot itself leave the lead-in measure out.
- [x] The app chooses one hand for a trouble spot only when the spot's music has notes in both hands. A spot where only one hand plays, including any spot of a piece written on one staff, keeps the hands of the run.
- [x] A trouble spot is offered only when it covers at most half the measures the run played, counting its lead-in measure when it has one, since practicing most of a section on its own is no different from going again.
- [x] A summary offers at most one trouble spot, so that the user works on one precise place at a time. Practicing the place where errors occurred, slowly, until it is right is what distinguished the best practicers in Duke, Simmons, and Cash, "It's Not How Much; It's How" (_Journal of Research in Music Education_, 2009).
- [x] A run over a trouble spot ends after the first step of the measure that follows it in which the practiced hands play, following the "continuity rule" of Chuan C. Chang's _Fundamentals of Piano Practice_: a segment practiced alone includes the start of the next one, so that the two join once each is learned. A trouble spot at the end of the piece, or followed by a measure where the practiced hands do not play, ends with its own last measure.
- [x] The offer during a Learn run asks for more mistakes in fewer measures than the offer after a run, so that it shows up only for a clear stumble and does not distract from playing. It follows the same rules for the lead-in measure, the hand at fault, and the share of the run it may cover, counting the measures of the whole run rather than those reached so far.
- [x] The offer during a Learn run appears at most once for any measure of the run, so that a user who chooses to play on is not asked again. Mistakes in measures already offered do not count toward a new stumble, so that one slip just after a stumble does not bring up another offer.
- [x] A stumble is found in the last measure reached, alone or with the measure before it, as above. The offer then reaches back over the measures played just before, one at a time, as long as each has at least one mistake and is the measure written just before the next, up to four measures in all, the same as a trouble spot after a run. The lead-in measure comes before that by the usual rule. Measures already offered in the run count in this reach, so that a string of mistakes widens the offer instead of moving it along. The share of the run the offer may cover and the hand at fault are judged over the whole widened span. An offer may cover at most half the run, so when reaching back would make it longer than that, it reaches back less far. It always keeps the measures where the stumble happened.
- [x] While a stumble is offered during a Learn run, it takes the place of the last wrong key and the run's accuracy and time, so that the line under the section bar stays one row and keeps its height.
- [x] Going back to the section from a trouble spot starts one measure before where the practice of the spot started, that is, before its lead-in measure, by the same rule as a lead-in measure: the measure played just before, when it is also printed just before. It starts at the section's start when that measure lies before it. Going back to a larger trouble spot works the same way, starting at the larger spot's start when that measure lies before it. "Go again" after that run starts from the start of what the user went back to.
- [x] Mistakes in the measure where a run going back starts stay marked but do not count toward a new trouble spot, since the user starts there without the music before it to lead them in. Otherwise a spot found there would take an earlier lead-in measure, and going back from it would start earlier still, so that trouble spots would move backward through the piece.
- [x] Trouble spots can lie within trouble spots to any depth, and going back leads up one level at a time. The rule that a spot covers at most half the measures of the run that found it, counting its lead-in measure, stops the nesting by itself, since a run over one measure and its lead-in has no smaller spot to offer.
- [x] A smaller trouble spot stays within the larger one it is found in. Only mistakes within the larger spot itself count toward it, not those in the larger spot's lead-in measure or in the measure it joins into, so that they do not draw the offer outside it. The smaller spot may still take the larger spot's lead-in measure as its own, since the run played it just before.
- [x] An offer names the hand it switches to, as in "Practice measures 11–13 with the right hand", when practicing it means leaving out a hand the run played with, so that the change of hands does not come as a surprise. On a narrow screen, the offer during a run shortens to "Stuck? Measures 11–13, right hand", so that it stays on one row beside the notes to play.
- [x] Leaving trouble spots altogether, by choosing another section or showing an attempt's mistakes, brings back the mode, hands, and tempo of the run over the section that found the first of them.
- [x] Accepting a trouble spot starts a Learn run over it, and its mistakes stay marked until the first key is played in that run, so that the user can look them over with the app already waiting for the first note. Any other run clears the marks as it starts.
- [x] A trouble spot is a temporary section, so its runs are not recorded, like any run over a range that is not a saved section.
- [x] A run stopped early marks only the mistakes in the music it reached: notes not yet due when it stopped are not counted as missed.
- [x] A summary sits at the bottom of the window and the score scrolls the first measure with mistakes into view above it, so that the summary does not hide the marks where the window has room. After the summary closes, or after an attempt's mistakes are shown, that measure is scrolled into view again, clear of the section bar that stays at the top and of the offer under it. Scrolling takes in the count of mistakes above the measure.
- [x] When a trouble spot is offered, the score scrolls to the first measure with mistakes within it, rather than to an earlier stray mistake, so that the user sees what they are offered to practice.
- [x] A summary's dismiss button reads "Close", so that it is not mistaken for "Back to Part A", which returns to a section.
- [x] A summary's buttons sit apart from the text above them, whether or not a note about recording comes before them.
- [x] A summary gives the tempo the run was played at, even when the tempo was changed while it was shown.
- [x] Mistakes are marked with the same marks as during a run, and each outlined measure carries its count as text, so that color is never the only sign of a mistake.
- [x] Marks and outlines never cover the notes they point to. The one exception is a wrong key with no room beside its own note, which is drawn over that note, as described below.
- [x] A wrong key always reads as belonging to its own step. It stays within the step's own share of the line, which reaches halfway to the notes and accidentals of the step before and halfway to those of the step after, and never past the measure's barline or the step's own accidental. It keeps a little clear of the edges of that share, and never touches the notes, accidentals, stems, or beams of another step.
- [x] Where its step's share has room, a wrong key a second or less from a written note sits just before the step's notes, as notation sets apart two notes a second apart, with its sharp or flat before it. If the room before the notes is too narrow, it is drawn a little smaller, or else goes just after them. A wrong key a third or more from the written notes stays in line with them.
- [x] Where its step's share has no room beside the notes, as in a run of eighth notes, a wrong key is drawn over its own step's note at its own pitch. It is see-through enough that the written note stays readable. Its sharp or flat goes before it within the share, drawn smaller if only a smaller one fits, and is left out only when even that does not fit.
- [x] Several wrong keys at one step stay separately readable: those a second apart are set side by side, as in a chord with seconds, each with its own sharp or flat, and the sharps and flats are set in columns before them so that none touch. This holds also when they are drawn over the step's note, where the share has room for it.
- [x] A wrong key is never drawn smaller than about 0.85 of a written note, so that each is easy to see.
- [x] A key played wrongly at the same note in several passes through a repeated measure is drawn once.
- [x] Wrong keys and their sharps and flats at the start of a measure stay inside its outline, clear of the barline and of any clef, key, or time signature there.
- [x] A wrong key is drawn on the staff of the hand it belongs to, with that staff's clef, even where that hand has no note at the step.
- [x] A wrong key drawn above or below the staff has short ledger lines, so that its pitch can be read.
- [x] An outline takes in the measure numbers of its line of music, the brackets of first and second endings, and the stems, notes, and wrong keys drawn beyond the staves, so that neither its edge nor its count crosses any of them.
- [ ] Each attempt keeps the wrong notes played at each step and the notes missed, along with the scores it already keeps. The same record lets a section contained in a larger run be scored from it. **(technical)**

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

- [x] Each level's bounds follow the ABRSM piano sight-reading parameters for the matching grade, as in the table below. The table is taken from the ABRSM Piano Practical Grades Qualification Specification 2025 & 2026 (pages 15 and 16), which the 2027 & 2028 specification repeats unchanged. Each row lists only what is new at that level; everything from earlier rows still applies.
- [x] The levels are Initial and then 1 to 8, each named after its ABRSM grade. The Initial level is a level of its own, with the parameters of ABRSM's Initial Grade, and its limits in the second table below are those of Level 1.
- [x] Beyond ABRSM's parameters, the app orders a few patterns of its own by judgment: leaps beyond a fifth and leger lines at Level 3, where ABRSM leaves five-finger positions; runs of thirds or sixths (three or more thirds or sixths in a row in one hand, each an eighth note or shorter, with no gap between them; other two-note chords stay Level 3 two-note chords) at Level 7, the grade whose scale requirements first ask for scales in thirds; and thirty-second notes at Level 8. These are marked as the app's own in the pattern catalog. Leaving five-finger position at Level 3 is ABRSM's own parameter and is not marked so.
- [x] A pattern that fewer than five segments of the available pieces contain is not introduced and is not needed to unlock the level check, since the user could never read it well.
- [x] An exercise fits a level only when every pattern in it is introduced at that level or below and it stays within the level's bounds for keys, time signature, length, notes held at once in each hand, and tempo, and every hand that plays keeps within the limits on each hand in the second table below. **(technical)**
- [x] Every exercise has a tune: some hand that plays it must play at least four different pitches, or three at the Initial level, and an average of at least one and a half notes per measure, repeat an earlier measure exactly in at most a quarter of its measures (always allowing one), and sound nothing for at most a quarter of the excerpt's length. This keeps out accompanying figures, drones, a few held notes, and a part made mostly of rests.
- [x] At Level 3 and below the hands are kept plain:
  - no hand strikes a note while still holding an earlier one, as when one hand plays a held note under moving ones;
  - when both hands play, neither plays more than half its notes off the beat while the other sounds nothing, so the hands play together rather than take turns;
  - some hand sounds on the downbeat of every measure but one in four (always allowing one), not counting a pickup;
  - no hand's last notes include one from outside the key, though the raised sixth and seventh of a minor key belong to it;
  - the lowest hand ends on the leading note, the note a half step below the key note, only where the excerpt ends a phrase: on a long note or a rest, at a double bar, or where the signature changes;
  - the hand carrying the melody starts and ends where a phrase does. It sounds nothing for at most half a measure from the start of the first full measure. It does not open with a single note on the first downbeat followed by a silence of a beat or more, a note off the beat, or a longer note, since that note ends the phrase before. It does not end on a note of a beat or less that starts in the second half of the last measure and lasts to its end, after a silence or a longer note, since such notes lead into the next phrase. And it does not end with two notes shorter than a beat played without a break, which stops in the middle of a run. Nor does it open on a note held over from the measure before, or end on any of these, all of which lead into the next phrase: a note struck off the beat and tied onward; a measure in which a new dynamic or crescendo begins while it still sounds; a note of a beat or less after the downbeat that the line continues by step, in the same direction, into the next downbeat, unless that note is the key note; or a measure of shorter notes after one held through a whole measure.
- [x] The hand carrying the melody is the right hand, unless the right hand plays an accompanying figure, such as a broken chord, while the left hand moves by step at least half the time. A part counts as an accompanying figure when it plays at least two notes a measure and moves by step, a whole or half step, less than a fifth of the time, so a tune that leaps often, as many folk tunes do, still counts as a melody. **(technical)**
- [x] At Level 2 and below the hand carrying the melody plays the same one-measure figure in at most half the measures. A figure is its rhythm and the direction and rough size of each move (a repeated note, a step, a third, or larger), so the same figure moved to another note of the scale counts as a repeat.
- [x] No note is shorter than the shortest value the level's patterns introduce: eighth notes at Level 2 and below, sixteenth notes from Level 3, and thirty-second notes at Level 8. Dots and tuplets are ignored, and a note with a tremolo is not counted, since a tremolo counts as an ornament.
- [x] An exercise is not offered at a level when the music, graded as a piece, is above that level, since a piece is easier to learn than to read at sight.
- [x] An excerpt whose key cannot be worked out from its notes fits a level only when the level allows its key signature in both major and minor, and is transposed only into such key signatures.
- [x] A note held by a hand while another voice in the same hand moves counts towards the notes that hand plays at once, as well as the notes it strikes together.
- [x] Tempo words such as _rit._, _rall._, _accel._, and _a tempo_ count as tempo changes, as a change to a new speed does. A tremolo counts as an ornament. A clef change counts wherever it is written, including at a barline or under a rest. A rest filling a pickup measure is not taken for a whole-measure rest, since it is shorter than the measure.
- [x] An accidental counts as one of Level 1's occasional accidentals only when it raises the sixth or seventh note of a minor key, as G sharp does in A minor. Any other accidental is a chromatic note, introduced at Level 4.
- [x] ABRSM gives no tempo parameters, so an exercise's tempo is the source's marked tempo scaled down into a tempo band chosen per level, never faster than written.
- [x] The time to look an exercise over is half a minute, as in the ABRSM test, during which the user may try out any of it.
- [ ] The thresholds start as: a pattern is read well at 90% of its notes right in three of the last five exercises containing it; a level check passes at 85% notes and 85% timing on average; placement stops at the first level below 70%. They are to be tuned on real attempts.
- [x] How well a pattern is read is worked out from recorded attempts, not stored, and ignores repeats and stretch exercises. Stretch exercises still count towards today's set, the calendar, and streaks. **(technical)**
- [x] Placement exercises count towards how well each pattern is read, but not towards today's set, the streak, or the calendar of completed days.
- [x] A pattern chip shows how well it is read by icon or text as well as colour.
- [x] A pattern names a reading skill: something in the notation that the user learns to read, and that the app can tell they played as written. A condition that only makes an excerpt easier, such as a hand staying in one five-finger position, is not a pattern; the level's limits keep excerpts within it instead.
- [x] Each key that ABRSM allows in sight-reading is a pattern of its own, named as the key, such as G minor, and introduced at the level that first allows it. An excerpt whose notes do not show whether its key is major or minor has no key pattern. No pattern stands for a key signature, since most signatures are met at a level that allows only one of their two keys.
- [x] An excerpt counts as practice in a key only when it plays at least one note that the key signature makes sharp or flat, such as an F sharp in G major.
- [x] How well a key is read counts the notes its key signature makes sharp or flat for half, and all its other notes for the other half.
- [x] C major, A minor, and D minor count for every excerpt in the key, with all its notes weighed alike. C major and A minor have no sharps or flats in their key signature, and an Initial-level excerpt in D minor keeps to the five notes from D to A, so it never reaches the B flat.
- [x] A pattern's name says exactly what is detected, in ABRSM's wording put into American terms: "Accidentals in minor keys" for the raised sixth and seventh, "Leaps beyond a fifth", "Dotted quarter and eighth", "Dotted eighth and sixteenth", "Leaving five-finger position", "Four-note chords between the hands", and "Runs of thirds or sixths". Eighth notes are two patterns, as ABRSM introduces them: "Eighth notes in pairs" at the Initial level, and "Eighth notes in fours", four or more in a row, at Level 1.
- [ ] Every notation feature in the table below that the app can judge has a pattern in the catalog. Dynamics, hairpins, slurs, and legato have none, since how loudly and how smoothly notes are played is not judged. Pedal marks are left out of excerpts instead.
- [x] Excerpts in 2/4 at Level 2 and below have four or eight measures rather than ABRSM's six, since music is seldom phrased in sixes and too few excerpts would fit.
- [x] Some patterns are left out of practice: accents, since how loudly a note is played is not judged; staccato and tenuto, since how long a note is held is not judged; fermatas and tempo changes, since exercises are played at a steady tempo; whole-measure rests, since an exercise at the Initial level is for one hand alone, which seldom rests for a whole measure; and 5/8, 5/4, 7/8, and 7/4 time, since few pieces are written in them. Excerpts may still contain them, but they are never introduced, focused on, or needed for a level check, and the sight-reading home lists them for the level with the reason.
- [x] Note values and other notation terms are the American ones (quarter note, eighth note, measure, pickup), in the app and in these documents; ABRSM's British terms are translated.

| Level   | Length                      | Time               | Keys (major; minor) | Hands and chords                                                                    | Also introduced                                                                                                                              |
| ------- | --------------------------- | ------------------ | ------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Initial | 4 measures in 4/4, 6 in 2/4 | 2/4, 4/4           | C; D                | Each hand on its own, in the five-finger position from the key note up to the fifth | Half and quarter notes; eighth notes in pairs; whole-measure rests; legato, staccato; _p_, _f_                                               |
| 1       | adds 4 measures in 3/4      | adds 3/4           | adds G, F; A        | Any five-finger position                                                            | Dotted half notes; eighth notes in fours; half and quarter rests; occasional accidentals in minor keys; slurs, accents; _mp_, _mf_, hairpins |
| 2       | same                        | same               | adds D; E, G        | Hands together                                                                      | Whole notes; dotted quarter and eighth; ties; _pp_                                                                                           |
| 3       | up to 8                     | adds 3/8           | adds A, B♭, E♭; B   | Outside five-finger positions; two-note chords in either hand                       | Dotted eighth and sixteenth; simple sixteenth-note patterns; eighth rests                                                                    |
| 4       | about 8                     | adds 6/8           | same                | same                                                                                | Pickup; chromatic notes; fermata; tenuto                                                                                                     |
| 5       | 8 to 12                     | same               | adds E, A♭; F♯, C   | Four-part chords, at most two notes in either hand                                  | Simple syncopation; _ff_; slowing at the end                                                                                                 |
| 6       | 12 to 16                    | adds 9/8, 5/8, 5/4 | adds C♯, F minor    | Right pedal                                                                         | Triplets; clef changes                                                                                                                       |
| 7       | 16 to 20                    | adds 7/8, 7/4      | same                | Una corda pedal                                                                     | Tempo changes; 8va                                                                                                                           |
| 8       | about a page                | adds 12/8          | adds B, D♭          | Three-part chords in either hand; spread chords                                     | Simple ornaments; acceleration                                                                                                               |

ABRSM gives no limits on how far a hand stretches or moves, how many leger lines a note is written on, or how fast a hand plays, so the app sets its own, in the table below, so that each level is only a little harder than the one before. Each limit applies to each hand that plays, except the last, which counts both hands together.

- The span is the distance between a hand's lowest and highest notes, and the leap the largest move between its consecutive notes or chords.
- Leger lines are counted for each note against the clef of its own staff where it is written, with a note under an octave sign judged where it is printed. Middle C counts as none, since five-finger positions at the first levels start or end on it.
- The speed is the notes a hand strikes per second, on average, at the tempo the exercise is played at.
- The busiest stretch is the most times a hand strikes within any half note's length, a chord counting once, given per second at the exercise's tempo. It keeps out a burst of quick notes that the average speed hides. For both hands, each hand striking at a moment counts once.
- At Level 3 and below the right hand must read treble clef and the left hand bass clef throughout.

| Level      | Span                         | Leap                        | Leger lines | Notes per second | Busiest stretch | Busiest stretch, both hands |
| ---------- | ---------------------------- | --------------------------- | ----------- | ---------------- | --------------- | --------------------------- |
| Initial, 1 | a fifth (7 semitones)        | a fifth (7 semitones)       | none        | 3                | 4               | 4.5                         |
| 2          | same                         | same                        | none        | 3.5              | 4.5             | 5                           |
| 3          | an octave                    | an octave                   | 2           | 4.5              | 5               | 5.5                         |
| 4          | an octave and a fourth (17)  | a ninth (14)                | 2           | 5.5              | 7               | 10                          |
| 5          | 18 semitones                 | 15 semitones                | 3           | 6.5              | 8.5             | 13                          |
| 6          | 22 semitones                 | an octave and a fourth (17) | 3           | 7.5              | 10              | 16                          |
| 7          | 26 semitones                 | an octave and a fifth (19)  | 4           | 9                | 12              | 20                          |
| 8          | two octaves and a fifth (31) | two octaves (24)            | 5           | 11               | 14              | 24                          |

## Sight-reading exercises

- [x] An excerpt is rendered as a piece of its own: the clef, key signature, time signature, and tempo in effect at its first measure are written at its start, a pickup before its first full measure is kept unless it holds only rests, as it can once one hand is kept, and the source's measure numbers, title, and part name are not shown. **(technical)**
- [x] An excerpt shows no marks that the exercise does not ask the user to play: pedal marks, sudden accents (_sf_, _sfz_, _fz_, _rfz_, and the like), chord symbols, first and second endings, and technical marks written for other instruments, such as string numbers and bowings, are removed. Ordinary dynamics and hairpins stay, with one dynamic for each moment: where the upper staff states a dynamic, a dynamic on the lower staff at the same moment is removed, and a staff keeps only the first of several dynamics stated before its next note, and none stated after its last note. A dynamic that repeats the one already in effect on its staff, with no hairpin or written change between them, is removed, and so are the dynamics of a voice the top line leaves out. Words written among the dynamics, such as _dolce_, are removed. Fingering stays as written, since sight-reading tests sometimes print it.
- [x] An excerpt shows no hairpin that reads oddly once the music around it is gone: one that starts in a measure where a staff plays no note, one that continues past a barline or is never ended, and one still open when the excerpt's last note begins, since it leads into music the excerpt leaves out.
- [x] An excerpt shows no accidental that changes nothing and cancels nothing: one whose note already has that alteration from the key signature and earlier notes on its staff in the measure, when no note of the same letter in that measure or the one before has another alteration. Such an accidental is usually a courtesy for a note outside the excerpt.
- [x] An excerpt shows no stem direction or rest left over from music it no longer has: on a staff that plays a single voice in a measure, the stems are drawn the usual way rather than as the source forced them, which a transposition can make wrong; the rests of a voice that plays nothing on that staff in that measure are removed, and its rests are placed by the renderer and shown even where the source hid them, except in a pickup.
- [x] An excerpt ends with a final barline, and an excerpt of a score that never states a time signature is written in 4/4, the meter the app assumes when reading such a score.
- [x] An excerpt never runs past a double bar or repeat sign into the next section, except where the sign follows a pickup at the start of the piece. Such runs still count towards the piece's grade.
- [x] An excerpt shows the tempo the exercise is played at, written once at its start as a metronome mark in the beat its time signature counts, and none of the source's tempo markings. A cut-time symbol is written as numbers, since the exercise is counted in its beats. Colors from the source are dropped, and a white rest, which is how some score editors hide a rest, stays hidden.
- [x] An excerpt read with one hand is described by the patterns of that hand's part alone, and notes tied into its first measure count as struck there, as the excerpt shows them. **(technical)**
- [x] An excerpt cut from a piano written as two single-staff parts keeps both hands.
- [x] The only adaptations are transposition, one hand only, an octave shift of one hand, thinning chords to their outer notes, removing ornaments and grace notes, doubling every note value, and keeping only the right hand's top line. Notes are never added, a hand is moved only by a whole octave, rhythms are changed only by doubling every value, and notes are never recomposed. A segment that no adaptation makes fit is not used.
- [x] An excerpt is fitted to a level as written if it can be, then transposed, then with one hand, then with both changes. Only at Level 3 and below, music that still does not fit is tried again in the same order with only the right hand's top line, then with its note values doubled, and then with both.
- [x] Only at Level 3 and below, each of those readings is also tried with the fewest further changes first: ornaments removed, then chords thinned, then both; then an octave shift of one hand, alone and then with those removals. So an exercise never has its chords thinned when removing ornaments was enough, and the other way around.
- [x] Thinning keeps the outer notes of each chord of three or more notes. Removing ornaments drops ornaments, grace notes, and tremolos on a single note; music with a tremolo between two notes is not adapted this way, since it has no plain reading.
- [x] An octave shift moves one hand by an octave only to bring it within the level's limit on leger lines, only where the hand stays in its usual clef with no octave sign, and never so that the hands overlap.
- [x] Note values are doubled only in 2/4, written as 4/4, and in 3/8, written as 3/4, so that the barlines stay where they were, and only when every note has a written double, which a whole note does not. A rest that fills its measure keeps its value. Its eighth notes and shorter values are beamed again by the beat of the new meter. The doubled excerpt keeps the exercise's tempo in quarter notes, which is never faster than the source's, so it sounds at half its written speed or slower.
- [x] The right hand's top line keeps the highest note at each moment, unless a note kept earlier still sounds at or above it, and keeps a tied note when the note it continues was kept. It is written as one voice, with rests in its gaps, its eighth notes beamed again by the beat, its slurs mended, and the staccato, accent, or fermata of a chord moved onto the kept note, but never onto a tied note that continues an earlier one. It is offered only for music in which the right hand plays more than one note at once.
- [x] One hand only is used at Level 2 and below. When an excerpt for both hands is read with one, the hand kept is the one carrying the melody, so that a bass line, a broken chord, or a figure around a held note is never read as a tune. The left hand may also be read alone under a right-hand melody that keeps moving, when it moves by step at least seven times in ten, as in a canon or a tune passed between the hands. Besides its preferred way of fitting a level, an excerpt is also offered transposed into each key that level adds, of its own mode, so that the new keys have enough music; these versions are chosen only when no excerpt as first fitted would do.
- [x] An excerpt keeps one key signature throughout, so that a transposition never produces an impossible key signature.
- [ ] A transposition moves the music by at most six semitones, spells the notes for the target key, and keeps every hand within the level's range.
- [ ] A transposed exercise names the source's key with its mode, so that an excerpt in a minor key is not described by its relative major.
- [x] Every pattern detector names the steps it covers, so that an exercise's result can be attributed to patterns note by note. **(technical)**
- [x] The pattern detectors, the segmentation, and the excerpt builder are tested against fixture scores with known patterns, segments, and excerpts. **(technical)**
- [x] The analysis of a user-added piece into candidate segments runs while the progress dialog is shown, when the piece is added or imported, or at launch when the analyser has changed. It is cached by piece id and analyser version, so that it is redone only when the analysis changes. **(technical)**
- [x] Each built-in piece ships with its sight-reading analysis, so the app never has to analyse a built-in piece on the user's device. These analyses are produced by the app's own analysis code, and CI fails if any of them is missing or out of date. **(technical)**
- [ ] While pieces are analysed, the progress dialog keeps updating: no single frame takes longer than about 100 milliseconds, including while a score is read for analysis. **(technical)**
- [x] The timing tolerance is wide at Level 1 and narrows with each level, so that early learners are judged on keeping going, not on precision.
- [x] A daily set never holds two excerpts that share a measure of a piece, never repeats a measure of a piece used in the last four weeks, never follows a segment with its transposition the next day, and alternates composers and pieces where the sources allow.
- [x] Music a piece plays more than once, as a repeated passage or a theme brought back in another key, is offered as one excerpt, where it first appears.
- [x] At each level, a piece offers each melody once, even when it comes back over another accompaniment or with another cadence. An excerpt is not offered at a level when the melody it is read with, as its adaptations leave it, matches that of an earlier excerpt at the same level in every measure, or in all but one when it has four measures or more.
- [x] An exercise's MusicXML is stored with it, so that its history can be shown after the source piece is deleted. **(technical)**
- [ ] A built-in piece's file never changes once shipped; a corrected edition is a new piece with a new id, so that sections and exercise history keep pointing at the right measures. **(technical)**
- [ ] The exercise header and countdown fit beside four measures of notation on a phone in landscape.

## Scales and arpeggios

- [x] The scales and arpeggios of each level follow the ABRSM scale and arpeggio requirements for the matching grade, as in the first table below. It is taken from the ABRSM Piano Practical Grades Qualification Specification 2025 & 2026 (pages 13 and 20 to 44), which the 2027 & 2028 specification leaves unchanged.
- [x] Each kind is one of ABRSM's required types whose notes the app can judge, introduced at the level that first asks for it:
  - Initial: scales with one hand, contrary-motion scales, arpeggios with one hand;
  - Level 1: scales with hands together;
  - Level 2: chromatic scales;
  - Level 3: chromatic contrary-motion scales, arpeggios with hands together, harmonic minor scales;
  - Level 4: chromatic scales with hands together;
  - Level 5: diminished sevenths;
  - Level 6: dominant sevenths, melodic minor scales;
  - Level 7: scales a third apart, scales in thirds with one hand, arpeggios in first inversion;
  - Level 8: scales a sixth apart, scales in sixths with one hand, chromatic scales a sixth apart, whole-tone scales, arpeggios in second inversion.
- [x] A scale or arpeggio's score follows the requirements: up and back down through its range, in even eighth notes grouped in fours; the hands an octave apart when they play together; a contrary-motion scale with the hands starting on the same note unless the table says otherwise; an arpeggio in root position unless an inversion is asked for; a dominant seventh ending on the key note; and a scale in thirds with the key note as its lower note, or in sixths as its upper note.
- [x] In a scale or arpeggio's score, each staff stays in its clef while its notes need no more than three leger lines, and changes clef otherwise. An octave sign appears only where a clef change would not help: 8va above a treble clef, or 8vb below a bass clef.
- [x] A scale or arpeggio's score prints the fingering of Oscar Beringer's _Daily Technical Studies_ (1889), whose appendix fingers the scales, arpeggios, sevenths, and chromatic scales of every key. A natural minor scale, which Beringer does not give, takes the fingering of his melodic minor coming down, which has the same notes. Fingers are printed on the first and last notes, where the line turns, and on the two notes either side of a thumb passing under or a finger crossing over, as in Beringer. A five-finger position puts one finger on each key, and an arpeggio within it takes the first, third, and fifth fingers.
- [ ] Scales in thirds and in sixths in one hand show Beringer's fingering.
- [ ] Whole-tone scales show fingering from a published source.
- [ ] Where Beringer gives two fingers for a note and ABRSM's current books suggest the second, the score prints the second. Today it prints Beringer's first, so the right hand starts B♭ major, for example, on the fourth finger rather than the second.
- [x] A minor scale is written in the natural form up to Level 2, where ABRSM accepts any form; in the harmonic form from Level 3, where ABRSM no longer accepts the natural one; and in both the harmonic and the melodic form from Level 6, where ABRSM requires both. Contrary-motion scales and scales a third or a sixth apart use the harmonic form, as ABRSM specifies. Choosing the natural form up to Level 2 and the harmonic one at Levels 3 to 5, where ABRSM leaves the choice to the candidate, is the app's own decision.
- [x] When a scale or arpeggio is played from memory and in the level check, the notation is hidden, since ABRSM asks for scales and arpeggios from memory. It is shown when the user practices from the score and after a run ends.
- [x] A scale or arpeggio played from memory keeps the speed ABRSM recommends for the level (page 14), as in the second table below. ABRSM gives each speed as a beat, a quarter note up to Grade 4 and a half note from Grade 5, for notes played in groups of four eighth notes; the table gives the notes per second that this comes to.
- [x] How long a key is held is not judged, so a requirement that ABRSM asks for staccato, or "legato or staccato", is judged by its notes alone, and a scale in thirds is played at its legato speed. Fingering is not judged either. The scales level lists these with the reason.
- [x] How well a scale or arpeggio is played is worked out from the recorded exercises played from memory, not stored. Practicing from the score does not count towards it. **(technical)**
- [x] The thresholds start as those of sight-reading: played well at 90% of its notes right in three of the last five exercises from memory; a level check passes at 85% notes and 85% timing on average. They are to be tuned on real attempts.
- [x] The scales level and the sight-reading level are independent: neither unlocks or limits anything in the other.
- [x] A scale or arpeggio's notation is produced as MusicXML and shown, played back, and judged by the same score view and engines as any piece. **(technical)**

Each row lists what the level asks for. "HT" means hands together and "oct." octaves; keys are given as majors, then minors.

| Level   | Scales, one hand                        | Scales, hands together                                       | Contrary-motion scales | Chromatic scales                                                                          | Arpeggios                                                        | Also                                                                                                                                                                                                           |
| ------- | --------------------------------------- | ------------------------------------------------------------ | ---------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Initial | C; D minor; 1 oct.                      | —                                                            | C, over a fifth        | —                                                                                         | One hand: C; D minor; over a fifth                               | —                                                                                                                                                                                                              |
| 1       | G, F; A, D minor; 2 oct.                | C; 1 oct.                                                    | C; 1 oct.              | —                                                                                         | One hand: G; A minor; 1 oct.                                     | —                                                                                                                                                                                                              |
| 2       | D, A; E, G minor; 2 oct.                | G, F; A, D minor; 2 oct.                                     | C; 2 oct.              | From D, one hand, 1 oct.                                                                  | One hand: D, A; E, G minor; 2 oct.                               | —                                                                                                                                                                                                              |
| 3       | B♭, E♭; B, C minor; 2 oct.              | D, A; E, G minor; 2 oct.                                     | E; 2 oct.              | From D, contrary motion, 1 oct.                                                           | HT: D, A; E, G minor. One hand: B♭, E♭; B, C minor. 2 oct.       | —                                                                                                                                                                                                              |
| 4       | B, F♯, A♭; F♯, F minor; 2 oct.          | B♭, E♭; B, C minor; 2 oct.                                   | E♭; C minor; 2 oct.    | From F♯, HT, 2 oct.                                                                       | HT: B♭, E♭; B, C minor. One hand: B, F♯, A♭; F♯, F minor. 2 oct. | —                                                                                                                                                                                                              |
| 5       | A♭; F minor; 2 oct. (staccato in ABRSM) | A, E, B, F♯, D♭; F♯, C♯, G♯, E♭, B♭ minor; 2 oct.            | D♭; C♯ minor; 2 oct.   | Contrary motion, the left hand from F♯ and the right from A♯, a major third apart, 2 oct. | HT: A, E, B, F♯, A♭, D♭; F♯, C♯, G♯, E♭, F, B♭ minor; 2 oct.     | Diminished seventh from B, one hand, 2 oct.                                                                                                                                                                    |
| 6       | —                                       | D, F, A♭, B; D, F, G♯, B minor; 4 oct.                       | The same keys; 2 oct.  | From G♯ and from B, HT, 4 oct.                                                            | HT: the same keys; 4 oct.                                        | Dominant sevenths in D, F, A♭, and B; diminished sevenths from G♯ and from B; all HT, 4 oct.                                                                                                                   |
| 7       | —                                       | D♭, E, G, B♭; C♯, E, G, B♭ minor; 4 oct.; also a third apart | The same keys; 2 oct.  | Contrary motion, the left hand from C♯ and the right from E, a minor third apart, 2 oct.  | HT: the same keys, in first inversion; 4 oct.                    | Scale in thirds, one hand: G; 2 oct. Dominant sevenths in D♭, E, G, and B♭; diminished sevenths from B♭ and from E; HT, 4 oct.                                                                                 |
| 8       | —                                       | C, E♭, F♯, A; C, E♭, F♯, A minor; 4 oct.; also a sixth apart | The same keys; 2 oct.  | HT, the left hand from E♭ and the right from C, a major sixth apart, 4 oct.               | HT: the same keys, in second inversion; 4 oct.                   | Scale in thirds, one hand: E♭; scale in sixths, one hand: C; 2 oct. Whole-tone scales from E♭ and from C, HT, 4 oct. Dominant sevenths in C, E♭, F♯, and A; diminished sevenths from E♭ and from C; HT, 4 oct. |

Speeds, in notes per second:

| Level   | Scales, including contrary-motion, chromatic, and whole-tone | Arpeggios, including dominant and diminished sevenths | Scales a third or a sixth apart | Scales in thirds, one hand | Scales in sixths, one hand |
| ------- | ------------------------------------------------------------ | ----------------------------------------------------- | ------------------------------- | -------------------------- | -------------------------- |
| Initial | 1.8                                                          | 1.7                                                   | —                               | —                          | —                          |
| 1       | 2.0                                                          | 1.9                                                   | —                               | —                          | —                          |
| 2       | 2.2                                                          | 2.1                                                   | —                               | —                          | —                          |
| 3       | 2.7                                                          | 2.4                                                   | —                               | —                          | —                          |
| 4       | 3.3                                                          | 2.7                                                   | —                               | —                          | —                          |
| 5       | 4.0                                                          | 2.9                                                   | —                               | —                          | —                          |
| 6       | 4.8                                                          | 3.3                                                   | —                               | —                          | —                          |
| 7       | 5.3                                                          | 3.7                                                   | 4.0                             | 3.1                        | —                          |
| 8       | 5.9                                                          | 4.4                                                   | 4.0                             | 3.5                        | 3.6                        |

## Engineering

- [x] All TypeScript type-checks with no errors. **(technical)**
- [x] The step model, practice engine, progress calculations, and bundle codec have unit tests. **(technical)**
- [x] One end-to-end test covers adding a piece, practicing a section with simulated MIDI input, and seeing the attempt recorded. **(technical)**
- [ ] Continuous integration runs formatting checks, linting, unit tests, the production build, and end-to-end tests on every push. **(technical)**
