# Harmonic analysis

The analysis screen shows how a passage can be heard as it unfolds: which notes belong to the chords and which decorate them, which voice each note belongs to, what the chords are and what part each plays in the key, where the key changes, and where phrases end. It goes through the music one note at a time. At each note it shows every **reading** considered so far, which is one way of hearing part of the passage, together with how likely each reading is and what the new note changed.

The screen opens for any piece in the library, from the piece's page. The app works out the analysis on the device, from the piece's notes, while the user already looks at the first measures. The screen also shows a prepared example, the first eight measures of Clementi's Sonatina in C major, Op. 36 No. 1, at the address `/analysis`, with an analysis written by hand beside the one the app works out.

## Opening the analysis of a piece

The analysis hears a piece as it is written, from its first measure to its last: each measure once, without the repeats, and only the last of the endings of a repeated passage. A long piece can take many minutes to work out, and the screen can be used all the while.

A user,

- when they choose Harmonic analysis in the More menu of a piece's page,
  - [x] sees the analysis screen for that piece, at an address of its own that they can reload or share.
- when they open an address that names a measure and beat,
  - [x] sees the cursor on that note, with the score and its rows scrolled to show it.
- when the analysis screen opens,
  - [x] sees the first measures as soon as they are worked out, while the rest of the piece is worked out in the background.
- while the rest of the analysis is being worked out,
  - [x] sees how far it has come, as in "Worked out up to measure 12 of 48."
  - [x] can step through the part already worked out, and sees the music after it covered with stripes.
  - [x] finds the cursor stop at the last note worked out, until more of the analysis is ready.
- when the app cannot work out the analysis of a piece,
  - [x] sees a plain message saying so, with a way back to the piece.
- when they choose the way back, at the top of the screen,
  - [x] returns to the piece's page, and the app stops working on the analysis.
- when they open the prepared example,
  - [x] can switch between the analysis written by hand and the one the app works out.

## Stepping through the music

A user,

- when they open the analysis,
  - [x] sees the passage's notation on a single line, with the cursor on its first note.
  - [x] sees the music after the cursor dimmed, since it has not been heard yet.
  - [x] sees where the cursor is, as a measure and beat, with a plain description of what is heard there: which notes begin, and how each hand moves to them.
  - [x] sees the number of each measure along the bottom of the score, where its first note is, in view however far down the rows they scroll.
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

## Readings under the score

The same notes can often be heard more than one way: a phrase might be in C major, or it might already have moved to G major. A **way of hearing the passage** takes one of the competing readings for each stretch of the music. The screen follows the most likely way of hearing the passage, or, while a reading is chosen, the likeliest one that takes that reading.

A user,

