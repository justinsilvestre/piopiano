# Library

The library is where the user finds and manages pieces: the pieces they have added, and the built-in collections that come with the app (described in [collections](collections.md)). It is opened from the header, beside [Home](home.md), or from a tab at the bottom of the screen on phones, and returns to the chips, search, and sorting method it was last shown with. Choosing pieces with chips, searching, and sorting are described in [finding pieces](library-search.md).

## The list

A user,

- when they open the library,
  - [x] sees a list that they can switch between showing collections and showing pieces.
  - [x] sees an "Add pieces" button above the list, beside the sort menu, whatever chips, search, or view they have chosen.
  - [x] sees a first page of the list, and when there is more, a "Show more" button beside how much is shown, as in "Showing 50 of 921 pieces": 10 collections or 50 pieces at a time.
- when they view it as pieces,
  - [x] sees their own pieces first, then the built-in pieces in the order of their collections.
- when they view it as collections,
  - [x] sees their own pieces first, in a group titled "Your pieces", showing three of them, followed by the built-in collections.
  - [x] can show all their pieces from that group, as in "Show all 23", which selects the Added by you chip and shows the list as pieces.
- when they look at any piece in the list,
  - [x] sees its title, composer, and arranger.
  - [x] sees its collection, or "Added by you" for one of their own.
  - [x] sees its genre and period, with the period left out when it has the genre's name, as for a Classical piece of the Classical period.
  - [x] sees its grade, or "Working out grade" while the app is still working it out.
  - [x] sees its Learn and Perform scores side by side, or "Not practiced" (see [progress](progress.md)).
  - [x] sees its total practice time, as in "50 min" or "1 h 40", and when it was last practiced, or when it was opened if it has never been practiced.
- when they view the list on a phone,
  - [x] sees each piece's title and composer on its first line, its grade and scores on the second, and its practice time, date, collection, genre, and period on the third.
  - [x] sees the "Add pieces" button beside the switch between collections and pieces, below the sort menu.
- when they tap a piece,
  - [x] opens it in the score view.

## Their own pieces

A user,

- when they open the menu of one of their own pieces, wherever it appears,
  - [x] can choose to edit its details or delete it.
- when they choose to edit its details,
  - [x] sees a dialog where they can change its title, composer, arranger, genre, and period, and the changes persist.
- when the [assistant](piece-details.md) is filling in a piece's details,
  - [x] sees that on the piece's row.
- when the assistant could not fill them in,
  - [x] sees that on the row, with "Try again" when the assistant is ready.
- when the assistant has filled them in and they have not yet reviewed them,
  - [x] sees "Review" on the row, which opens the same dialog with the assistant's proposals.
- when they choose to delete it,
  - [x] sees the piece's row ask them to confirm, naming the piece and saying that its sections and progress will be deleted too.
- when they confirm,
  - [x] no longer sees the piece anywhere, and its sections and progress are removed with it.
- when they choose to keep it,
  - [x] sees the row as it was.
- when they choose to add pieces,
  - [ ] sees the file picker offer only MusicXML files.
- when they pick one or more MusicXML files (`.musicxml`, `.xml`, or compressed `.mxl`),
  - [x] sees a dialog showing the progress of preparing the pieces, which names the piece being prepared and how many are left, and which stays until every piece is ready.
  - [x] sees the library list their own pieces, most recently opened first, so the new ones are at the top.
  - [x] sees each one with the title and composer taken from the file.
  - [x] sees a note of how many pieces were added, which goes away when they leave the library.
  - [x] sees the file name used as the title when the file does not name the piece.
- when they pick a file that is not valid MusicXML,
  - [x] sees an error naming the file, and the library is unchanged.
- when they close and reopen the app,
  - [x] still sees every piece they added.
- when they open the app for the first time after an update that changes how pieces are prepared,
  - [x] sees the same progress dialog while their pieces are prepared again, before they use the app.

## Built-in pieces

A user,

- when they open a built-in piece,
  - [x] can listen to it, learn it, perform it, divide it into sections, and see its progress, like any piece of their own.
  - [x] finds where the edition comes from and under what license in the popover about the piece, opened from its key, grade, or info mark.
- when they look at a built-in piece's options,
  - [x] finds no way to rename it, delete it, or replace its file.
