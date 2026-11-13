---

paths:
- "src/web/**/*.ts"
- "src/web/**/*.tsx"

---

# Browser effects

- Each module in `src/web/effects/` implements one part of the `Effects` interface, such as `StorageEffects` from `src/state/effects/storageEffects.ts`, taking and giving the state's own types. A request with an answer returns a promise, which rejects with the reason it failed. These modules hold no domain logic; decisions about what to play, store, or show belong in `src/state`.
- Hand data read from outside the app (stored records, shipped files) to the app as it was read, typed `unknown`; the app checks it. Everything else they give back is already in the state's types.
- `webEffects.ts` implements the app's `Effects` interface for the browser: the modules in `effects/`, navigation, timers, focus, and page-wide key and mouse listeners. Other platforms will provide their own implementation.
- MIDI access goes through the `MidiBackend` interface so that native mobile builds can supply their own implementation.
- Timing for sound uses the `AudioContext` clock, never `setTimeout` alone.
- Code that can be tested without a browser (parsing, scheduling arithmetic) is exported and covered by a Vitest test next to it.
- Format and lint with `npx biome check --write`.
