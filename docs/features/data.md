# Data

All user data lives on the device. A data bundle is a single file containing all of it.

A user,

- when they export their data,
  - [x] receives one file containing every piece (including the original score files), all sections, all progress, and their settings.
  - [x] does not find the assistant's password in the file.
- when they choose to import,
  - [ ] sees the file picker offer only bundle files.
- when they import a bundle on a device that already has data,
  - [x] sees pieces from the bundle added to the library, with pieces already present (same identity) updated rather than duplicated, and attempts merged without duplicates.
  - [ ] sees the progress dialog described in [the library](library.md) while the imported pieces are prepared.
- when they import a file that is not a valid bundle,
  - [x] sees an error, and their data is unchanged.
- when they choose to delete all data and confirm,
  - [x] starts from an empty library.