- when the cursor is on any note,
  - [x] sees a bar for each reading considered so far, under the music it is about, in rows for notes, voices, chords, Roman numerals, key, cadences, and phrases.
  - [x] sees only readings that the music up to the cursor suggests.
  - [x] sees Roman numerals only for the keys and chords of the way of hearing the passage that the screen follows.
  - [x] sees chords only over the bass of the way of hearing the passage that the screen follows.
  - [x] sees each chord named by its chord symbol, such as Am, G7, or F7♭9 for a dominant seventh chord on F with a lowered ninth.
  - [ ] sees a chord that sounds without one of its notes named with what it lacks, such as "C (no 3rd)" for C and G heard without E.
  - [x] sees music where no chord is heard hatched on the chords row and marked "No chord" where there is room, so that it does not look like the chord before it going on.
  - [x] sees each note heard so far colored by its voice, the melody, an inner voice, or the bass, as the way of hearing the passage that the screen follows hears it.
  - [x] sees the bars of the voices row in the same colors, with the melody on top and the bass at the bottom, as on the score.
  - [x] sees one bar for the bass for as long as it stays on the same note, named after that note.
  - [x] sees a cadence's bar on the beat where the music comes to rest, with its name in full.
  - [x] sees a reading that names another more exactly over the same music, such as a parallel period for a period, in its place.
  - [x] sees each row keep its height as they move back and forth, growing only when a note needs more room than the notes they have already stopped on.
  - [x] sees a likelier reading in a fuller color.
  - [x] sees readings that compete for the same music stacked, with the likeliest on top.
  - [x] sees a cadential six-four, or a dominant chord passing between two tonic chords, named with its key like the Roman numerals ("Am: Cad⁶₄") and stacked right under the Roman numeral of the chord it reads, above bars that group several chords, such as a progression.
  - [x] sees a reading drawn beside the way of hearing the screen follows called "Nearly as likely" at most, never "Most likely".
  - [x] sees the key preferred at the cursor above the keys behind it and named in heavier type, even when another key began earlier. A key that has ended is ranked where it was likeliest, and its likelihood word says the same.
  - [x] sees each key named by how it relates to the home key as well, such as "G major, the dominant key" or "A minor, the relative minor" in a piece in C major, and a key with no such name by the Roman numeral of its tonic in the home key, such as "E♭ major (♭III)".
  - [x] sees the home key itself named as such, as in "C major, the home key", and a key whose bar has no room for its relation named by its own name alone.
  - [x] sees a reading move up or down the stack as it becomes more or less likely than its neighbors.
  - [x] finds how likely each reading is said in words that compare it with the others: most likely, nearly as likely, less likely, or far less likely.
  - [x] sees a reading that has just been set aside, because others account for the music much better, struck through.
  - [x] sees a larger dot under a note heard so far that changed more in the way of hearing the passage that the screen follows, and a small dot under a note that changed nothing in it, once the cursor has stopped on that note.
- when they move the cursor past the note where a reading was set aside,
  - [x] no longer sees that reading, unless the music brings it back.
- when a key that was among the two likeliest earlier on has since been dropped from some of the music it was offered for,
  - [x] sees a light trace of it on the key row, beneath the keys still held, over that music, named for the key as it was heard at first, such as "A minor at first".
  - [x] finds why the key was offered, where it was dropped, and which key that music is heard in now, when they point at the trace or choose it, and, for a key offered only after that music, that it was offered looking back on it.
- when two voices trade notes over a passage, as when the bass rises C–D–E while the melody falls E–D–C,
  - [ ] sees a bar on the voices row over that passage, named "Voice exchange".
  - [ ] sees, when they choose that bar, which two voices trade which notes, and the chord that the passage keeps sounding through the chords between.
- when they choose a chord that sounds without one of its notes,
  - [ ] sees, in the closer look, which note is missing, and, for a chord without its third, that the chord could be major or minor and that the key decides which it is heard as.
- when they choose a key,
  - [x] sees, in the closer look, how it relates to the home key, and whether it is closely related, its key signature differing from the home key's by at most one sharp or flat.
- when the note under the cursor changed a reading,
  - [x] sees that reading's bar outlined, in a color that tells whether it is new, likelier, less likely, or heard differently.

## Sections of the form

The **Form** row, above the phrases, shows the larger sections a piece is built from and what part each plays in the whole: the two halves of a binary form, the return of the opening in a ternary or rounded binary form, the minuet and trio, the theme and each variation, the refrain and episodes of a rondo, and the exposition, development, and recapitulation of a sonata form, with the themes, transitions, closing sections, and coda within them. The analysis reads the form from the score's repeat signs and endings as well as from the music itself, so a section that the score repeats counts as repeated even though each measure is heard only once.

A user,

- when the cursor is on any note,
  - [ ] sees a bar on the Form row for each section heard so far, named for its part in the form, such as "Exposition: second theme" or "Variation 3".
  - [ ] sees the larger section above the sections within it, as the exposition above its first theme, transition, second theme, and closing section.
  - [ ] sees a section named as soon as the music heard so far suggests it, and renamed where later music shows it differently, as when what sounded like a new theme turns out to be a transition.
  - [ ] sees a section that brings back earlier music, such as a recapitulation or the return of a rondo's refrain, named for the music it brings back, such as "Refrain, second time".
