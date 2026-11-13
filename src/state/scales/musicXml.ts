/**
 * Writes a scale or arpeggio as MusicXML: one staff for one hand, treble for the right and bass for the left, or a grand staff for both;
 * every note an eighth note, beamed in fours, the last held to the next beat and followed by rests to the end of the measure, then a final barline.
 */
import { greedyGroupsOf, transpose } from "#core/list.ts";
import type { StaffMeasure } from "#state/scales/musicXmlParts.ts";
import * as Parts from "#state/scales/musicXmlParts.ts";
import type { Pitch } from "#state/scales/pitches.ts";
import * as Rhythm from "#state/scales/rhythm.ts";
import * as Staffing from "#state/scales/staffing.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Key } from "#state/score/key.ts";

/**
 * `key` is `undefined` for a score with no key signature. `beats` and `beatType` are the time signature,
 * and `beatsPerMinute` counts its beats, so that the tempo mark shows the beat the metronome clicks. A hand with no steps has no staff.
 * `fingers` follow each hand's steps note for note, with `undefined` where no finger is printed.
 */
export type Score = Readonly<{
  title: string;
  key: Key | undefined;
  beats: number;
  beatType: number;
  beatsPerMinute: number;
  right: readonly (readonly Pitch[])[];
  left: readonly (readonly Pitch[])[];
  fingers: Readonly<{
    right: readonly (readonly (number | undefined)[])[];
    left: readonly (readonly (number | undefined)[])[];
  }>;
}>;

export function write(score: Score): string {
  const staves = (
    [
      ["RightHand", score.right, score.fingers.right],
      ["LeftHand", score.left, score.fingers.left],
    ] as const
  )
    .filter(([, steps]) => steps.length > 0)
    .map(([hand, steps, fingers], index) =>
      staffMeasures(score, index + 1, hand, { steps, fingers }),
    );
  const measureCount = Math.max(0, ...staves.map((staff) => staff.length));
  return [
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>`,
    Parts.escape(score.title),
    `</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
`,
    transpose(staves)
      .map((measure, index) =>
        Parts.measure(
          score,
          {
            number: index + 1,
            isLast: index + 1 === measureCount,
            staffCount: staves.length,
          },
          measure,
        ),
      )
      .join(""),
    `  </part>
</score-partwise>
`,
  ].join("");
}

/** A staff's measures, each with its events, its staffing, and whether its clef or octave sign changes there. */
function staffMeasures(
  score: Score,
  number: number,
  hand: Hand,
  {
    steps,
    fingers,
  }: Readonly<{
    steps: readonly (readonly Pitch[])[];
    fingers: readonly (readonly (number | undefined)[])[];
  }>,
): StaffMeasure[] {
  const time = { beats: score.beats, beatType: score.beatType };
  const eventMeasures = Rhythm.measures(time, steps);
  const fingerMeasures = greedyGroupsOf(Rhythm.measureLength(time), fingers);
  const staffings = Staffing.forMeasures(
    hand,
    eventMeasures.map(Rhythm.notesOf),
  );
  return eventMeasures.flatMap((events, index) => {
    const staffing = staffings[index];
    if (staffing === undefined) return [];
    const before = staffings[index - 1];
    const after = staffings[index + 1];
    return [
      {
        number,
        events,
        fingers: fingerMeasures[index] ?? [],
        staffing,
        changesClef: before?.clef !== staffing.clef,
        startsShift:
          staffing.octaveShift !== 0 &&
          before?.octaveShift !== staffing.octaveShift,
        endsShift:
          staffing.octaveShift !== 0 &&
          after?.octaveShift !== staffing.octaveShift,
      },
    ];
  });
}
