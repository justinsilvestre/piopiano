# Score view

The score view shows one piece's notation and is where the user listens to it, learns it, and performs it. A header names the piece, a section bar shows the selected section, the score fills the middle, and the controls sit in a dock at the bottom.

## The header

A user,

- when they open a piece,
  - [x] sees its title and composer above the score.
  - [x] sees its composer and the name of its collection below the title, smaller and quieter, with the collection linking to it.
  - [x] sees the key and grade on the line below that.
  - [x] sees the piece's Learn and Perform scores and whether a MIDI keyboard is connected.
- when they choose to go back,
  - [x] returns to [Home](home.md), or, for a scale or arpeggio, to the scales page.

## Modes and the dock

There is always a current **mode**: _Listen_, in which the app plays the section; _Learn_, in which it waits for the right notes; or _Perform_, in which it keeps a steady tempo and scores the run. The current mode and the buttons that start and stop it form one control.

A user,

- when nothing is running,
  - [x] sees a play button, which starts the current mode from the cursor, beside a button naming the current mode.
- when they choose the mode button,
  - [x] can pick Listen, Learn, or Perform from a menu, each with a few words on what it does.
- when they are listening,
  - [x] sees pause, which becomes play again while paused, and stop.
- when they are learning or performing,
  - [x] sees stop alone.
- when they switch modes during a run,
  - [x] sees the run stop first, without recording it.
- when they open another piece or come back later in the session,
  - [x] finds the mode they last used still chosen.
- when they press Space,
  - [x] starts the current mode, or pauses or resumes listening.
  - [x] takes the highlighted action of a run's summary, when one is shown, since that action has the keyboard focus when the summary opens.
  - [x] still starts or pauses after they clicked a control in the dock, such as the tempo, since a click leaves the focus where it was.
- when they press Escape during a run,
  - [x] stops it.
- when they press Escape on a run's summary,
  - [x] closes it.
- when they choose hands,
  - [x] picks Left, Both, or Right from one three-part button, which is hidden for a piece written for one hand only.
- when they change the tempo,
  - [x] sets a percentage of the score's written tempo, from 20% to 150%.
  - [x] finds the metronome as an icon joined to the tempo control, visible during a run too.
- when they open the More menu,
  - [x] finds the on-screen keyboard, zoom, and a way to the sound settings: whether to hear the notes they play, and the playback sound.
  - [x] finds a switch for [note colors](note-colors.md), with the chosen palette's colors, and a way to the note color settings.

## The score

A user,

- when they open a piece,
  - [x] sees the full score rendered as notation.
  - [x] sees measure numbers at the start of each system.
  - [x] sees a cursor marking the current step.
- when the score is longer than the screen,
  - [x] can scroll through it.
  - [x] sees the view scroll automatically to keep the cursor visible in every mode.
  - [x] can see the line of music after the cursor's, whenever the screen has room for both.
- when they change the zoom level,
  - [x] sees the notation rendered larger or smaller, reflowed to the width of the screen.
- when they tap a measure inside the selected section,
  - [x] moves the cursor to the first step of that measure.
  - [x] finds that whichever mode they start next begins there.
- when they turn on Loop, beside the section bar,
  - [x] hears listening repeat the section until they stop it.
- when they rotate or resize the device,
  - [x] sees the score reflow to the new width.
- when they go back to Home with its list showing recently opened pieces,
  - [x] finds the piece listed first.
- when they open a piece whose file the app cannot render,
  - [x] sees an error explaining that the piece could not be displayed, and can return to Home.