- when they choose a section,
  - [ ] sees, in the closer look, where it begins and ends, the phrases and cadences it holds, and the key it is in, named by how it relates to the home key.
  - [ ] sees what makes it that section, such as a second theme heard in the dominant key, each with the textbook and page behind it.
  - [ ] sees the earlier section whose music it brings back, if any, and how its music differs from that section's, as when a recapitulation keeps the second theme in the home key.
  - [ ] can move the cursor to the start of that section, or of the earlier section it brings back.
- when the score repeats a section,
  - [ ] sees the section marked as repeated on the Form row.

## What the music leads a listener to expect

Some notes and chords lead a listener to expect what comes next: the leading tone tends to rise to the tonic, the seventh of a chord tends to fall by step, a dominant chord tends to go on to its tonic, a phrase that has begun is waiting for its cadence, and music that has moved to a new key is expected to return home. The screen shows these expectations as the way of hearing the passage that the screen follows hears them, using only the music heard up to the cursor. What a single note leads the ear to expect is drawn in the **Next note** row; what a chord, a progression, a cadence, a phrase, or a key leads it to expect is drawn on the row of what is expected.

A user,

- when the cursor is on any note,
  - [x] sees a bar in the Next note row for each note that leads the ear to a next note, from that note, named for the motion expected, such as "B to C".
  - [x] sees one bar for each such note, for its strongest expectation, even where weaker readings of the note expect something else.
  - [x] sees two bars from one note where two equally strong readings expect different notes.
  - [x] sees a bar the music met end solid at the note that met it.
  - [x] sees a bar the music went against end struck through at the note that went another way.
  - [x] sees a bar still waiting run up to the cursor and on past it as a dashed outline.
  - [x] sees the Next note row keep its height as they move back and forth, growing only when a note needs more room than the notes they have already stopped on.
- when a chord, a progression, a cadence, a phrase, or a key still leads the ear to expect something,
  - [x] sees a short dashed bar just past the cursor on the row of what is expected, named for it, such as "C" on the chords row or "a return to C major" on the key row.
  - [x] sees at most two such bars on one row at once, for the two strongest expectations.
- when such an expectation has been answered,
  - [x] sees a small mark on the same row where the answer came, plain where the music met it and struck through where it went another way.
- when a note heard so far is still expected to move to a particular note, and the next note has not been heard,
  - [x] sees a faint, outlined note head just past the cursor, where that note would be written.
- when they choose a bar of the Next note row, a dashed bar, or a mark,
  - [x] sees, in the closer look, where the expectation was raised and answered, and whether it was met.
  - [x] sees each reading that expects it, with the rule or the part of the reading's definition behind it, how strongly the textbook words the rule, and the textbook and page.
  - [x] sees the same note's weaker expectations, each with what it expected and what became of it.
  - [x] sees any other expectations waiting on the same row that are not drawn for lack of room.
- when they choose a rival reading,
  - [x] sees the expectations of the likeliest way of hearing the passage that takes the rival.

## How far the music is from rest

The **Tension** row, just under the score, shows how far each note heard so far lies from rest, as the way of hearing the passage that the screen follows hears it at the cursor. Each column adds up three things, after Lerdahl and Krumhansl: how far the key is from the home key, the key the passage began in; how far the chord is from the tonic chord of its key; and how the notes sit in the chord, where a note outside the chord, the chord's seventh, or a top note or bass on the chord's third or fifth rather than its root each add a little. The columns in view share one scale, shrunk where needed to fit the tallest of them in the row, so that a passage in a distant key still shows which notes lie further from rest than others.

A user,

- when the cursor is on any note,
  - [x] sees a column for each note up to the cursor, made of three bands stacked from the bottom: the key, the chord, and how the notes sit in the chord.
  - [x] sees a short legend naming the three bands in plain words.
  - [x] sees no key or chord band at a note where no key has been heard yet.
- when they move the cursor forward,
  - [x] sees the columns grow with the cursor, and the columns of earlier notes change where the music now heard changes how they are heard, as when a cadence in a new key shows that the measures before it were already in that key.
- when they choose a column,
  - [x] sees, in the closer look, the note's place and how far it lies from rest, and for each band the things it counts, each with the reading it comes from and the source and page of the rule that counts it.
  - [x] sees each note the band counts said to be outside the chord, the chord's seventh, or a chord tone in a less settled place than the root.
  - [x] sees that a band with nothing in it is at rest, and that a band with nothing to measure from is not measured.
