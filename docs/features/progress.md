# Progress

Progress is what the app remembers about the user's attempts at each section of each piece, summed up as scores and medals.

## Scores and medals

A section's **Learn score** and **Perform score** are percentages, kept apart because Learn measures knowing the notes and Perform also measures keeping time at tempo. A **medal** marks a score threshold: **Bronze** at 70%, **Silver** at 85%, and **Gold** at 95%. **Perfect** is a medal of its own, for a run with no wrong or missed notes, and in Perform every note in time at full tempo or faster. Learn and Perform medals share a shape and differ by the icon in their middle.

A Perform score also vouches for the notes: a passage performed at 90% is learned to at least 90%. So a section's Learn score counts its Perform runs too, and wherever scores are listed, the Learn score appears only when it is higher than the Perform score.

A user,

- when they finish a Learn run,
  - [x] sees it scored as the share of notes played correctly.
- when they finish a Perform run,
  - [x] sees it scored as the share of notes played, times the share of those in time, times the tempo (counted up to 100%), so that a clean run at 60% tempo scores 60%.
- when they finish a run with no mistakes at all,
  - [x] earns the Perfect medal for that mode, which a score that only rounds to 100% does not.
- when they have run a section with both hands,
  - [x] sees its Perform score as the best of its Perform runs with both hands, and its Learn score as the best of all its runs with both hands, each with its medal.
- when they have run a section only with one hand,
  - [x] sees no score for it yet, and the hand's best score on its own line.
- when they have run the whole piece,
  - [x] sees the piece's own Learn and Perform scores, taken from runs over the whole piece only.
- when its Perform score is as high as its Learn score,
  - [x] sees the Perform score alone wherever scores are listed.
- when they have not run a section at all,
  - [x] sees an empty medal and a dash in place of its scores in the section menu.

## On the piece page

A user,

- when they look at the header,
  - [x] sees only the medals the piece has earned, with no placeholder for a missing score.
- when they open the section menu,
  - [x] sees each section's Learn and Perform medals and scores in columns beside its name.
- when a section's best score with one hand in either mode is higher than its score with both hands,
  - [x] sees a line under the section naming that hand, with its Learn and Perform scores in the same columns.
- when they open a section's details,
  - [x] sees its scores with each hand and both hands, and when each was last practiced.
  - [x] sees the score needed for the next medal in each mode, put as a target, such as "Score 95% for Gold".
  - [x] sees each attempt with date, mode, hands, tempo, accuracy, and duration, most recent first.
- when they view a section they have not practiced,
  - [x] sees it marked as not yet practiced.

## After a run

A user,

- when a Learn or Perform run over a saved section ends,
  - [x] sees a summary leading with the run's score and medal, whether it is a new best or a new medal, and the score needed for the next medal.
  - [x] can go again at once with the same mode and hands, or return to the score.
- when the run scored Gold or better and another section follows,
  - [x] is offered the next section as the main action, beside "Go again": the next section at the same level of the section outline, or, after the last one at its level, the next section one level up.
- when they choose the next section,
  - [x] sees it selected and the same mode start from its first measure with the same hands.
- when the run was over a range that is not a saved section,
  - [x] sees that it was not recorded, and is invited to save the range as a section.

## In the library and on Home

A user,

- when they look at a piece's scores in the [library](library.md) or on [Home](home.md),
  - [x] sees each score labeled with its mode, "Learn" or "Perform", above its medal icon and percentage.
  - [x] finds each medal's name when hovering over its icon or with a screen reader.
  - [x] sees an empty medal and a dash for a mode they have no score in yet.
  - [x] sees the scores side by side in the library, and stacked on Home.
  - [x] sees each piece's total practice time.
