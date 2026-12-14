# Finding pieces

The library offers chips for choosing pieces, a search field, and a choice of sorting method. Chips come in rows, one row per facet: **Pieces** (All, Added by you, Built in), **Grade** (Initial, Grade 1 to Grade 8, and Beyond 8), **Period**, **Genre**, and **Composer**. Each chip shows how many pieces it would leave. A collection's page offers the same chips, without the Pieces row, and the same sorting methods, over the pieces of that collection.

## Chips

A user,

- when they open the library,
  - [x] sees every facet's chips, each with its count of pieces, built-in and their own together.
  - [x] sees the seven composers with the most pieces as chips, and a chip for all of them from A to Z.
- when they tap a chip,
  - [x] sees it selected, and the list narrows to the pieces it matches.
  - [x] sees the counts on the other chips change to match what is selected.
  - [x] sees chips that would leave no pieces dimmed, so they cannot be chosen.
- when they tap a selected chip,
  - [x] clears it.
- when they tap another chip in a row that already has one selected,
  - [x] sees the new chip replace the first.
- when they open the list of all composers,
  - [x] finds every composer listed by family name from A to Z, with the number of their pieces, and a field for searching it.
- when they have chosen a grade,
  - [x] can leave out pieces that have passages much harder than the rest.
  - [x] sees a note of how many of their own pieces are not shown because the app has not yet worked out their grade.
- when anything is selected,
  - [x] sees a summary of what matches, as in "38 pieces in 9 collections", and a "Clear all" button, which also clears the search.
- when they use the browser's back and forward buttons,
  - [x] sees the chips, search, and sorting method they had at each step.

## Chips on phones

A user,

- when they open the library on a phone,
  - [x] sees one row of facet buttons that scrolls sideways, fading at its right edge.
  - [x] sees a facet with a choice filled in, naming the choice, as in "Grade 4", with a button to clear it.
- when they tap a facet button,
  - [x] sees a sheet rise from the bottom of the screen with that facet's chips and counts.
  - [x] sees each choice apply to the list behind the sheet at once.
  - [x] can close the sheet with its button, which says how many pieces match, as in "Show 38 pieces", or by swiping it down or tapping outside it.
- when they open the Composer sheet,
  - [x] sees the most common composers as chips, and a field for searching all of them from A to Z.
- when they have chosen anything,
  - [x] sees "Clear all" at the end of the row of facet buttons.

## Search and sorting

A user,

- when they type in the search field,
  - [x] sees only pieces whose title or composer contains the search text, among those the chips select.
- when they type in the search field on Home or on a collection's page,
  - [x] moves to the library, which searches every piece.
- when they choose a sorting method,
  - [x] can order the list by the order of the set, named "Collection order", by most recently practiced, by most recently opened, by best score, by grade (easiest first), by title, or by composer.
- when they look at any piece's grade,
  - [x] sees the grade of most of its measures.
  - [x] sees "(parts at 5)" on a line below its grade when it has passages much harder than the rest, reaching Grade 5.
- when nothing matches their search,
  - [x] sees a note saying so.
  - [x] sees the same search with one condition left out at a time, each with its number of pieces, and can choose one.
  - [x] sees "Have a score of this piece?" with an "Add pieces" button.
