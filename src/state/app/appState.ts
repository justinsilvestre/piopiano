/**
 * The application's state: routing, the shared session, and the state of every page.
 * `update` changes it, and `subscriptions` lists the outside events it listens to.
 */
import * as Random from "#core/random.ts";
import * as Time from "#core/time.ts";
import type { Effect } from "#state/app/effect.ts";
import { type Update, updated } from "#state/app/updated.ts";
import type * as Bundle from "#state/bundle.ts";
import * as BuiltInEffect from "#state/effects/builtInEffects.ts";
import * as StorageEffect from "#state/effects/storageEffects.ts";
import * as Midi from "#state/midi.ts";
import * as Collection from "#state/page/collection.ts";
import type * as Exercise from "#state/page/exercise.ts";
import * as ExerciseSamples from "#state/page/exerciseSamples.ts";
import * as HarmonicAnalysis from "#state/page/harmonicAnalysis/harmonicAnalysis.ts";
import * as Home from "#state/page/home.ts";
import * as Library from "#state/page/library.ts";
import type * as Piece from "#state/page/piece.ts";
import * as Scales from "#state/page/scales.ts";
import type * as ScalesExercise from "#state/page/scalesExercise.ts";
import * as ScalesSamples from "#state/page/scalesSamples.ts";
import * as SettingsPage from "#state/page/settings.ts";
import * as SightReadingPage from "#state/page/sightReading.ts";
import type { LibraryQuery } from "#state/route.ts";
import * as Route from "#state/route.ts";
import type { Session } from "#state/session.ts";
import * as Settings from "#state/settings.ts";
import type { Indexing } from "#state/sightReading/indexing.ts";
import type { Request } from "#state/sightReading/request.ts";
import * as InstrumentBadge from "#state/ui/instrumentBadge.ts";

/** What the app is started with. */
export type Flags = Readonly<{
  seed: number;
  now: number;
  midiSupported: boolean;
  isDev: boolean;
}>;

export type AppState = Readonly<{
  isDev: boolean;
  route: Route.Route;
  libraryQuery: LibraryQuery;
  session: Session;
  seed: Random.Seed;
  loaded: boolean;
  builtInsListed: boolean;
  notice: Notice | undefined;
  midiReported: boolean;
  instrumentBadge: InstrumentBadge.State;
  home: Home.Model;
  library: Library.Model;
  collection: Collection.Model;
  settings: SettingsPage.Model;
  piece: Piece.Model | undefined;
  pieceMode: Piece.Mode;
  sightReading: SightReadingPage.Model;
  exerciseRequest: Request | undefined;
  exercise: Exercise.Model | undefined;
  exerciseSamples: ExerciseSamples.Model;
  harmonicAnalysis: HarmonicAnalysis.Model;
  scales: Scales.Model;
  scalesSamples: ScalesSamples.Model;
  scalesExercise: ScalesExercise.Model | undefined;
  analysing: readonly Indexing[];
}>;

export type Notice = Readonly<{
  text: string;
  isProblem: boolean;
}>;

export function init(flags: Flags, url: URL): Update<AppState> {
  const route = Route.fromUrl(url);
  return updated(
    {
      isDev: flags.isDev,
      route,
      libraryQuery: initialLibraryQuery(route),
      session: {
        data: emptyData,
        midi: initialMidi(flags.midiSupported),
        now: flags.now,
        zone: Time.utc,
        heldKeys: [],
        assistantPassword: undefined,
        assistant: new Map(),
        deviceAnalyses: new Map(),
        builtIns: [],
        collections: [],
        shippedAnalysed: new Set(),
        builtInIndex: { kind: "NotRead" },
        builtInGrades: new Map(),
        deviceGrades: new Map(),
      },
      seed: Random.initialSeed(flags.seed),
      loaded: false,
      builtInsListed: false,
      notice: undefined,
      midiReported: false,
      instrumentBadge: InstrumentBadge.closed,
      home: Home.init,
      library: Library.init,
      collection: Collection.init(""),
      settings: SettingsPage.init,
      piece: undefined,
      pieceMode: "Listen",
      sightReading: SightReadingPage.init,
      exerciseRequest: undefined,
      exercise: undefined,
      exerciseSamples: ExerciseSamples.init,
      harmonicAnalysis: HarmonicAnalysis.init,
      scales: Scales.init,
      scalesSamples: ScalesSamples.init,
      scalesExercise: undefined,
      analysing: [],
    },
    StorageEffect.loadStorage(),
    BuiltInEffect.listBuiltIns(),
    { type: "readZone" } satisfies Effect,
  );
}

function initialMidi(supported: boolean): Midi.State {
  return { ...Midi.unavailable, supported };
}

export const emptyData: Bundle.Data = {
  pieces: [],
  builtInChoices: [],
  sections: [],
  attempts: [],
  exercises: [],
  exerciseAttempts: [],
  scaleAttempts: [],
  sightReading: undefined,
  scales: undefined,
  settings: Settings.default_,
};

/** The query a route shows the Library with, or nothing chosen for any other route. */
export function initialLibraryQuery(route: Route.Route): LibraryQuery {
  return route.kind === "LibraryRoute" ? queryOf(route) : Route.defaultQuery;
}

/** The query a Library route carries. */
export function queryOf(route: Route.LibraryQuery): LibraryQuery {
  return { selection: route.selection, sort: route.sort, view: route.view };
}

/** Whether both the stored data and the list of built-in pieces have arrived. */
export function isReady(model: AppState): boolean {
  return model.loaded && model.builtInsListed;
}
