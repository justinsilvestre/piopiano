import { range } from "#core/basics.ts";
import { inTime, lasting, step, valued } from "#state/fixtures.ts";
import type { NoteValue } from "#state/score/notation.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as IrregularTuplets from "#state/sightReading/irregularTuplets.ts";

/**
 * A tuplet of `count` notes of the given value played in the time of `normal` of them, as steps from the start of a measure of 4/4.
 */
function tuplet(count: number, normal: number, value: NoteValue): Step[] {
  const written = valueLength(value);
  const length = (written * normal) / count;
  return range(0, count - 1).map((index) =>
    step(index, index * length, [inTuplet(count, value, length, 60 + index)]),
  );
}

function inTuplet(
  count: number,
  value: NoteValue,
  length: number,
  midi: number,
): Note {
  return { ...lasting(length, "RightHand", midi), value, tuplet: count };
}

function valueLength(value: NoteValue): number {
  switch (value) {
    case "Eighth":
      return 0.125;
    case "Sixteenth":
      return 0.0625;
    default:
      return 0.25;
  }
}

describe("SightReading.IrregularTuplets.longest", () => {
  it("counts eleven eighth notes in the time of six, which do not fall a whole number to each quarter-note beat", () => {
    expect(IrregularTuplets.longest(tuplet(11, 6, "Eighth"))).toEqual(11);
  });

  it("counts twenty-two eighth notes in the time of twelve", () => {
    expect(IrregularTuplets.longest(tuplet(22, 12, "Eighth"))).toEqual(22);
  });

  it("leaves out triplets", () => {
    expect(IrregularTuplets.longest(tuplet(3, 2, "Eighth"))).toEqual(0);
  });

  it("leaves out a group that falls a whole number to each beat, such as nine eighth notes over three beats", () => {
    expect(IrregularTuplets.longest(tuplet(9, 6, "Eighth"))).toEqual(0);
  });

  it("leaves out five sixteenth notes in the time of four, which fill one beat", () => {
    expect(IrregularTuplets.longest(tuplet(5, 4, "Sixteenth"))).toEqual(0);
  });

  it("counts beats in the time signature's own note value, so that eleven eighth notes over three quarter notes count in 6/4", () => {
    expect(
      IrregularTuplets.longest(
        tuplet(11, 6, "Eighth").map((each) => inTime(6, 4, each)),
      ),
    ).toEqual(11);
  });

  it("leaves out notes outside tuplets", () => {
    expect(
      IrregularTuplets.longest([
        step(0, 0, [valued("Eighth", 0, "RightHand", 60)]),
      ]),
    ).toEqual(0);
  });

  it("leaves out a tuplet note tied on beyond its written length", () => {
    expect(
      IrregularTuplets.longest([step(0, 0, [inTuplet(11, "Eighth", 0.3, 60)])]),
    ).toEqual(0);
  });

  it("leaves out a tuplet note tied in from before", () => {
    expect(
      IrregularTuplets.longest([
        step(0, 0, [
          {
            ...inTuplet(11, "Eighth", 0.75 / 11, 60),
            tiedFromPrevious: true,
          },
        ]),
      ]),
    ).toEqual(0);
  });
});
