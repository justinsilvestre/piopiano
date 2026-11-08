# Assistant

The assistant is a language model server of the user's own, such as Ollama, that the app can call to fill in the details of pieces, such as composer and genre. It is off until the user sets it up in settings.

A user,

- when they open settings,
  - [x] sees the assistant turned off, with a short explanation of what it does and what it sends: the text a score file declares about itself, never the notes.
- when they turn the assistant on,
  - [x] can enter the server's address, and a username and password if the server asks for them.
- when they have entered an address,
  - [x] can check the connection, and sees whether the app reached the server.
  - [x] can choose a model from the ones the server offers.
- when the app cannot reach the server or the server refuses the password,
  - [x] sees a message saying which of the two happened.
- when they turn the assistant off,
  - [x] no longer sees the options that use it, such as filling in a piece's details.
  - [x] finds the address and model still filled in if they turn it on again.
- when the assistant is off,
  - [x] uses every other feature of the app as before.
