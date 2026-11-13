/**
 * What the matching ABRSM grade asks of scales and arpeggios that the app does not judge, such as staccato or fingering, each with the reason.
 */
import { range } from "#core/basics.ts";
import { filterMap } from "#core/list.ts";

type Unjudged = Readonly<{ requirement: string; reason: string }>;

export function forLevel(level: number): readonly Unjudged[] {
  return filterMap<readonly [readonly number[], Unjudged], Unjudged>(
    ([levels, unjudged]) => maybeIf(levels.includes(level), unjudged),
    [
      [
        [5],
        {
          requirement:
            "Staccato, in the A♭ major and F minor scales with one hand",
          reason: keyHoldingReason,
        },
      ],
      [
        [6],
        {
          requirement:
            "Legato or staccato, as the examiner chooses, in the scales and chromatic scales with hands together",
          reason: keyHoldingReason,
        },
      ],
      [
        [7, 8],
        {
          requirement:
            "Legato or staccato, as the examiner chooses, in every scale with hands together",
          reason: keyHoldingReason,
        },
      ],
      [
        [7],
        {
          requirement: "A second, staccato scale in thirds",
          reason:
            "The app does not judge how long each key is held, so the scale in thirds is played once, at its legato speed.",
        },
      ],
      [
        [8],
        {
          requirement: "Staccato, in the scale in sixths",
          reason: keyHoldingReason,
        },
      ],
      [
        range(0, 8),
        {
          requirement: "Fingering",
          reason:
            "The app knows which keys you press, but not which fingers you press them with.",
        },
      ],
    ],
  );
}

const keyHoldingReason =
  "The app does not judge how long each key is held, so these are judged by their notes and timing alone.";

function maybeIf<Value>(condition: boolean, value: Value): Value | undefined {
  return condition ? value : undefined;
}
