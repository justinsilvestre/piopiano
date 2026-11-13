import { decodeString } from "#core/decode.ts";
import { ok, type Result } from "#core/result.ts";
import * as Fixtures from "#state/fixtures.ts";
import type { Note, Step as StepType } from "#state/score/step.ts";
import * as Step from "#state/score/step.ts";

const fullNote = `{ "midi": 61, "hand": "right", "duration": 0.375, "tiedFromPrevious": false,
         "spelling": { "letter": "D", "alter": -1 }, "voice": 5, "value": "quarter", "dots": 1,
         "tuplet": 3, "articulations": ["staccato", "fermata"], "ornament": "trill", "octaveShift": -1, "isSpread": true,
         "tremolo": "alternating" }`;

const plainNote = `{ "midi": 60, "hand": "left", "duration": 0.25, "tiedFromPrevious": false,
         "spelling": { "letter": "C", "alter": 0 }, "voice": 1, "value": "breve", "dots": 0,
         "articulations": ["stopped"], "ornament": "schleifer" }`;

const wholeMeasureRest = `{ "hand": "left", "durationWholeNotes": 0.75, "value": "whole", "dots": 0, "wholeMeasure": true }`;

const trebleAndBass = `{ "upper": "treble", "lower": "bass" }`;

function stepJson(clefs: string, notes: string, rests: string): string {
  return `[{ "index": 0, "measureIndex": 0, "measureNumber": 1, "timestamp": 0, "measureStart": 0,
          "beatLength": 0.25, "bpm": 120, "marksTempoChange": true, "marksDynamic": true, "keySignature": { "fifths": 0, "mode": null },
          "timeSignature": { "beats": 3, "beatType": 4 }, "clefs": ${clefs}, "notes": [${notes}], "rests": [${rests}] }]`;
}

function mapOk<A, B>(
  result: Result<string, A>,
  change: (value: A) => B,
): Result<string, B> {
  return result.ok ? ok(change(result.value)) : result;
}

const decodedStep: StepType | undefined = (() => {
  const result = decodeString(
    Step.listDecoder,
    stepJson(trebleAndBass, `${fullNote},${plainNote}`, wholeMeasureRest),
  );
  return result.ok ? result.value[0] : undefined;
})();

const firstNote: Note | undefined = decodedStep?.notes[0];

const secondNote: Note | undefined = decodedStep?.notes[1];

/** Steps for the given measure numbers, one per measure, indexed in performance order. */
function performance(measureNumbers: readonly number[]): StepType[] {
  return measureNumbers.map((number, index) =>
    withMeasureNumber(number, Fixtures.step(index, number, [])),
  );
}

function withMeasureNumber(number: number, step: StepType): StepType {
  return { ...step, measureNumber: number, measureIndex: number };
}

function range(low: number, high: number): number[] {
  return Array.from({ length: high - low + 1 }, (_, offset) => low + offset);
}

/**
 * The performance of a piece with a repeat of measures 0 to 7, first ending 8 and second ending 9,
 * followed by a repeat of measures 10 to 22, first ending 23 and second ending 24.
 */
const repeatedPiece = performance([
  ...range(0, 8),
  ...range(0, 7),
  9,
  ...range(10, 23),
  ...range(10, 22),
  24,
]);

function sectionMeasures(
  first: number,
  last: number,
  steps: readonly StepType[],
): readonly number[] {
  return Step.inSectionOnce(first, last, steps).map(
    (step) => step.measureNumber,
  );
}

