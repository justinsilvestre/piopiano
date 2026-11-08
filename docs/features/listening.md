# Listening

Listening is playing a piece or section back with the cursor following along.

A user,

- when they press listen,
  - [x] hears the piece from the cursor position, with the cursor advancing step by step.
- when they press pause,
  - [x] hears the sound stop and sees the cursor stay where it is, so that listening resumes from there.
- when they press stop,
  - [x] hears the sound stop and sees the cursor return to the start of the current section.
- when they change the tempo,
  - [x] hears playback at that percentage of the score's written tempo, taking effect immediately.
- when the score changes tempo partway through,
  - [x] hears the new tempo from that point, scaled by the same percentage.
- when they choose right hand, left hand, or both hands,
  - [x] hears only the chosen hand or hands.
- when they turn on looping,
  - [x] hears the current section repeat until they stop it.
- when they choose a sound output,
  - [x] hears playback through the built-in sound or through the connected MIDI instrument.
- when playback reaches the end of the section without looping,
  - [x] sees the cursor return to the start of the section as playback stops.
- when they turn on the metronome,
  - [ ] hears a click on each beat during playback.
  - [ ] hears the first beat of each measure accented.
  - [ ] hears the clicks follow the tempo setting.
  - [ ] hears the clicks follow any tempo or time signature changes in the score.
