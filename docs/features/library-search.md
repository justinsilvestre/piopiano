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
- when they choose a level,
  - [ ] sees only the pieces at that level, from Level 1 to Level 8, or those beyond Level 8.
  - [ ] sees a note of how many of their own pieces are not shown because the app has not yet worked out their level.
- when they look at any piece in a list,
  - [ ] sees its level, worked out from the notation it uses, in the same terms as the sight-reading levels.
- when they choose a sorting method,
  - [ ] sees the pieces ordered by most recently opened, by title, or by composer.
  - [ ] in a collection, can also return to the sorting method of the set, which is how a collection is first shown.
- when they combine a search, filters, and a sorting method,
  - [ ] sees the pieces that match all of them, in the chosen sorting method.
  - [ ] can clear them all at once.
- when nothing matches,
  - [x] sees a note saying so.
