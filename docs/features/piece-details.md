# Piece details

A piece's details are its title, composer, arranger, genre, and, for classical works, period. The app takes what it can from the score file, and the assistant, when it is set up, can fill in the rest.

## From the file

A user,

- when they add a file that names the piece and its composer only in the text printed on the page,
  - [x] sees the title and composer taken from that text.
- when they add a file that credits an arranger,
  - [x] sees the arranger taken from the file.
- when they set a piece's genre,
  - [x] chooses one of Classical, Jazz, Pop, Film and game, Folk, or Exercise, or none.
- when they set the period of a classical piece,
  - [x] chooses one of Baroque (until about 1750), Classical (until about 1820), Romantic (until about 1900), or Modern, or none.

## Filled in by the assistant

A user,

- when the assistant is set up,
  - [x] can choose to have the details of new pieces filled in automatically.
- when that is on and they add pieces,
  - [x] sees each piece appear at once with the details from the file, and then sees the details the assistant found filled in.
  - [x] sees the full composer's name in place of a short one, for example "Frédéric Chopin" for "Chopin".
  - [x] sees a genre and, for classical works, a period filled in.
  - [x] sees which details the assistant filled in, and where each came from (the file, the file name, or the assistant's knowledge of the work), until they open the piece's details and confirm or change them.
- when the assistant has no basis for a detail, as for a piece of their own or one by someone little known,
  - [x] finds that detail left empty rather than guessed.
- when they have typed a detail themselves,
  - [x] never finds it replaced by the assistant.
- when they ask the assistant to fill in the details of a piece already in their library,
  - [x] sees the proposed details beside the current ones, and can keep each one or all of them.
- when the assistant cannot be reached or its reply cannot be used,
  - [x] keeps the details from the file, and sees a short note saying so with a way to try again.

## Grade

A piece's grade is worked out from the notation, not entered. It follows the ABRSM repertoire grades, Initial and then 1 to 8, which ask more than the sight-reading levels of the same name.

A user,

- when they open a piece whose grade is known,
  - [x] sees its grade, the grade of most of its measures.
- when they open a piece easier than Grade 1,
  - [x] sees it graded Initial.
- when the piece has passages much harder than the rest,
  - [x] sees which measures they are, the grade they reach, and what makes them harder, whether patterns or measurements such as fast notes or wide leaps, as in "Measures 17–24 reach Grade 5: sixteenth notes, wide leaps".
- when they want to know how far to trust the grade,
  - [x] finds it explained together with the key, in the popover opened from either (see [keys](keys.md)).
  - [x] sees what it takes into account (the patterns, keys, time signatures, chords, and leaps in the notation, and how many notes it has at the written tempo) and what it does not (fingering, stretch, voicing, pedalling, and how fast the piece is really played).
