---

paths:
- "src/elm/**/*.elm"
- "tests/**/*.elm"

---

# Elm sources

- Domain logic (steps, practice, progress, sections, bundle) is pure Elm and has no knowledge of the DOM, ports, or JavaScript. Only `Main`, `Page.*`, and `Bridge.*` may import `Ports` or `Bridge.Outgoing`.
- Pages return `( Model, Cmd Msg, List Effect )`. Anything that must change shared data (the library, attempts, sections, settings) is an `Effect` handled in `Main`, which also persists it. Pages never persist data themselves.
- Records that need an id receive it from `Main`, which owns the random seed; pages return a `String -> Record` builder instead of inventing ids.
- Every port message is tagged JSON. Add a constructor in `Bridge.Outgoing` or a decoder case in `Bridge.Incoming` together with the matching case in `src/web/protocol.ts`.
- Time is `Time.Posix`, stored as milliseconds in JSON.
- Run `npx elm-format --yes` on files you change; `npx elm-test` must pass.
