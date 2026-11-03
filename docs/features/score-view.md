# Score view

The score view shows one piece's notation and is the home of listening, practicing, and sections.

A user,

- when they open a piece,
  - [x] sees the full score rendered as notation, with the title and composer above it.
  - [x] sees measure numbers at the start of each system.
  - [x] sees a cursor marking the current step.
- when the score is longer than the screen,
  - [x] can scroll through it.
  - [x] sees the view scroll automatically to keep the cursor visible during listening and practicing.
  - [x] can always see the line of music after the cursor's, as long as the screen has room for both: the view scrolls only when the following line is not fully in view, bringing the cursor's line to the top.
- when they change the zoom level,
  - [x] sees the notation rendered larger or smaller, reflowed to the width of the screen.
- when they tap a measure,
  - [x] moves the cursor to the first step of that measure.
- when they rotate or resize the device,
  - [x] sees the score reflow to the new width.
- when they go back to the library,
  - [x] finds the piece listed first, as the most recently opened.
- when they open a piece whose file the app cannot render,
  - [ ] sees an error explaining that the piece could not be displayed, and can return to the library.
