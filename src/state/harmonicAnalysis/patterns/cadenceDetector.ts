/** Finds the evidence for each cadence an interpretation hears: what kind it is, whether the music pauses there, and how long its phrase is. */
import type { Context } from "#state/harmonicAnalysis/engine/context.ts";
import { noteAt } from "#state/harmonicAnalysis/observations/place.ts";
import {
  authenticCadence,
  halfCadence,
  isInTopLine,
  isPerfect,
  pausesIn,
  perfectAuthenticCadence,
  phrase,
  phraseMeasures,
} from "#state/harmonicAnalysis/patterns/cadence.ts";
import { keyName } from "#state/harmonicAnalysis/patterns/key.ts";
import type { Sink } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { weights } from "#state/harmonicAnalysis/patterns/weights.ts";

/** A phrase shorter than this, in measures, is unusually short. */
const SHORTEST_PHRASE = 2;

export function detectCadences(context: Context, sink: Sink): void {
  for (const cadence of context.interpretation.cadences) {
    const index = context.interpretation.segments.findIndex(
      (segment) => segment.start === cadence.goalStart,
    );
    const goal = context.interpretation.segments[index];
    if (goal === undefined) continue;
    const key = keyName(goal.key);
    const isAuthentic = cadence.kind === "Authentic";
    sink.add(
      {
        key: `cadence:${cadence.goalStart}`,
        pattern: isAuthentic ? authenticCadence : halfCadence,
        rule: "Cadence",
        amount: isAuthentic ? weights.cadence.authentic : weights.cadence.half,
      },
      () =>
        isAuthentic
          ? `The phrase closes on the tonic of ${key}, reached from its dominant.`
          : `The phrase comes to rest on the dominant of ${key}.`,
    );
    if (isAuthentic && isPerfect(context, index))
      sink.add(
        {
          key: `perfect:${cadence.goalStart}`,
          pattern: perfectAuthenticCadence,
          rule: "Cadence",
          amount: weights.cadence.perfectAuthentic,
        },
        () =>
          `Both chords are in root position, with the tonic of ${key} on top.`,
      );
    const pauses = pausesIn(context, index);
    const topPause = pauses.find((note) => isInTopLine(context, note));
    const pause = topPause ?? pauses[0];
    if (pause !== undefined)
      sink.add(
        {
          key: `pause:${cadence.goalStart}`,
          pattern: phrase,
          rule: "MelodicPause",
          amount:
            topPause === undefined
              ? weights.cadence.pauseInOtherLine
              : weights.cadence.pauseInTopLine,
        },
        () =>
          `The line pauses after ${noteAt(pause, context.heard.events)}${topPause === undefined ? "" : ", at the top of the texture"}.`,
      );
    if (phraseMeasures(context, cadence) < SHORTEST_PHRASE)
      sink.add(
        {
          key: `phrase-length:${cadence.goalStart}`,
          pattern: phrase,
          rule: "PhraseLength",
          amount: weights.cadence.shortPhrase,
        },
        () =>
          `The phrase this cadence would close is less than ${SHORTEST_PHRASE} measures long.`,
      );
  }
}