- when they choose a rival reading,
  - [x] sees the rival's columns, with the outline of the likeliest way of hearing's columns behind them.
  - [x] sees, in the closer look at a column, how far the note lies from rest in the likeliest way of hearing as well.

## What a note changes

A user,

- when the cursor is on a note that changed some readings,
  - [x] sees a list of the changes: for each, what kind of change it is, the reading and where it lies, and how likely it was before and after.
  - [x] sees how likely each reading is as a bar, with the part the note added drawn solid in green and the part it took away left as a hatched red outline.
  - [x] finds how likely the reading was before the note and how likely it is now said in words when they point at the bar or move to the change with the keyboard.
  - [x] sees the changes to the way of hearing the passage that the screen follows first: a new chord, cadence, key, or phrase before smaller changes.
  - [x] sees the changes to other readings after those, under their own heading, the likeliest readings first.
  - [x] sees a reading marked "Stronger" or "Weaker" only where the note made it likelier or less likely.
  - [x] sees a reading that the note only made fit its pattern better or worse, such as a passing tone confirmed by the note after it, marked "Fits better" or "Fits worse", with its likelihood unchanged.
  - [x] sees the reasons for each change, each with the principle it comes from and how much it counted.
  - [x] sees, in an analysis the app worked out, the note or chord behind each change, such as an F♯ that lies outside the scale of C major.
  - [x] sees, for each condition of a reading's pattern, whether the music meets it, does not meet it, or does not meet it yet, as when a chord still sounding has not yet gone on to the chord it leads to.
  - [x] sees which new readings are about music heard before this note, as when this note shows that a pattern began earlier.
  - [x] sees a change that only follows from another, such as a Roman numeral that becomes likelier because its key did, listed beneath the change it follows from.
- when the note answers something the way of hearing the passage that the screen follows expected,
  - [x] sees it under its own heading, marked "Resolved" where the music met it, as when the F fell to E, or "Went another way" where it did not.
  - [x] sees a weaker expectation of the same note that the same answer went against as a lesser line beneath the stronger one, such as "A weaker expectation, C to B, was not followed.", with its rule and page, rather than as an entry of its own.
  - [x] sees what happened in a sentence, and each reading that expected it, with the rule behind it and the textbook and page.
  - [x] sees no reading's likelihood change for it, since expectations do not yet bear on how likely a reading is.
- when the cursor is on a note that changed many less likely readings,
  - [x] sees the few likeliest of them, and the rest when they ask for them.
- when the cursor is on a note that changed nothing in the way of hearing the passage that the screen follows,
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
  - [x] sees the reading as a full sentence, where it lies, and how likely it is.
  - [x] sees the readings it rests on, the readings that rest on it, and the readings it competes with, each with how likely it is.
  - [x] sees those readings marked under the score, and the unrelated ones faded.
  - [x] sees the screen follow the likeliest way of hearing the passage that takes the reading: its Roman numerals and chords under the score, the colors of the notes, what it expects and its Tension row, and which changes are listed first.
  - [x] sees what the reading holds at rest, such as the tonic chord of a key, and how far from rest it stands at the latest note it covers.
  - [x] sees what the reading still expects, each of which can be chosen for a closer look.
  - [x] always sees the reading's own bar under the score.
  - [x] sees every change to the reading so far, each with its reasons, and a chart of how likely it has been over the passage up to the cursor.
- when they choose a note in the reading's history,
  - [x] moves the cursor to that note.
- when they move the cursor to a note before the reading came up,
  - [x] sees that nothing heard so far suggests it, and still sees it described.
  - [x] sees the screen follow the most likely way of hearing the passage until the reading comes up.
- when they choose a column of the Tension row or an expectation while a reading is chosen,
  - [x] sees that column or bar in the closer look, while the screen goes on following the chosen reading.
- when they choose the same reading again,
  - [x] sees every bar under the score plain again, and the screen follow the most likely way of hearing the passage.
