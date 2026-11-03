# Instrument

The instrument is the MIDI keyboard the user plays on and, optionally, plays the piece through.

A user,

- when they open the app in a browser with MIDI support and a MIDI keyboard connected,
  - [x] sees the keyboard listed as connected, without having to do anything beyond granting MIDI permission.
- when they have more than one MIDI input,
  - [x] can choose which one the app listens to.
- when they tap the instrument status on any screen,
  - [x] sees the connected inputs and can switch to another one without opening settings.
  - [x] can close the list again by tapping anywhere else.
- when they have chosen inputs before,
  - [x] sees the app listen to the most recently chosen one among those connected.
  - [x] sees the app switch to a previously chosen input as soon as it is connected, if they chose it more recently than the current one.
- when an input they have never chosen is connected,
  - [x] sees the instrument status mark it as new, on whatever screen they are on, and can switch to it from there.
- when they play a key,
  - [x] sees the note registered immediately in whatever mode they are in.
- when they keep playing the instrument without touching the screen,
  - [ ] sees the screen stay on, as it would while they touch it, until a couple of minutes after their last note.
- when they choose the keyboard as the sound output,
  - [x] hears playback through the keyboard's own sounds rather than the app's.
- when they unplug the keyboard,
  - [x] sees it disappear from the list, and the app keeps working without it.
- when they plug it back in,
  - [x] sees it reappear and become active again without reloading.
- when they open the app without MIDI access (no device, permission denied, or an unsupported browser),
  - [x] sees a plain explanation of why no instrument is connected and what to do about it.
  - [x] can still listen to pieces, manage the library, and view progress.
- when they open the on-screen keyboard,
  - [x] can play notes by tapping keys, and these count as input in every mode.
