# Harmonic analysis

The analysis screen shows how a passage can be heard as it unfolds: which notes belong to the chords and which decorate them, which voice each note belongs to, what the chords are and what part each plays in the key, where the key changes, and where phrases end. It goes through the music one note at a time. At each note it shows every **reading** considered so far, which is one way of hearing part of the passage, together with how well supported each reading is and what the new note changed.

For now the screen shows one prepared example, the first eight measures of Clementi's Sonatina in C major, Op. 36 No. 1, at the address `/analysis`.

## Stepping through the music

A user,

- when they open the analysis,
  - [x] sees the passage's notation on a single line, with the cursor on its first note.
  - [x] sees the music after the cursor dimmed, since it has not been heard yet.
  - [x] sees where the cursor is, as a measure and beat, with a plain description of what is heard there: which notes begin, and how each hand moves to them.
  - [x] sees the list of what the note changed, and the closer look at one reading, beside the score and its rows.
- when they choose Next or Previous, or press the right or left arrow key,
  - [x] moves the cursor one note forward or back.
  - [x] sees the score stay in the same place on the screen.
- when they choose Start or End,
  - [x] moves the cursor to the first or the last note.
- when they choose the dot under a note,
  - [x] moves the cursor to that note.
- when they choose a measure of the score,
  - [x] moves the cursor to the first note of that measure.
- when they move the cursor to a note, in any of these ways,
  - [x] hears the notes that begin there.
- when they turn off Play each note,
  - [x] moves the cursor without a sound.
- when the passage is wider than the screen,
  - [x] sees it scroll sideways to keep the cursor in view.
- when they turn on Show the whole passage,
  - [x] sees the score shrink until the whole passage fits across its box, with every row under it.
- when they open the analysis of a piece from their library,
  - [ ] sees an analysis the app worked out from the piece's notes.

## Readings under the score

A user,

- when the cursor is on any note,
  - [x] sees a bar for each reading considered so far, under the music it is about, in rows for notes, voices, chords, Roman numerals, key, cadences, and phrases.
  - [x] sees only readings that the music up to the cursor suggests.
  - [x] sees Roman numerals only for the keys and chords of the highlighted way of hearing the passage, or of the most likely one when every reading is shown.
  - [x] sees chords only over the bass of the highlighted way of hearing the passage, or of the most likely one when every reading is shown.
  - [x] sees each note heard so far colored by its voice, the melody, an inner voice, or the bass, as the highlighted way of hearing the passage hears it, or the most likely one when every reading is shown.
  - [x] sees the bars of the voices row in the same colors, with the melody on top and the bass at the bottom, as on the score.
  - [x] sees one bar for the bass for as long as it stays on the same note, named after that note.
  - [x] sees a cadence's bar on the beat where the music comes to rest, with its name in full.
  - [x] sees a reading that names another more exactly over the same music, such as a parallel period for a period, in its place.
  - [x] sees each row keep the same height from note to note.
  - [x] sees a better-supported reading in a fuller color.
  - [x] sees readings that compete for the same music stacked, with the likeliest on top.
  - [x] sees a reading move up or down the stack as it becomes more or less likely than its neighbors.
  - [x] finds how likely each reading is said in words that compare it with the others: most likely, nearly as likely, less likely, or far less likely.
  - [x] sees a reading that has just lost nearly all its support struck through.
  - [x] sees a larger dot under a note that changed more in the highlighted way of hearing the passage, or in the most likely one when every reading is shown, and a small dot under a note that changed nothing in it.
- when they move the cursor past the note where a reading lost nearly all its support,
  - [x] no longer sees that reading, unless the music brings it back.
- when the note under the cursor changed a reading,
  - [x] sees that reading's bar outlined, in a color that tells whether it is new, stronger, weaker, or heard differently.

## What the music leads a listener to expect

Some notes and chords lead a listener to expect what comes next: the leading tone tends to rise to the tonic, the seventh of a chord tends to fall by step, and a dominant chord tends to go on to its tonic. The screen shows what is expected just past the cursor, as the highlighted way of hearing the passage hears it, or the most likely one when every reading is shown.

A user,

- when the note under the cursor, or one still sounding, is a leading tone or the seventh of a chord, and the next note in its voice has not been heard yet,
  - [x] sees a faint, outlined note head just past the cursor, where the note it tends to move to would be written.
