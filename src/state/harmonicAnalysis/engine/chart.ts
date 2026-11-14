/**
 * The chart: a way of hearing the music is a chain of states, one for each event, each naming the span sounding there
 * and what must be remembered about notes outside their chords. The chart holds the states and which can lead to which, not the chains,
 * whose number multiplies with every event. It only ever grows, so it is built in place, one event at a time.
 */
import {
  emptyMemory,
  type Memory,
  remembered,
} from "#state/harmonicAnalysis/engine/noteRoles.ts";
import {
  canEnd,
  canFollow,
  canGoOn,
  chordsBeginningAt,
  type SpanOption,
  spanOptionOf,
} from "#state/harmonicAnalysis/engine/spanOption.ts";
import {
  type Heard,
  soundingAt,
} from "#state/harmonicAnalysis/observations/heard.ts";
import {
  isAuthenticArrival,
  isPerfect,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { type Chord, chordId } from "#state/harmonicAnalysis/patterns/chord.ts";
import {
  allKeys,
  closelyRelated,
  isDiatonic,
  type Key,
  keyId,
} from "#state/harmonicAnalysis/patterns/key.ts";

/** A state of a way of hearing the music at one event. Its flags hold when some state leading to it makes them so. */
export type ChartState = {
  readonly event: number;
  readonly option: SpanOption;
  readonly memory: Memory;
  readonly before: ChartState[];
  /** Whether a new key can begin here: the passage opens here, or the span follows one in another key. */
  beginsKey: boolean;
  /** Present when the span can begin here as an authentic cadence's goal, which is perfect when some approach makes it so. */
  authentic: { isPerfect: boolean } | undefined;
};

export type Chart = Readonly<{
  /** For each event, its states. */
  statesAt: ChartState[][];
  /** Each span option, by where it begins, its chord, and its key, so that the same option is always the same object. */
  options: Map<string, SpanOption>;
}>;

export function emptyChart(): Chart {
  return { statesAt: [], options: new Map() };
}

/** Adds the latest event heard to the chart: each state can lead to its span going on, or to a new span beginning. */
export function extendChart(chart: Chart, heard: Heard): void {
  const event = heard.eventIndex;
  const states = new Map<string, ChartState>();
  const memories = new Map<string, Memory | undefined>();
  const reach = (from: ChartState | undefined, option: SpanOption) => {
    const earlier = from?.memory ?? emptyMemory;
    const memoryId = `${earlier.signature}|${chordId(option.chord)}`;
    const memory = memories.has(memoryId)
      ? memories.get(memoryId)
      : remembered(heard, earlier, option.chord);
    memories.set(memoryId, memory);
    if (memory === undefined) return undefined;
    const id = `${keyId(option.key)}|${chordId(option.chord)}|${option.start}|${memory.signature}`;
    const state = states.get(id) ?? stateOf(event, option, memory);
    states.set(id, state);
    if (from !== undefined) state.before.push(from);
    return state;
  };
  if (event === 0) openWith(chart, heard, reach);
  else goOnFrom(chart, heard, reach);
  chart.statesAt[event] = [...states.values()];
}

type Reach = (
  from: ChartState | undefined,
  option: SpanOption,
) => ChartState | undefined;

function openWith(chart: Chart, heard: Heard, reach: Reach): void {
  for (const chord of chordsBeginningAt(heard, 0))
    for (const key of allKeys().filter((each) => isDiatonic(chord, each))) {
      const state = reach(undefined, optionOf(chart, heard, chord, key));
      if (state !== undefined) state.beginsKey = true;
    }
}

function goOnFrom(chart: Chart, heard: Heard, reach: Reach): void {
  const event = heard.eventIndex;
  const previous = chart.statesAt[event - 1] ?? [];
  const goesOn = sharedByKeys((option) => canGoOn(heard, option, event));
  const ends = sharedByKeys((option) => canEnd(heard, option, event));
  for (const state of previous)
    if (goesOn(state.option)) reach(state, state.option);
  const chords = chordsBeginningAt(heard, event);
  for (const [first, ...others] of alike(
    previous.filter((state) => ends(state.option)),
  ))
    for (const key of [first.option.key, ...closelyRelated(first.option.key)])
      for (const chord of chords) {
        if (!canFollow(first.option, { chord, key })) continue;
        const state = reach(first, optionOf(chart, heard, chord, key));
        if (state === undefined) continue;
        state.before.push(...others);
        markArrival(heard, first, state);
      }
}

/** The states grouped by everything that decides where they can lead: their span's chord, key, Roman numeral, and bass, and their memory. */
function alike(
  states: readonly ChartState[],
): readonly [ChartState, ...ChartState[]][] {
  const groups = new Map<string, [ChartState, ...ChartState[]]>();
  for (const state of states) {
    const { chord, key, numeral, bassMember } = state.option;
    const id = `${chordId(chord)}|${keyId(key)}|${numeral?.text}|${bassMember}|${state.memory.signature}`;
    const group = groups.get(id);
    if (group === undefined) groups.set(id, [state]);
    else group.push(state);
  }
  return [...groups.values()];
}

/** Notes what the new span's arrival after the state can mean: a change of key, or an authentic cadence's goal. */
function markArrival(
  heard: Heard,
  from: ChartState,
  state: ChartState | undefined,
): void {
  if (state === undefined) return;
  const goal = state.option;
  if (keyId(from.option.key) !== keyId(goal.key)) {
    state.beginsKey = true;
    return;
  }
  if (!isAuthenticArrival(from.option.numeral, goal.numeral)) return;
  const highest = soundingAt(heard, goal.start)[0]?.pitchClass;
  const isPerfectHere = isPerfect(
    from.option.bassMember,
    goal.bassMember,
    highest,
    goal.key,
  );
  state.authentic = {
    isPerfect: isPerfectHere || (state.authentic?.isPerfect ?? false),
  };
}

function optionOf(
  chart: Chart,
  heard: Heard,
  chord: Chord,
  key: Key,
): SpanOption {
  const id = `${heard.eventIndex}|${chordId(chord)}|${keyId(key)}`;
  const option =
    chart.options.get(id) ?? spanOptionOf(heard, heard.eventIndex, chord, key);
  chart.options.set(id, option);
  return option;
}

function stateOf(
  event: number,
  option: SpanOption,
  memory: Memory,
): ChartState {
  return {
    event,
    option,
    memory,
    before: [],
    beginsKey: false,
    authentic: undefined,
  };
}

/** A test of span options that depends only on where a span begins and its chord, worked out once for options that differ only in key. */
function sharedByKeys(
  test: (option: SpanOption) => boolean,
): (option: SpanOption) => boolean {
  const known = new Map<string, boolean>();
  return (option) => {
    const id = `${option.start}:${chordId(option.chord)}`;
    const found = known.get(id) ?? test(option);
    known.set(id, found);
    return found;
  };
}
