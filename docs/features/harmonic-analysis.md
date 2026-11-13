# Harmonic analysis

The analysis screen shows how a passage can be heard as it unfolds: which notes belong to the chords and which decorate them, what the chords are and what part each plays in the key, where the key changes, and where phrases end. It goes through the music one note at a time. At each note it shows every **reading** considered so far, which is one way of hearing part of the passage, together with how well supported each reading is and what the new note changed.

For now the screen shows one prepared example, the first eight measures of Clementi's Sonatina in C major, Op. 36 No. 1, at the address `/analysis`.

## Stepping through the music

A user,

- when they open the analysis,
  - [x] sees the passage's notation on a single line, with the cursor on its first note.
  - [x] sees the music after the cursor dimmed, since it has not been heard yet.
  - [x] sees where the cursor is, as a measure and beat, with a plain description of what is heard there.
- when they choose Next or Previous, or press the right or left arrow key,
  - [x] moves the cursor one note forward or back.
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
- when they open the analysis of a piece from their library,
  - [ ] sees an analysis the app worked out from the piece's notes.

## Readings under the score

A user,

- when the cursor is on any note,
  - [x] sees a bar for each reading considered so far, under the music it is about, in rows for notes, chords, Roman numerals, key, cadences, and phrases.
  - [x] sees only readings that the music up to the cursor suggests.
  - [x] sees a better-supported reading in a fuller color.
  - [x] sees readings that compete for the same music stacked, with the best supported on top.
  - [x] sees a reading that has lost nearly all its support struck through rather than removed.
  - [x] sees a larger dot under a note that changed more readings.
- when the note under the cursor changed a reading,
  - [x] sees that reading's bar outlined, in a color that tells whether it is new, stronger, weaker, or heard differently.

## Ways of hearing the whole passage

Readings that can all hold together make up one way of hearing the passage. The best-supported way takes the stronger reading wherever two compete. Each other way takes up one reading that the best-supported way leaves out, along with everything that reading rests on.

A user,

- when the cursor is on any note,
  - [x] sees a choice above the score between every reading, the best-supported way of hearing the passage so far, and each other way, named after the reading that sets it apart and the measures it lies in.
- when they choose the best-supported way, or another way,
  - [x] sees the readings that belong to it under the score as before, and the others faded.
- when they choose every reading,
  - [x] sees all the bars plain again.
- when they move the cursor to a note before the way they chose came up,
  - [x] sees every reading, and finds their choice shown again once the cursor reaches it.

## What a note changes

A user,

- when the cursor is on a note that changed some readings,
  - [x] sees a list of the changes: for each, what kind of change it is, the reading and where it lies, and its support before and after.
  - [x] sees the reasons for each change, each with the principle it comes from and how much it counted.
  - [x] sees which changes are about music heard before this note.
  - [x] sees a change that only follows from another, such as a Roman numeral that gains support because its key did, listed beneath the change it follows from.
- when the cursor is on a note that changed nothing,
  - [x] sees that the note fits how the music is already heard.

## Terms explained

A user,

- when a sentence on the screen uses a term of music theory, such as "passing tone" or "half cadence",
  - [x] sees the term underlined.
- when they choose an underlined term,
  - [x] sees a plain explanation of the term above the list of changes.
  - [x] keeps seeing the explanation as they move the cursor.
- when they choose the name of a row under the score,
  - [x] sees an explanation of what the row shows.
- when they choose Close, or the same term again,
  - [x] no longer sees the explanation.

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
