# piopiano

piopiano is an app for learning piano pieces from sheet music. You bring your own scores as MusicXML files and plug in a MIDI keyboard; the app shows the notation, plays it back, and listens as you play, waiting for the right notes and keeping track of how well you know each part of each piece.

## Purpose and value

Sheet music on paper (or as a PDF) tells you what to play but cannot tell you whether you played it. Many learners have a digital piano with a MIDI port and a growing folder of MusicXML files from notation software, scanning tools, or purchases, but no convenient way to work through those files with feedback.

piopiano fills that gap:

- **Your own library.** Any MusicXML file can be added to the library, named, organized, and opened again later. The library is not a catalog of licensed content; it is the music you already have, alongside about a thousand built-in public-domain pieces that come with the app, grouped into collections.
- **Hear it, then play it.** Each piece can be listened to with a moving cursor, at any tempo, with either hand or both. Then the same score becomes an interactive exercise that waits for you to play each note before moving on.
- **Break pieces down your way.** You decide how a piece is divided into sections for practice, from a single bar to a whole movement, and name those sections as you like.
- **See your progress.** Every practice/performance session is recorded and scored. Each piece and each section earns a score and a medal for knowing the notes and another for performing them at tempo, so you know what to work on next, and a calendar shows the days you practiced and how many in a row.
- **Learn to read.** A short daily set of sight-reading exercises, each cut from a real piece, your own pieces first, graded in nine levels that follow the ABRSM sight-reading grades, from Initial to Grade 8.
- **See the notes in color.** If you like, each note of the scale can have a color of its own, counted from the piece's key or from C, from a built-in palette or one of your own.
- **Practice your scales.** Work through the scales and arpeggios that ABRSM requires at each grade, from Initial to Grade 8. Learn each one with its score, then play it from memory, choosing each day from a few the app offers.
- **Keep your data.** Everything lives on your device and can be exported as a single file and imported on another device. There is no account and no server of ours.
- **Optional help from your own assistant.** If you run a language model server of your own, the app can use it to fill in a piece's details, such as its composer and genre. Nothing is sent anywhere unless you set this up, and the app works fully without it.

## Who it is for

Pianists at any level who have a MIDI-capable keyboard and want structured, self-directed practice of pieces of their own choosing: adult learners working on repertoire, students supplementing lessons, and teachers preparing material for students.

## How it works

The app opens on **Home**, which brings the user back to their work: the pieces they practiced or opened recently, their sight-reading and scales training, a calendar of the days they practiced, and new pieces suggested for their grade. The calendar shows their **streak**, the number of days in a row on which they met their sight-reading goal or played a piece or a scale.

The **library** is where the user finds and manages pieces. It holds the **pieces** the user has added, stored on the device. A piece is created from one MusicXML file, and the app stores that file together with the piece's **details**: a title, optionally a composer and an arranger, and a **genre** such as Classical, Jazz, or Film and game, with a **period** such as Baroque or Romantic for classical works.

The **built-in pieces** come with the app and cannot be edited or deleted, but can otherwise be used like the user's own. They are grouped into **collections**: published sets such as Schumann's _Album for the Young_, or single pieces gathered by composer or kind, such as folk songs. The collections are ordered from first pieces for beginners to advanced repertoire. To find a piece among so many, the user can search the library and narrow it down with chips for grade, period, genre, and composer, or to their own pieces or the built-in ones. A piece's **grade**, from Initial to Grade 8 like the ABRSM repertoire grades, is worked out from its notation: it is the grade of most of the piece, and the app points out any passage much harder than the rest. (Grades are not the same as the sight-reading levels described below, since reading a passage at sight is much harder than learning it.)

Opening a piece shows its **score**, the notation rendered on screen, with a cursor marking the current **step**. A step is the smallest unit of progress through a piece: a moment at which one or more notes begin, whether a single note, a chord, or notes in both hands at once. The whole piece, from first step to last, is what the app plays and what the user practices. The right **hand** plays the upper staff and the left hand the lower one. You can practice each hand separately or both together.

From the score the user works in one of three **modes**, each starting from the cursor. In _Listen_ mode the app plays the piece and moves the cursor at a chosen tempo. In _Learn_ mode the app waits at each step until the user plays the right notes, then moves on; tempo does not matter, correctness does. In _Perform_ mode the app keeps a steady tempo after a one-measure count-in and scores each note for being right and in time; sight-reading exercises run in this mode too.

