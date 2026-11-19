import { filterMap } from "#core/list.ts";
import * as DirectMeasurement from "#state/directMeasurement.ts";
import * as PartFixtures from "#state/partFixtures.ts";
import type { Hand } from "#state/score/hand.ts";
import type * as Key from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Step } from "#state/score/step.ts";
import * as Fingerprint from "#state/sightReading/fingerprint.ts";
import * as HandTexture from "#state/sightReading/handTexture.ts";
import * as IrregularTuplets from "#state/sightReading/irregularTuplets.ts";
import * as Measured from "#state/sightReading/measured.ts";
import * as Part from "#state/sightReading/part.ts";
import * as Pattern from "#state/sightReading/pattern.ts";

/**
 * Each measurement combined from the parts of a run's measures is checked against the same measurement of all the run's steps,
 * for every run of each fixture piece.
 */
describe("SightReading.Measured", () => {
  eachPiece(
    "patternIds",
    "finds the patterns of all the steps",
    (run) =>
      Measured.patternIds(Measured.key(measuredOf(run)), measuredOf(run)),
    (run) => Pattern.present(run.flat()),
  );
  eachPiece(
    "handParts",
    "finds the patterns of each hand's part alone",
    (run) => handPatternIdsIn(Measured.handParts(measuredOf(run))),
    handPatternIdsOf,
  );
  eachPiece(
    "key",
    "finds the key of all the notes",
    (run) => Measured.key(measuredOf(run)),
    (run) => KeyFinding.ofSteps(run.flat()),
  );
  eachPiece(
    "ofParts",
    "finds the right hand's range",
    (run) => measuredOf(run).rightRange,
    (run) => DirectMeasurement.rangeOf("RightHand", run.flat()),
  );
  eachPiece(
    "ofParts",
    "finds the left hand's range",
    (run) => measuredOf(run).leftRange,
    (run) => DirectMeasurement.rangeOf("LeftHand", run.flat()),
  );
  eachPiece(
    "longestLeap",
    "finds the longest leap of either hand",
    (run) => Measured.longestLeap(measuredOf(run)),
    (run) =>
      Math.max(
        DirectMeasurement.longestLeap("RightHand", run.flat()),
        DirectMeasurement.longestLeap("LeftHand", run.flat()),
      ),
  );
  eachPiece(
    "busiestHalfNote",
    "finds the busiest half note of both hands",
    (run) => Measured.busiestHalfNote(measuredOf(run)),
    (run) => HandTexture.busiestHalfNote(["RightHand", "LeftHand"], run.flat()),
  );
  eachPiece(
    "longestIrregularTuplet",
    "finds the longest irregular tuplet",
    (run) => Measured.longestIrregularTuplet(measuredOf(run)),
    (run) => IrregularTuplets.longest(run.flat()),
  );
  eachPiece(
    "mostHeld",
    "finds the most notes the right hand holds",
    (run) => Measured.mostHeld("RightHand", measuredOf(run)),
    (run) => DirectMeasurement.mostHeld("RightHand", run.flat()),
  );
  eachPiece(
    "mostHeld",
    "finds the most notes the left hand holds",
    (run) => Measured.mostHeld("LeftHand", measuredOf(run)),
    (run) => DirectMeasurement.mostHeld("LeftHand", run.flat()),
  );
  eachPiece(
    "fingerprint",
    "gives the fingerprint of the measures' prints",
    (run) => Measured.fingerprint(measuredOf(run)),
    (run) => Fingerprint.ofRun(run.map(Fingerprint.ofMeasure)),
  );
  handFitTests();
});

function eachPiece<A>(
  name: string,
  description: string,
  combined: (run: PartFixtures.Run) => A,
  direct: (run: PartFixtures.Run) => A,
) {
  describe(`${name} ${description}`, () => {
    for (const [pieceName, steps] of PartFixtures.pieces)
      it(`for every run of ${pieceName}`, () => {
        expect(PartFixtures.runs(steps).map(combined)).toEqual(
          PartFixtures.runs(steps).map(direct),
        );
      });
  });
}

function measuredOf(run: PartFixtures.Run): Measured.Measured {
  return Measured.ofParts(filterMap(Part.ofSteps, run));
}

type HandPatternIds = Readonly<{
  right: readonly string[];
  left: readonly string[];
}>;

function handPatternIdsIn(
  parts: Measured.HandParts | undefined,
): HandPatternIds | undefined {
  return parts === undefined
    ? undefined
    : { right: parts.right.patternIds, left: parts.left.patternIds };
}

function handPatternIdsOf(run: PartFixtures.Run): HandPatternIds | undefined {
  const steps = run.flat();
  if (
    DirectMeasurement.rangeOf("RightHand", steps) !== undefined &&
    DirectMeasurement.rangeOf("LeftHand", steps) !== undefined
  )
    return {
      right: Pattern.presentWithin(
        KeyFinding.ofSteps(steps),
        inHand("RightHand", steps),
      ),
      left: Pattern.presentWithin(
        KeyFinding.ofSteps(steps),
        inHand("LeftHand", steps),
      ),
    };
  return undefined;
}

function inHand(hand: Hand, steps: readonly Step[]): Step[] {
  return steps.map((step) => ({
    ...step,
    notes: step.notes.filter((note) => note.hand === hand),
    rests: step.rests.filter((rest) => rest.hand === hand),
  }));
}

function handFitTests() {
  describe("handFit", () => {
    const settings = [
      [
        { notesPerMeasure: 3.5, hasPickup: false, tiedIn: [], leadsOn: [] },
        "without a pickup",
      ],
      [
        {
          notesPerMeasure: 3.5,
          hasPickup: true,
          tiedIn: ["LeftHand"],
          leadsOn: ["RightHand"],
        },
        "with a pickup and edges",
      ],
    ] satisfies [DirectMeasurement.Setting, string][];
    for (const [setting, settingName] of settings)
      for (const hand of ["RightHand", "LeftHand"] satisfies Hand[])
        eachPiece(
          `${settingName}, ${hand}`,
          "gives the hand's measurements of all the steps",
          (run) => Measured.handFit(setting, keyOf(run), hand, measuredOf(run)),
          (run) =>
            DirectMeasurement.handFit(setting, keyOf(run), hand, run.flat()),
        );
  });
}

function keyOf(run: PartFixtures.Run): Key.Key | undefined {
  return KeyFinding.ofSteps(run.flat());
}