describe("Score.Step", () => {
  describe("inSectionOnce", () => {
    it("plays a section inside a repeated passage once", () => {
      expect(sectionMeasures(10, 15, repeatedPiece)).toEqual(range(10, 15));
    });

    it("follows a repeat with both endings when the section holds the whole passage", () => {
      expect(sectionMeasures(0, 9, repeatedPiece)).toEqual([
        ...range(0, 8),
        ...range(0, 7),
        9,
      ]);
    });

    it("plays a section ending on a first ending once", () => {
      expect(sectionMeasures(0, 8, repeatedPiece)).toEqual(range(0, 8));
    });

    it("skips the first ending when the section runs past it", () => {
      expect(sectionMeasures(5, 12, repeatedPiece)).toEqual([
        5, 6, 7, 9, 10, 11, 12,
      ]);
    });

    it("plays a section ending on a first ending with that ending", () => {
      expect(sectionMeasures(5, 8, repeatedPiece)).toEqual([5, 6, 7, 8]);
    });

    it("plays a whole piece with a da capo through the repeat of its opening", () => {
      expect(
        sectionMeasures(0, 4, performance([...range(0, 4), ...range(0, 2)])),
      ).toEqual([...range(0, 4), ...range(0, 2)]);
    });

    it("plays a repeated passage at the end of the piece in full", () => {
      expect(
        sectionMeasures(
          90,
          105,
          performance([...range(90, 105), ...range(98, 105)]),
        ),
      ).toEqual([...range(90, 105), ...range(98, 105)]);
    });

    it("plays the first repeat in full but the second without its second ending", () => {
      expect(sectionMeasures(0, 23, repeatedPiece)).toEqual([
        ...range(0, 8),
        ...range(0, 7),
        ...range(9, 23),
      ]);
    });

    it("plays a section of a piece without repeats as written", () => {
      expect(sectionMeasures(2, 4, performance(range(0, 9)))).toEqual([
        2, 3, 4,
      ]);
    });

    it("gives no steps for a section whose measures have none", () => {
      expect(sectionMeasures(30, 35, repeatedPiece)).toEqual([]);
    });
  });

  describe("listDecoder", () => {
    describe("for a step", () => {
      it("reads the time signature", () => {
        expect(decodedStep?.timeSignature).toEqual({ beats: 3, beatType: 4 });
      });

      it("reads the clefs", () => {
        expect(decodedStep?.clefs).toEqual({ upper: "Treble", lower: "Bass" });
      });

      it("reads an unknown clef as another clef", () => {
        const result = decodeString(
          Step.listDecoder,
          stepJson(`{ "upper": "alto", "lower": "bass" }`, plainNote, ""),
        );
        expect(
          mapOk(result, (steps) => steps.map((step) => step.clefs.upper)),
        ).toEqual(ok(["OtherClef"]));
      });

      it("reads a marked tempo change", () => {
        expect(decodedStep?.marksTempoChange).toEqual(true);
      });

      it("reads a marked dynamic", () => {
        expect(decodedStep?.marksDynamic).toEqual(true);
      });

      it("reads the rests", () => {
        expect(decodedStep?.rests).toEqual([
          {
            hand: "LeftHand",
            durationWholeNotes: 0.75,
            value: "Whole",
            dots: 0,
            wholeMeasure: true,
          },
        ]);
      });
    });

    describe("for a fully marked note", () => {
      it("keeps the MIDI number", () => {
        expect(firstNote?.midi).toEqual(61);
      });

      it("keeps the duration", () => {
        expect(firstNote?.durationWholeNotes).toEqual(0.375);
      });

      it("reads the spelling", () => {
        expect(firstNote?.spelling).toEqual({ letter: "D", alter: -1 });
      });

      it("reads the voice", () => {
        expect(firstNote?.voice).toEqual(5);
      });

      it("reads the value", () => {
        expect(firstNote?.value).toEqual("Quarter");
      });

      it("reads the dots", () => {
        expect(firstNote?.dots).toEqual(1);
      });

      it("reads the tuplet", () => {
        expect(firstNote?.tuplet).toEqual(3);
      });

      it("reads the articulations", () => {
        expect(firstNote?.articulations).toEqual(["Staccato", "Fermata"]);
      });

      it("reads the octave shift", () => {
        expect(firstNote?.octaveShift).toEqual(-1);
      });

      it("reads the spread marking", () => {
        expect(firstNote?.isSpread).toEqual(true);
      });

      it("reads the tremolo", () => {
        expect(firstNote?.tremolo).toEqual("Alternating");
      });

      it("reads the ornament", () => {
        expect(firstNote?.ornament).toEqual("Trill");
      });
    });

    describe("for a note with missing or unknown markings", () => {
      it("reads an absent octave shift as none", () => {
        expect(secondNote?.octaveShift).toEqual(0);
      });

      it("reads an absent tuplet as none", () => {
        expect(secondNote).toMatchObject({ tuplet: undefined });
      });

      it("reads an unknown value as another value", () => {
        expect(secondNote?.value).toEqual("OtherValue");
      });

      it("drops unknown articulations", () => {
        expect(secondNote?.articulations).toEqual([]);
      });

      it("reads an absent tremolo as none", () => {
        expect(secondNote).toMatchObject({ tremolo: undefined });
      });

      it("reads an unknown ornament as none", () => {
        expect(secondNote).toMatchObject({ ornament: undefined });
      });

      it("reads a null ornament as none", () => {
        const result = decodeString(
          Step.listDecoder,
          stepJson(
            trebleAndBass,
            plainNote.replaceAll('"schleifer"', "null"),
            "",
          ),
        );
        expect(
          mapOk(result, (steps) =>
            steps.flatMap((step) => step.notes.map((each) => each.ornament)),
          ),
        ).toEqual(ok([undefined]));
      });

      it("reads every grace-note marker", () => {
        const result = decodeString(
          Step.listDecoder,
          stepJson(
            trebleAndBass,
            plainNote.replaceAll("schleifer", "grace"),
            "",
          ),
        );
        expect(
          mapOk(result, (steps) =>
            steps.flatMap((step) => step.notes.map((each) => each.ornament)),
          ),
        ).toEqual(ok(["GraceNotes"]));
      });
    });
  });
});
