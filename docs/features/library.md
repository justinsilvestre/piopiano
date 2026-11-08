# Library

The library is the list of pieces the user has added. It is the first screen of the app.

A user,

- when they open the app with pieces in the library,
  - [x] sees a list of all their pieces, each with title, composer, and a summary of progress.
  - [ ] sees each piece's genre and period with it.
  - [x] sees the pieces ordered by most recently opened.
- when they type in the search field,
  - [x] sees only pieces whose title or composer contains the search text.
- when they choose a genre or a period,
  - [ ] sees only the pieces with that genre or period.
- when they tap a piece,
  - [x] opens that piece in the score view.
- when they choose to edit a piece's details,
  - [x] can change its title and composer, and the changes persist.
  - [ ] can also change its arranger, genre, and period.
- when they choose to delete a piece and confirm,
  - [x] no longer sees it in the library, and its sections and progress are removed with it.
- when they open the app with an empty library,
  - [x] sees an explanation of how to add their first piece.
- when they choose to add pieces,
  - [ ] sees the file picker offer only MusicXML files.
- when they pick one or more MusicXML files (`.musicxml`, `.xml`, or compressed `.mxl`),
  - [x] sees each one appear in the library with the title and composer taken from the file.
  - [x] sees the file name used as the title when the file does not name the piece.
- when they pick a file that is not valid MusicXML,
  - [x] sees an error naming the file, and the library is unchanged.
- when they close and reopen the app,
  - [x] still sees every piece they added.
