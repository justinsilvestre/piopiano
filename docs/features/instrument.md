# Instrument

The instrument is the MIDI keyboard the user plays on and, optionally, plays the piece through.

A user,

- when they open the app in a browser with MIDI support and a MIDI keyboard connected,
  - [x] sees the keyboard listed as connected, without having to do anything beyond granting MIDI permission.
- when they open the desktop app with a MIDI keyboard connected,
  - [ ] sees the keyboard listed as connected, without being asked for any permission.
- when they open the desktop app with no MIDI keyboard connected,
  - [ ] sees that no instrument is connected, in words that do not mention a browser.
- when they have more than one MIDI input,
  - [x] can choose which one the app listens to.
- when they tap the instrument status at the top of any screen,
  - [x] sees a list of the connected inputs.
  - [x] can switch to another input from that list.
- when the list of inputs is open and they tap anywhere else,
  - [x] sees the list close.
- when several inputs they have chosen before are connected,
  - [x] sees the app listen to the one they chose most recently.
- when they plug in an input they chose more recently than the current one,
  - [x] sees the app switch to it.
- when they plug in an input they have never chosen,
  - [x] sees the instrument status mark it as new.
  - [x] can switch to it from the instrument status.
- when they play a key,
  - [x] sees the note registered immediately in whatever mode they are in.
- when they keep playing the instrument without touching the screen,
  - [ ] sees the screen stay on.
- when they have not played for a couple of minutes,
  - [ ] sees the screen go to sleep as usual.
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
