---

paths:
- "src/web/**/*.ts"
- "src/web/**/*.tsx"

---

# TypeScript bridges

- A bridge handles a subset of the tagged messages the app sends and returns `true` for the ones it took. It holds no domain logic; decisions about what to play, store, or show belong in `src/state`.
- The protocol types in `protocol.ts` are built by `src/state/bridge/outgoing.ts` and decoded by `src/state/bridge/incoming.ts`; change all three together.
- `webEffects.ts` implements the app's `Effects` interface for the browser: the bridges, navigation, timers, focus, and page-wide key and mouse listeners. Other platforms will provide their own implementation.
- MIDI access goes through the `MidiBackend` interface so that native mobile builds can supply their own implementation.
- Timing for sound uses the `AudioContext` clock, never `setTimeout` alone.
- Code that can be tested without a browser (parsing, scheduling arithmetic) is exported and covered by a Vitest test next to it.
- Format and lint with `npx biome check --write`.
