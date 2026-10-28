---

paths:
- "src/web/**/*.ts"

---

# TypeScript bridges

- A bridge handles a subset of the tagged messages from Elm and returns `true` for the ones it took. It holds no domain logic; decisions about what to play, store, or show belong in Elm.
- The protocol types in `protocol.ts` mirror `Bridge.Outgoing` and `Bridge.Incoming` in Elm; change both sides together.
- MIDI access goes through the `MidiBackend` interface so that native mobile builds can supply their own implementation.
- Timing for sound uses the `AudioContext` clock, never `setTimeout` alone.
- Code that can be tested without a browser (parsing, scheduling arithmetic) is exported and covered by a Vitest test next to it.
- Format and lint with `npx biome check --write`.
