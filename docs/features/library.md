# Library

The library is the list of pieces the user has added, together with the built-in pieces that come with the app. It is the first screen of the app.

A user,

- when they open the app with pieces in the library,
  - [x] sees a list of all their pieces, each with title, composer, and a summary of progress.
  - [x] sees each piece's genre and period with it.
  - [x] sees the pieces ordered by most recently opened.
- when they type in the search field,
  - [x] sees only pieces whose title or composer contains the search text.
- when they choose a genre or a period,
  - [x] sees only the pieces with that genre or period.
- when they tap a piece,
  - [x] opens that piece in the score view.
- when they choose to edit a piece's details,
  - [x] can change its title and composer, and the changes persist.
  - [x] can also change its arranger, genre, and period.
- when they choose to delete a piece and confirm,
  - [x] no longer sees it in the library, and its sections and progress are removed with it.
- when they open the app with an empty library,
  - [x] sees an explanation of how to add their first piece.
- when they choose to add pieces,
  - [ ] sees the file picker offer only MusicXML files.
- when they pick one or more MusicXML files (`.musicxml`, `.xml`, or compressed `.mxl`),
  - [x] sees each one appear in the library with the title and composer taken from the file.
  - [ ] sees a note of how many pieces were added, which goes away when they leave the library.
  - [x] sees the file name used as the title when the file does not name the piece.
- when they pick a file that is not valid MusicXML,
  - [x] sees an error naming the file, and the library is unchanged.
- when they close and reopen the app,
  - [x] still sees every piece they added.
- when they look for the built-in pieces,
  - [x] finds them listed after their own pieces, set apart as built in, and can search them like their own.
  - [ ] sees each built-in piece's genre and period, and can filter them by genre and period like their own.
- when they open a built-in piece,
  - [x] can listen to it, practise it, divide it into sections, and see its progress, like any piece of their own.
  - [x] sees where the edition comes from and under what license.
- when they look at a built-in piece's options,
  - [x] finds no way to rename it, delete it, or replace its file.
