import type { Effects } from "#state/app/effects.ts";

/** A call the app made on the platform: the name of the method and its arguments. */
export type Call = Readonly<{ method: string; args: readonly unknown[] }>;

/**
 * A platform that records the calls the app makes and lets a test play the address bar.
 * Requests are never answered unless `answers` says how, so a test can choose what comes back.
 */
export function createFakeEffects(answers: Partial<Effects> = {}) {
  const calls: Call[] = [];
  let url = "https://piopiano.test/";
  let urlChanges: (url: string) => void = () => {};
  const never = () => new Promise<never>(() => {});
  const platform: Effects = {
    loadStorage: never,
    putRecord: never,
    deleteRecords: never,
    clearStorage: never,
    replaceAll: never,
    putAssistantPassword: never,
    subscribeToStorageProblems: () => {},
    subscribeToMidi: () => {},
    selectMidiInput: () => {},
    playNotes: () => {},
    playSequence: () => {},
    stopSounds: () => {},
    startPlayback: () => {},
    setPlaybackClicks: () => {},
    startMetronome: () => {},
    stopPlayback: () => {},
    pickScores: never,
    pickBundle: never,
    downloadFile: () => {},
    readDeclarations: never,
    extractScore: never,
    buildExcerpt: never,
    loadAnalysisPassage: never,
    readAnalysisScore: never,
    analysePassage: () => {},
    stopAnalysis: () => {},
    listBuiltIns: never,
    readBuiltInIndex: never,
    loadBuiltIn: never,
    listAssistantModels: never,
    askAssistant: never,
    currentUrl: () => url,
    pushUrl: (next) => {
      url = next;
    },
    replaceUrl: (next) => {
      url = next;
    },
    loadUrl: () => {},
    subscribeToUrlChanges: (listener) => {
      urlChanges = listener;
    },
    subscribeToInternalLinks: () => {},
    focus: () => Promise.resolve(),
    zone: () => ({ offsetMinutes: 60 }),
    now: () => 0,
    setTimer: () => {},
    every: () => () => {},
    listenToKeyDown: () => () => {},
    listenToMouseDown: () => () => {},
    listenToMediaQuery: () => () => {},
    ...answers,
  };
  return {
    effects: recordingCalls(platform, calls),
    calls,
    goTo: (next: string) => {
      url = next;
      urlChanges(next);
    },
  };
}

function recordingCalls(platform: Effects, calls: Call[]): Effects {
  const entries = Object.entries(platform).map(([method, implementation]) => [
    method,
    (...args: unknown[]) => {
      calls.push({ method, args });
      return (implementation as (...args: unknown[]) => unknown)(...args);
    },
  ]);
  return Object.fromEntries(entries) as Effects;
}