Most pieces are too long to practice in one go, so the user divides them into **sections**: named ranges of measures, from a single bar to a whole movement.The user can also ask for **suggested sections**: a division the app proposes from what it finds in the score, such as double bars, key changes, and passages that return. Each part is named after its material and key, using letters (A, B, and A′ for a changed return of A), with a short reason for where it begins, and the user can keep, change, or dismiss each one.

Each piece and each section has a **key**, such as G major or E minor: the scale and central note its music is built around. The app works out the key from the notes and the key signature, so the user can see at a glance where a piece changes key, and the user can correct a key the app got wrong.

Each run through a section in Learn or Perform mode is an **attempt**, recorded with the hands used, the tempo, the accuracy achieved, and when it happened. Each attempt gets a **score**, a percentage: in Learn, the share of notes played correctly; in Perform, that share times the share in time, times the tempo up to 100%. A section's Learn and Perform scores are its best runs with both hands in each mode, and a piece's scores come from runs over the whole piece. A **medal** marks a score threshold: Bronze at 70%, Silver at 85%, and Gold at 95%, with **Perfect** for a run without a single mistake. Together, the attempts for a section or a piece make up its **progress**: its scores and medals, how recently it was practiced, and how much time has gone into it.

When a run ends, the app marks the user's **mistakes** on the score: the wrong notes they played and, in Perform, the notes they missed. Where the mistakes gather in a few measures, it points out a **trouble spot** and offers to practice just those measures, in Learn mode and with one hand first if only one hand stumbled, before going back to play them within the section.

Besides learning pieces, the user can train **sight-reading**: playing notation they have not seen before at a steady tempo, without stopping to correct mistakes. Each day the app proposes a **daily set** of a few **exercises**. An exercise is an excerpt of a few measures, shown as a complete little piece of its own, with a tempo, to be read once through. It is cut from a segment of a real piece, one of the user's own or one of the **built-in pieces**, sometimes with an **adaptation** such as transposition or leaving out one hand, and it always names its source. Exercises are chosen by the **patterns** they contain: named features of notation, such as a dotted rhythm or a two-note chord, each with a short explanation and each introduced at one of nine **levels** that follow the ABRSM sight-reading grades, from Initial to Grade 8. The app keeps track of how well the user reads each pattern, its **standing**: coming up, being worked on, or read well. It introduces new patterns gradually and offers a **level check** when every pattern of the current level is read well.

The user can also practice **scales and arpeggios**, which are introduced according to ABRSM grades, from Initial to Grade 8. They can learn and perform the scales from their scores just as they would pieces. Once the user has played one through from its score, they can play it from memory. Each day the app offers a few to choose from, and the user plays the one they pick a few times in a row. When playing from memory, the app shows only its name, such as "G major, hands together, two octaves", and keeps a steady tempo while the user plays. Afterwards it shows the score with each note marked. The user's **scales level** is the grade whose scales and arpeggios they are working on. It is separate from their sight-reading level, so that they can be further along in one than in the other. Each scale and arpeggio has a standing too: coming up, being worked on, or played well. Once the user plays all of a level's scales and arpeggios well, the app offers a level check for them.

The user plays on an **instrument**, the MIDI keyboard connected to the device. The instrument can also serve as the sound source for playback, so that the piano itself plays the piece.

The **assistant** is a language model server the user runs or has access to, such as Ollama, which the app can call for help that needs general knowledge rather than exact rules. Its job is to fill in a piece's details from what the score file says about itself, for example recognizing that "Prelude Op.28 No. 20" by "Chopin" is a Romantic piano work by Frédéric Chopin. It never sees the notes and never decides anything about the music or the user's playing. It is off until the user enters the server's address in settings.

Finally, the library and all progress can be exported as a single **data bundle**, for backup or for moving to another device, and imported again there.

## Platforms

- **Web.** The app is a single-page web app that can be served on a local network and opened in a desktop browser with MIDI support.
- **Desktop.** The same app will be packaged as a desktop app for macOS, Windows, and Linux, so that it works with a MIDI keyboard without the user choosing a browser that supports MIDI.
- **Mobile later.** The same app will also be packaged for iOS and Android. Like the desktop app, the mobile apps reach the MIDI keyboard through the operating system rather than through a browser.
- **Offline and local.** The app does not need a network connection once loaded. All data stays on the device until the user exports it. The one exception is the assistant: when the user sets it up, the text a score file declares about itself, such as its title and credits, is sent to the server they chose, and only then.
