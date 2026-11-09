# Finding pieces

The library and each collection offer the same tools for finding pieces: a search field, filters, and a choice of sorting method. In the library they cover the user's own pieces and every built-in piece; in a collection, only the pieces of that collection.

A user,

- when they type in the search field,
  - [x] sees only pieces whose title or composer contains the search text.
- when they choose a genre or a period,
  - [x] sees only the pieces with that genre or period.
- when they choose a composer,
  - [ ] sees only that composer's pieces.
  - [ ] finds the composers listed by family name, each with the number of their pieces.
- when they choose a grade,
  - [ ] sees only the pieces of that grade, from Grade 1 to Grade 8, or those beyond Grade 8.
  - [ ] can leave out pieces that have passages much harder than the rest.
  - [ ] sees a note of how many of their own pieces are not shown because the app has not yet worked out their grade.
- when they look at any piece in a list,
  - [ ] sees its grade, the grade of most of its measures.
  - [ ] sees when it has passages much harder than the rest, and the highest grade they reach, as in "Grade 3 · up to Grade 5".
- when they choose a sorting method,
  - [ ] sees the pieces ordered by most recently opened, by title, by composer, or by grade, easiest first.
  - [ ] in a collection, can also return to the sorting method of the set, which is how a collection is first shown.
- when they combine a search, filters, and a sorting method,
  - [ ] sees the pieces that match all of them, in the chosen sorting method.
  - [ ] can clear them all at once.
- when nothing matches,
  - [x] sees a note saying so.
