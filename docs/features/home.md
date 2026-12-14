# Home

Home is the first screen of the app, for getting back to work. It shows the user's pieces, their sight-reading and scales training, a calendar of the days they practiced, and pieces suggested for their grade. The header switches between Home and the [library](library.md), and on phones the two are tabs at the bottom of the screen. The header also holds the search field, the keyboard status, and the settings. It appears on Home, in the library, and on a collection's page.

## The pieces list

A user,

- when they open Home,
  - [x] sees one list of their pieces, under a heading that is a menu: Recently practiced, Recently opened, or Best scores.
  - [x] sees an "Add pieces" button beside that heading.
  - [x] sees the first six pieces, and when there are more, a "Show more" button beside how many are shown, as in "Showing 6 of 10 pieces".
- when they choose Recently practiced,
  - [x] sees the pieces they have practiced, most recent first, each saying when: "Today", "Yesterday", "3 days ago", or a date.
- when they choose Recently opened,
  - [x] sees every piece they have opened, most recent first, each saying when it was opened, as in "Opened yesterday".
  - [x] sees "Not practiced" in place of scores for pieces they have opened but not practiced.
- when they choose Best scores,
  - [x] sees the pieces they have a score for, ordered by their higher score in either mode, with Perform first when the two are equal, each saying when that score was reached.
- when they come back to Home later,
  - [x] finds the list as they last chose it.
- when they have not practiced anything yet,
  - [x] sees their recently opened pieces, under the heading "Recently opened".
- when they look at a piece in the list,
  - [x] sees its title, composer, grade, its Learn and Perform scores side by side, and its total practice time, as in "50 min" or "1 h 40", under its date.
  - [x] sees "Grade 3 (parts at 4)" for a piece with passages much harder than the rest.
  - [x] sees each of their own pieces with a menu to edit its details or delete it, as in the [library](library.md).
- when they look at the list on a phone,
  - [x] sees each piece's scores one above the other, and its date and practice time on a line under its composer and grade.
- when they tap a piece,
  - [x] opens it in the score view.
- when they type in the search field,
  - [x] moves to the library, which lists the pieces that match.

## Training

A user,

- when they open Home,
  - [x] sees a training card after the pieces list, beside it on wide screens and below it on phones.
- when they have started sight-reading training,
  - [x] sees their sight-reading level, how many of today's exercises are done, shown as dots and as "2 of 5 today", and a button to continue.
- when they have not started sight-reading training,
  - [x] sees a button to start it, leading to the [sight-reading home](sight-reading-home.md).
- when they have chosen a scales level,
  - [x] sees up to three scales and arpeggios to choose from, as described in [scales and arpeggios](scales-and-arpeggios.md).
  - [x] can open the list of all scales and arpeggios of their level.
- when they have not chosen a scales level,
  - [x] sees a button to choose one.

## Practice calendar

A user,

- when they have practiced on at least one day,
  - [x] sees a calendar with a square for each day, the weeks as columns with Monday at the top, and the most recent week on the right.
  - [x] sees the last 20 weeks on wide screens, and as many whole weeks as fit on phones.
  - [x] sees each square split diagonally, with its upper half filled on days they met their sight-reading goal and its lower half on days they played pieces or scales, and a key to the colors below the calendar.
  - [x] sees today outlined.
  - [x] sees a day's date when they hover over or tap its square.
- when they look above the calendar,
  - [x] sees their current streak, as in "4-day streak", or "No streak yet", and their best streak, as in "Best: 9 days".
- when they look below the calendar,
  - [x] sees the span shown, "Last 20 weeks", or "Recent weeks" when fewer fit, and "Practice today to make it 5" or, once today counts, "Practiced today".
- when they meet the day's sight-reading goal, or play a piece or a scale or arpeggio,
  - [x] sees the day count toward their streak.

## Suggestions

A user,

- when they open Home,
  - [x] sees five pieces suggested for them, under "Suggested for you", that they have not practiced, at their grade and the grade below, from the built-in pieces and their own, with the same details as in the library.
  - [x] sees pieces they have opened but not practiced first, marked with when they were opened.
  - [x] sees the same suggestions all day.
- when they have performed pieces to Silver or better in the last 60 days,
  - [x] sees suggestions for the highest grade among those pieces.
- when they have no such pieces but have chosen a scales level,
  - [x] sees suggestions for the grade of their scales level.
- when the app has neither to go on,
  - [x] sees suggestions for the Initial grade, with the note "Showing beginner pieces for now. Choose your grade if you're further along."
- when they open the grade menu under the heading, in "Pieces you haven't practiced yet, around Grade 3",
  - [x] sees "Match my playing", with the grade the app worked out, and the grades from Initial to Beyond 8.
  - [x] can choose a grade, which stays until they choose "Match my playing" again.
- when they look at the end of the suggestions,
  - [x] can open the library with that grade selected, as in "More at Grade 3 in the library".
  - [x] can add pieces of their own, under "Have a score of your own?".

## First visit

A user,

- when they open the app for the first time, with nothing added, opened, or practiced,
  - [x] sees a welcome with two ways in: starting with a built-in piece from one of the collections for first pieces, or adding their own MusicXML files.
  - [x] can browse the library instead.
  - [x] sees the training card below.
