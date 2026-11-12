# Library

The library is the first screen of the app. It lists the pieces the user has added, followed by the built-in collections that come with the app (described in [collections](collections.md)). Search, filters, and ordering are described in [finding pieces](library-search.md).

A user,

- when they open the app with pieces in the library,
  - [x] sees a list of all their pieces, each with title, composer, and a summary of progress (see [progress](progress.md)).
  - [x] sees each piece's genre and period with it.
  - [x] sees the pieces ordered by most recently opened.
  - [x] sees the built-in pieces they have opened in the same list, marked as built in, with the name of their collection.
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
  - [x] sees a dialog showing the progress of preparing the pieces, which names the piece being prepared and how many are left, and which stays until every piece is ready.
  - [x] sees each one appear in the library with the title and composer taken from the file.
  - [x] sees a note of how many pieces were added, which goes away when they leave the library.
  - [x] sees the file name used as the title when the file does not name the piece.
- when they pick a file that is not valid MusicXML,
  - [x] sees an error naming the file, and the library is unchanged.
- when they close and reopen the app,
  - [x] still sees every piece they added.
- when they open the app for the first time after an update that changes how pieces are prepared,
  - [x] sees the same progress dialog while their pieces are prepared again, before they use the app.
- when they open a built-in piece,
  - [x] can listen to it, learn it, perform it, divide it into sections, and see its progress, like any piece of their own.
  - [x] finds where the edition comes from and under what license in the popover about the piece, opened from its key, grade, or info mark.
- when they look at a built-in piece's options,
  - [x] finds no way to rename it, delete it, or replace its file.
