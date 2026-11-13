import { inTime, lasting, note, step, tied } from "#state/fixtures.ts";
import * as Key from "#state/score/key.ts";
import type { Note, Step } from "#state/score/step.ts";
import * as PhraseEdges from "#state/sightReading/phraseEdges.ts";

describe("SightReading.PhraseEdges", () => {
  describe("leadingRest", () => {
    it("gives the rest before the hand's first note as a share of a measure", () => {
      expect(
        PhraseEdges.leadingRest(false, "RightHand", [
          at(0, [note("LeftHand", 48)]),
          at(0.75, [note("RightHand", 60)]),
        ]),
      ).toBeCloseTo(0.75, 6);
    });

    it("counts from the first full measure after a pickup", () => {
      expect(
        PhraseEdges.leadingRest(true, "RightHand", [
          at(0.75, [note("RightHand", 60)]),
          at(1, [note("RightHand", 62)]),
        ]),
      ).toBeCloseTo(0, 6);
    });
  });

  describe("startsOnTail", () => {
    it("tells that a long first note is followed by a beat of silence", () => {
      expect(
        PhraseEdges.startsOnTail(false, "RightHand", [
          at(0, [lasting(1, "RightHand", 60)]),
          at(1.5, [note("RightHand", 64)]),
        ]),
      ).toEqual(true);
    });

    it("tells that a short first note is followed by a longer one after a short rest", () => {
      expect(
        PhraseEdges.startsOnTail(false, "RightHand", [
          at(0, [lasting(0.125, "RightHand", 64)]),
          at(0.25, [lasting(0.5, "RightHand", 64)]),
        ]),
      ).toEqual(true);
    });

    it("takes short notes separated by short rests as a phrase", () => {
      expect(
        PhraseEdges.startsOnTail(false, "RightHand", [
          at(0, [lasting(0.125, "RightHand", 60)]),
          at(0.25, [lasting(0.125, "RightHand", 64)]),
        ]),
      ).toEqual(false);
    });

    it("takes notes that follow each other as a phrase", () => {
      expect(
        PhraseEdges.startsOnTail(false, "RightHand", [
          at(0, [note("RightHand", 60)]),
          at(0.25, [note("RightHand", 62)]),
        ]),
      ).toEqual(false);
    });
  });

  describe("endsOnPickup", () => {
    it("tells that short notes after a rest run up to the end", () => {
      expect(
        PhraseEdges.endsOnPickup(
          "RightHand",
          inThreeFour([
            at(0, [note("RightHand", 67)]),
            at(0.5, [lasting(0.125, "RightHand", 69)]),
            at(0.625, [lasting(0.125, "RightHand", 70)]),
          ]),
        ),
      ).toEqual(true);
    });

    it("tells that a short last note after a longer one leads on", () => {
      expect(
        PhraseEdges.endsOnPickup("RightHand", [
          at(0, [lasting(0.75, "RightHand", 64)]),
          at(0.75, [note("RightHand", 67)]),
        ]),
      ).toEqual(true);
    });

    it("takes a long last note after shorter ones as an ending", () => {
      expect(
        PhraseEdges.endsOnPickup("RightHand", [
          at(0, [note("RightHand", 64)]),
          at(0.25, [note("RightHand", 62)]),
          at(0.5, [lasting(0.5, "RightHand", 60)]),
        ]),
      ).toEqual(false);
    });

    it("takes a long note after a rest as an ending", () => {
      expect(
        PhraseEdges.endsOnPickup("RightHand", [
          at(0, [note("RightHand", 64)]),
          at(0.5, [lasting(0.5, "RightHand", 67)]),
        ]),
      ).toEqual(false);
    });

    it("takes a rest at the end as an ending", () => {
      expect(
        PhraseEdges.endsOnPickup("RightHand", [
          at(0, [note("RightHand", 64)]),
          at(0.5, [note("RightHand", 67)]),
        ]),
      ).toEqual(false);
    });
  });

  describe("endsMidRun", () => {
    it("tells that eighth notes run up to the end", () => {
      expect(
        PhraseEdges.endsMidRun(
          "RightHand",
          eighths([60, 62, 64, 65, 67, 65, 64, 62]),
        ),
      ).toEqual(true);
    });

    it("takes a long last note as an ending", () => {
      expect(
        PhraseEdges.endsMidRun("RightHand", [
          ...eighths([60, 62, 64, 65, 67, 65]).slice(0, 6),
          at(0.75, [note("RightHand", 60)]),
        ]),
      ).toEqual(false);
    });
  });

  describe("opensTiedIn", () => {
    it("tells that the hand's first note is held over from before", () => {
      expect(
        PhraseEdges.opensTiedIn("RightHand", [
          at(0, [tied("RightHand", 60)]),
          at(0.25, [note("RightHand", 62)]),
        ]),
      ).toEqual(true);
    });

    it("takes a struck first note as a start", () => {
      expect(
        PhraseEdges.opensTiedIn("RightHand", [
          at(0, [note("RightHand", 60)]),
          at(0.25, [note("RightHand", 62)]),
        ]),
      ).toEqual(false);
    });

    it("leaves out a note the other hand holds over", () => {
      expect(
        PhraseEdges.opensTiedIn("RightHand", [
          at(0, [tied("LeftHand", 48), note("RightHand", 60)]),
        ]),
      ).toEqual(false);
    });
  });

  describe("leadsOn", () => {
    it("tells that a line after the downbeat runs on by step into the hand's next measure", () => {
      expect(
        PhraseEdges.leadsOn(cMajor, "RightHand", endingOn(67), [
          at(1, [note("RightHand", 69)]),
        ]),
      ).toEqual(true);
    });

    it("takes a note the line leaves by a leap as an ending", () => {
      expect(
        PhraseEdges.leadsOn(cMajor, "RightHand", endingOn(67), [
          at(1, [note("RightHand", 72)]),
        ]),
      ).toEqual(false);
    });

    it("takes a note the line turns back from as an ending", () => {
      expect(
        PhraseEdges.leadsOn(cMajor, "RightHand", endingOn(67), [
          at(1, [note("RightHand", 65)]),
        ]),
      ).toEqual(false);
    });

    it("takes such a note as an ending when the hand rests after it", () => {
      expect(
        PhraseEdges.leadsOn(cMajor, "RightHand", endingOn(67), [
          at(1, [note("LeftHand", 48)]),
        ]),
      ).toEqual(false);
    });

    it("takes the tonic as an ending", () => {
      expect(
        PhraseEdges.leadsOn(
          cMajor,
          "RightHand",
          [
            at(0, [lasting(0.5, "RightHand", 69)]),
            at(0.5, [note("RightHand", 71)]),
            at(0.75, [note("RightHand", 72)]),
          ],
          [at(1, [note("RightHand", 74)])],
        ),
      ).toEqual(false);
    });

    it("takes a note struck on the downbeat as an ending", () => {
      expect(
        PhraseEdges.leadsOn(
          cMajor,
          "RightHand",
          [at(0, [lasting(1, "RightHand", 67)])],
          [at(1, [note("RightHand", 69)])],
        ),
      ).toEqual(false);
    });

    it("tells that a dynamic begins in the last measure", () => {
      expect(
        PhraseEdges.leadsOn(
          cMajor,
          "RightHand",
          [
            at(0, [lasting(1, "RightHand", 64)]),
            markingDynamic(at(1, [lasting(1, "RightHand", 60)])),
          ],
          [],
        ),
      ).toEqual(true);
    });

    it("takes a dynamic in a last measure that ends with a rest as no sign", () => {
      expect(
        PhraseEdges.leadsOn(
          cMajor,
          "RightHand",
          [
            at(0, [lasting(1, "RightHand", 64)]),
            markingDynamic(at(1, [lasting(0.5, "RightHand", 60)])),
          ],
          [],
        ),
      ).toEqual(false);
    });

    it("takes a dynamic in an earlier measure as no sign", () => {
      expect(
        PhraseEdges.leadsOn(
          cMajor,
          "RightHand",
          [
            markingDynamic(at(0, [lasting(1, "RightHand", 64)])),
            at(1, [lasting(1, "RightHand", 60)]),
          ],
          [],
        ),
      ).toEqual(false);
    });

    it("tells that the line holds one note through the measure before last and then sets off again", () => {
      expect(
        PhraseEdges.leadsOn(
          cMajor,
          "RightHand",
          [
            at(0, [lasting(1, "RightHand", 71)]),
            at(1, [note("RightHand", 72)]),
            at(1.25, [note("RightHand", 72)]),
            at(1.5, [lasting(0.5, "RightHand", 72)]),
          ],
          [],
        ),
      ).toEqual(true);
    });

    it("takes a note held through the last measure after another as an ending", () => {
      expect(
        PhraseEdges.leadsOn(
          cMajor,
          "RightHand",
          [
            at(0, [lasting(1, "RightHand", 71)]),
            at(1, [lasting(1, "RightHand", 72)]),
          ],
          [],
        ),
      ).toEqual(false);
    });

    it("takes a last note struck on the downbeat and tied past the end as an ending", () => {
      expect(
        PhraseEdges.leadsOn(
          cMajor,
          "RightHand",
          [
            at(0, [lasting(1, "RightHand", 64)]),
            at(1, [lasting(2, "RightHand", 67)]),
          ],
          [],
        ),
      ).toEqual(false);
    });

    it("tells that a last note struck after the downbeat is tied past the end", () => {
      expect(
        PhraseEdges.leadsOn(
          cMajor,
          "RightHand",
          [
            at(0, [lasting(0.5, "RightHand", 60)]),
            at(0.5, [lasting(1, "RightHand", 67)]),
          ],
          [],
        ),
      ).toEqual(true);
    });
  });
});

const cMajor = Key.fromSignature("Major", 0);

/** A measure of 4/4 whose last two quarter notes rise from F to the given note. */
function endingOn(midi: number): Step[] {
  return [
    at(0, [lasting(0.5, "RightHand", 64)]),
    at(0.5, [note("RightHand", 65)]),
    at(0.75, [note("RightHand", midi)]),
  ];
}

function markingDynamic(given: Step): Step {
  return { ...given, marksDynamic: true };
}

function at(timestamp: number, notes: readonly Note[]): Step {
  return step(Math.floor(timestamp * 4), timestamp, notes);
}

function inThreeFour(steps: readonly Step[]): Step[] {
  return steps.map((each) => inTime(3, 4, each));
}

function eighths(midis: readonly number[]): Step[] {
  return midis.map((midi, position) =>
    at(position * 0.125, [lasting(0.125, "RightHand", midi)]),
  );
}
