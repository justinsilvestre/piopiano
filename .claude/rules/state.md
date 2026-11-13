---

paths:
- "src/state/**/*.ts"
- "src/core/**/*.ts"

---

# App state and domain logic

Everything under `src/state` is pure: functions of their arguments, with no I/O, clock, randomness, DOM, or React. The app reaches the outside world only through effects described as data, which `src/state/app/runEffect.ts` performs through the `Effects` interface that `src/web` implements.

## Data

- Data is immutable: records are `Readonly<{ … }>`, lists `readonly T[]`, maps `ReadonlyMap`. Never change a value you were given; return a new one. Mutating a local array or map while building a result is fine.
- A union whose variants carry nothing is a union of strings (`"LeftHand" | "RightHand"`). A union whose variants carry data is tagged by `kind`.
- An absent value is `undefined`, never `null`, except in JSON.
- Times are milliseconds since the epoch (`Posix` from `#core/time.ts`).
- Compare records, arrays, and tagged unions with `equals` from `#core/equals.ts`, not `===`. Sort and compare tuples with `#core/compare.ts`. Where the order of a map's or set's contents matters, list them with `#core/dict.ts` or `#core/set.ts`, which go in key order.
- Randomness comes from the seed in the app's state, through `#core/random.ts`. It must keep giving the same numbers for the same seed, so that choices made from stored seeds do not change.
- JSON is decoded with Zod schemas, named `schema` or `…Schema`, and checked with `parse` or `parseJson` from `#core/schema.ts`, which give a `Result`. Numbers that may be fractional use `float` from there, which accepts any number as stored records hold them. A field that may be missing uses `maybe` or `missingAsUndefined` from there rather than `optional`, so that the parsed record keeps the field, holding `undefined`.
- Encoders keep their keys, their order, and their omissions: stored records, bundles, and the shipped analysis files depend on them.
- Changing what the analysis produces means raising `version` in `sightReading/analysis.ts` or `indexingVersion` in `sightReading/pieceIndex.ts` and rebuilding the shipped analyses (see the README).

## Actions, updates, and effects

- Each feature declares its action types in `<feature>ActionTypes.ts`, which imports nothing, and its creators in `<feature>Actions.ts`. Everything else imports `ActionType` from `#state/app/actionType.ts` and `actions` from `#state/app/appAction.ts`. Add a new feature's parts to both.
- Action creators are named after the feature and what happened, in the past tense: `pieceStartPressed`.
- A page's update returns a `PageUpdate` (`app/pageUpdate.ts`): its next state, its effects, and its requests to the app, as data in the page's `AppRequest` union, such as `{ kind: "SaveSettings", settings }`. The root update applies the requests within the same update. Never send a request or pass state between updates with a `dispatch` effect; keep `dispatch` for announcing an event that other updates react to.
- Actions of a feature shown in more than one place (`ownPieces`, `libraryDetails`, `libraryFilters`) carry a `place`.
- Actions and effects hold data only, never functions.
- Updates return `updated(state, ...effects)`. Effects that reach outside the app are built by the `…Effects.ts` modules in `#state/effects/`, one per kind (storage, MIDI, sound, files, scores, built-in pieces, assistant); timers, focus, and navigation are the `AppEffect`s in `app/effect.ts`. Outside events a page listens to are `Subscription`s returned from its `subscriptions` function.
- Pages never store data themselves. Changes to the library, attempts, sections, and settings are requests applied by `app/update.ts`, which also persists them. Records that need an id get it from the app's seed there.
- Each effect has one runner, in `app/runEffect.ts` or the kind's `…EffectRunners.ts`, which calls a method of `Effects` and reports what comes back as an action from the kind's `…Actions.ts`. Events that arrive on their own, such as MIDI notes, are subscribed to in the kind's runners file and wired up in `app/createAppStore.ts`. To add an effect, add the method to the kind's part of `Effects` in its `…Effects.ts`, with the effect and its builder, then its runner; the compiler then asks for the method in each platform and in `app/fakeEffects.ts`.
- Only data from outside the app is checked with a schema: stored records and shipped files in their runners, and imported bundles and the assistant's replies where the updates read them. Everything else the platform gives back already has the state's types and is not checked again.

## Tests

Tests sit beside their module as `<module>.test.ts`. Test updates by calling them with actions from the creators and comparing the effects they return as data.