- when the chord under the cursor is a dominant, and the next chord has not been heard yet,
  - [x] sees a dashed bar in the chords row just past the cursor, named after the chord it tends to go on to.
- when the next note in that voice, or the next chord, is heard,
  - [x] no longer sees what was expected, whether or not the music went where it tended to.

## Choosing which readings to highlight

The same notes can often be heard more than one way: a phrase might be in C major, or it might already have moved to G major. The user can highlight only the most likely way of hearing the passage, or swap in a less likely reading to see how the rest of the passage would be heard with it.

A user,

- when the cursor is on any note,
  - [x] sees a row of buttons above the score, headed "Readings to highlight": "Every reading", "The most likely", and one for each less likely reading still in the running, named after that reading and the measures it covers, the closest runners-up first.
  - [x] sees one button for readings that differ only slightly, such as the same chord ending a note sooner.
  - [x] sees the buttons on one line, which scrolls sideways when they do not fit.
- when they press "The most likely",
  - [x] sees the way of hearing the passage that accounts for its notes best highlighted, and the others faded.
- when they press the button for a less likely reading,
  - [x] sees the most likely way of hearing the passage highlighted with that reading swapped in, along with any readings that only make sense alongside it, and the others faded.
  - [x] sees the Roman numerals switch to the keys and chords of that way of hearing the passage, and the chords to its bass.
- when they press "Every reading",
  - [x] sees all the bars plain again.
- when they move the cursor back to a note that comes before the reading they chose,
  - [x] sees every reading, and finds their choice highlighted again once the cursor reaches it.

## What a note changes

A user,

- when the cursor is on a note that changed some readings,
  - [x] sees a list of the changes: for each, what kind of change it is, the reading and where it lies, and its support before and after.
  - [x] sees the changes to the highlighted way of hearing the passage first, or to the most likely one when every reading is shown: a new chord, cadence, key, or phrase before smaller changes.
  - [x] sees the changes to other readings after those, under their own heading, the likeliest readings first.
  - [x] sees the reasons for each change, each with the principle it comes from and how much it counted.
  - [x] sees, in an analysis the app worked out, the note or chord behind each change, such as an F♯ that lies outside the scale of C major.
  - [x] sees which changes are about music heard before this note.
  - [x] sees a change that only follows from another, such as a Roman numeral that gains support because its key did, listed beneath the change it follows from.
- when the cursor is on a note that changed many less likely readings,
  - [x] sees the few likeliest of them, and the rest when they ask for them.
- when the cursor is on a note that changed nothing in the highlighted way of hearing the passage,
  - [x] sees that the note fits how the music is already heard, followed by any changes to other readings.

## Terms explained

An explanation opens in a small popover beside the word or button that was chosen, over the rest of the screen, so nothing else on the screen moves.

A user,

- when a sentence on the screen uses a term of music theory, such as "passing tone" or "half cadence",
  - [x] sees the term underlined.
- when they choose an underlined term,
  - [x] sees a plain explanation of the term beside the very word they chose.
- when they choose the name of a row under the score,
  - [x] sees an explanation of what the row shows, beside the name.
- when they choose the question mark at the end of the choices above the score,
  - [x] sees a short explanation of the ways of hearing the passage and what choosing one does.
- when an explanation is open and they choose another underlined term or row name,
  - [x] sees that explanation in its place, beside the new choice.
- when an explanation is near the right or bottom edge of the screen,
  - [x] sees all of it, moved or opened upward to stay on the screen.
- when they choose Close, choose the same word again, tap or click anywhere else, or press Escape,
  - [x] no longer sees the explanation.
- when they scroll, or move the cursor to another note,
  - [x] no longer sees the explanation, since what it was beside may have moved or changed.

## A closer look at one reading

A user,

- when they choose a reading's bar, or a change in the list,
  - [x] sees the reading as a full sentence, where it lies, and how well supported it is.
  - [x] sees the readings it rests on, the readings that rest on it, and the readings it competes with, each with its support.
  - [x] sees those readings marked under the score, and the unrelated ones faded.
  - [x] sees every change to the reading so far, each with its reasons, and a chart of its support over the passage up to the cursor.
- when they choose a note in the reading's history,
  - [x] moves the cursor to that note.
- when they move the cursor to a note before the reading came up,
  - [x] sees that nothing heard so far suggests it, and still sees it described.
- when they choose the same reading again,
  - [x] sees every bar under the score plain again.
