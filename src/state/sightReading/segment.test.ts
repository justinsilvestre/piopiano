import * as D from "#core/decode.ts";
import {
  asPickup,
  type Bar,
  bar,
  chords,
  measuresOf,
  stepsOf,
  withBarline,
  withFifths,
  withRepeatEnd,
  withRepeatStart,
  withTime,
} from "#state/measureFixtures.ts";
import type { Step } from "#state/score/step.ts";
import * as Segment from "#state/sightReading/segment.ts";

describe("SightReading.Segment.candidates", () => {
  startTests();
  endTests();
  closureTests();
  restrictionTests();
  measurementTests();
  tiedInTests();
  sectionTests();
  edgeTests();

  it("cuts a twelve-measure piece into the expected four- and eight-measure candidates", () => {
    expect(spans([4, 8], twelveMeasures)).toEqual([
      [0, 3],
      [0, 7],
      [4, 7],
      [4, 11],
      [6, 9],
      [8, 11],
    ]);
  });
});

function repeat<T>(count: number, item: T): T[] {
  return Array.from({ length: count }, () => item);
}

function startTests() {
  describe("starts a candidate", () => {
    it("at the first measure", () => {
      expect(spans([4], repeat(4, running))).toEqual([[0, 3]]);
    });

    it("after a double bar", () => {
      expect(
        spans(
          [4],
          replaceAt(1, withBarline("Double", running), repeat(6, running)),
        ),
      ).toEqual([
        [0, 3],
        [2, 5],
      ]);
    });

    it("after the end of a repeat", () => {
      expect(
        spans([4], replaceAt(1, withRepeatEnd(running), repeat(6, running))),
      ).toEqual([
        [0, 3],
        [2, 5],
      ]);
    });

    it("at the start of a repeat", () => {
      expect(
        spans([4], replaceAt(2, withRepeatStart(running), repeat(6, running))),
      ).toEqual([
        [0, 3],
        [2, 5],
      ]);
    });

    it("after long notes in both hands", () => {
      expect(spans([4], replaceAt(1, held, repeat(6, running)))).toEqual([
        [0, 3],
        [2, 5],
      ]);
    });

    it("at a change of key signature", () => {
      expect(
        spans(
          [2],
          [...repeat(2, running), ...repeat(4, withFifths(1, running))],
        ).some(([first, last]) => first === 0 && last === 1),
      ).toBe(true);
    });

    it("on a four-measure grid when nothing else offers", () => {
      expect(spans([4], repeat(9, running))).toEqual([
        [0, 3],
        [4, 7],
      ]);
    });

    it("at a pickup measure, which does not count towards the length", () => {
      expect(spans([4], [pickup, ...repeat(4, running)])).toEqual([[0, 4]]);
    });

    it("that marks its pickup measure", () => {
      expect(
        candidatesOf([4], [pickup, ...repeat(4, running)]).map(
          (segment) => segment.hasPickup,
        ),
      ).toEqual([true]);
    });
  });
}

function endTests() {
  describe("ends a candidate", () => {
    it("only where its last measure closes", () => {
      expect(spans([3], repeat(5, running))).toEqual([]);
    });

    it("before a change of time signature", () => {
      expect(
        spans([2], [...repeat(2, running), ...repeat(4, threeFour)]),
      ).toEqual([
        [0, 1],
        [2, 3],
        [4, 5],
      ]);
    });

    it("after each of the allowed lengths", () => {
      expect(spans([8, 4], repeat(8, running))).toEqual([
        [0, 3],
        [0, 7],
        [4, 7],
      ]);
    });
  });
}

function closureTests() {
  describe("rates closure", () => {
    it("higher at the end of the piece than on the grid", () => {
      expect(
        isIncreasing(
          candidatesOf([4], repeat(8, running)).map(
            (segment) => segment.closure,
          ),
        ),
      ).toBe(true);
    });

    it("higher for long notes at the end than for the grid alone", () => {
      expect(
        closureOfFirst(replaceAt(3, held, repeat(8, running))),
      ).toBeGreaterThan(closureOfFirst(repeat(8, running)));
    });

    it("higher when the lower hand ends on the tonic", () => {
      expect(closureOfFirst(cadenceEndingOn(48))).toBeGreaterThan(
        closureOfFirst(cadenceEndingOn(50)),
      );
    });
  });
}

function restrictionTests() {
  describe("leaves out a candidate", () => {
    it("that crosses a change of time signature", () => {
      expect(
        spans([4], [...repeat(2, running), ...repeat(4, threeFour)]),
      ).toEqual([[2, 5]]);
    });

    it("that crosses a change of key signature", () => {
      expect(
        spans(
          [4],
          [...repeat(2, running), ...repeat(4, withFifths(1, running))],
        ),
      ).toEqual([[2, 5]]);
    });

    it("with a measure in which neither hand plays", () => {
      expect(spans([4], replaceAt(1, bar([]), repeat(4, running)))).toEqual([]);
    });
  });
}

function measurementTests() {
  describe("measures", () => {
    it("the range of the right hand", () => {
      expect(firstOf(leapingPiece)?.rightRange).toEqual([60, 72]);
    });

    it("the range of the left hand", () => {
      expect(firstOf(leapingPiece)?.leftRange).toEqual([41, 48]);
    });

    it("the longest leap within one hand", () => {
      expect(firstOf(leapingPiece)?.longestLeap).toBe(12);
    });

    it("the notes struck per measure", () => {
      expect(firstOf(leapingPiece)?.notesPerMeasure).toBe(8);
    });

    it("each written measure once when repeats play it again", () => {
      expect(
        Segment.candidates([4], measuresOf(leapingPiece), [
          ...stepsOf(leapingPiece),
          ...stepsOf(leapingPiece),
        ])[0]?.notesPerMeasure,
      ).toBe(8);
    });
  });
}

function tiedInTests() {
  describe("of a candidate that opens on a low note tied in from the measure before", () => {
    it("measures the longest leap with the tied note struck, as an excerpt plays it", () => {
      expect(tiedInCandidate()?.longestLeap).toBe(24);
    });

    it("measures the longest leap as written with the tied note held", () => {
      expect(tiedInCandidate()?.asWritten.longestLeap).toBe(2);
    });

    it("measures the notes per measure with the tied note struck", () => {
      expect(tiedInCandidate()?.notesPerMeasure).toBe(8);
    });

    it("measures the notes per measure as written with the tied note held", () => {
      expect(tiedInCandidate()?.asWritten.notesPerMeasure).toBe(7.75);
    });

    it("keeps the measurements as written when encoded and decoded", () => {
      const candidate = tiedInCandidate();
      const decoded =
        candidate && D.decodeValue(Segment.decoder, Segment.encode(candidate));
      expect(decoded && decoded.ok && decoded.value.asWritten).toEqual(
        candidate?.asWritten,
      );
    });

    it("but measures a candidate that opens on struck notes the same either way", () => {
      const segment = firstOf(leapingPiece);
      expect(
        segment !== undefined &&
          segment.asWritten.longestLeap === segment.longestLeap &&
          segment.asWritten.notesPerMeasure === segment.notesPerMeasure,
      ).toBe(true);
    });
  });
}

/** The candidate from the fifth measure of a piece whose fourth measure holds a low C into the fifth, under a melody far above it. */
function tiedInCandidate(): Segment.Segment | undefined {
  const bars = [
    ...repeat(3, running),
    chords([[[0, 4], [72], [24]]]),
    openingOnLowC,
    ...repeat(3, running),
  ];
  return Segment.candidates(
    [4],
    measuresOf(bars),
    tieLeftHandInto(4, stepsOf(bars)),
  ).find((segment) => segment.firstMeasure === 4);
}

const openingOnLowC: Bar = chords([
  [[0, 1], [64], [24]],
  [[1, 1], [65], [48]],
  [[2, 1], [67], [48]],
  [[3, 1], [65], [48]],
]);

/** Marks the left hand's notes at the first step of the measure at a position as tied from the measure before. */
function tieLeftHandInto(position: number, steps: readonly Step[]): Step[] {
  return steps.map((step) =>
    step.measureIndex === position && step.timestamp === step.measureStart
      ? {
          ...step,
          notes: step.notes.map((note) => ({
            ...note,
            tiedFromPrevious: note.hand === "LeftHand",
          })),
        }
      : step,
  );
}

const running: Bar = chords([
  [[0, 1], [64], [48]],
  [[1, 1], [65], [48]],
  [[2, 1], [67], [48]],
  [[3, 1], [65], [48]],
]);

const held: Bar = chords([
  [[0, 2], [64], [48]],
  [[2, 2], [60], [48]],
]);

const pickup: Bar = asPickup(1, bar([[0, [60]]]));

const threeFour: Bar = withTime(
  3,
  4,
  chords([
    [[0, 1], [64], [48]],
    [[1, 1], [65], [48]],
    [[2, 1], [67], [48]],
  ]),
);

const leapingPiece: Bar[] = [
  ...repeat(3, running),
  chords([
    [[0, 1], [60], [48]],
    [[1, 1], [72], [41]],
    [[2, 1], [67], [43]],
    [[3, 1], [64], [48]],
  ]),
];

/** Four measures of C major ending on a whole note, with the given note in the left hand. */
function cadenceEndingOn(lastBass: number): Bar[] {
  return [
    chords([
      [[0, 1], [60], [48]],
      [[1, 1], [64], [43]],
      [[2, 1], [67], [48]],
      [[3, 1], [64], [43]],
    ]),
    chords([
      [[0, 1], [65], [41]],
      [[1, 1], [69], [45]],
      [[2, 1], [72], [41]],
      [[3, 1], [69], [45]],
    ]),
    chords([
      [[0, 1], [67], [43]],
      [[1, 1], [71], [47]],
      [[2, 1], [74], [43]],
      [[3, 1], [71], [47]],
    ]),
    chords([[[0, 4], [72], [lastBass]]]),
  ];
}

const twelveMeasures: Bar[] = [
  ...repeat(3, running),
  held,
  running,
  withBarline("Double", running),
  ...repeat(3, running),
  held,
  running,
  running,
];

function candidatesOf(
  lengths: readonly number[],
  bars: readonly Bar[],
): Segment.Segment[] {
  return Segment.candidates(lengths, measuresOf(bars), stepsOf(bars));
}

function spans(
  lengths: readonly number[],
  bars: readonly Bar[],
): (readonly [number, number])[] {
  return candidatesOf(lengths, bars).map(
    (segment) => [segment.firstMeasure, segment.lastMeasure] as const,
  );
}

function firstOf(bars: readonly Bar[]): Segment.Segment | undefined {
  return candidatesOf([4], bars)[0];
}

function closureOfFirst(bars: readonly Bar[]): number {
  return firstOf(bars)?.closure ?? -1;
}

function isIncreasing(values: readonly number[]): boolean {
  return values
    .slice(1)
    .every((value, index) => (values[index] as number) < value);
}

function replaceAt(
  position: number,
  replacement: Bar,
  bars: readonly Bar[],
): Bar[] {
  return bars.map((given, index) => (index === position ? replacement : given));
}

function sectionTests() {
  describe("marks as crossing a section a candidate", () => {
    it("that carries on past a double bar", () => {
      expect(
        candidatesOf(
          [8],
          replaceAt(3, withBarline("Double", running), repeat(8, running)),
        ).map((segment) => segment.crossesSection),
      ).toEqual([true]);
    });

    it("that carries on past a repeat sign", () => {
      expect(
        candidatesOf(
          [8],
          replaceAt(4, withRepeatStart(running), repeat(8, running)),
        ).map((segment) => segment.crossesSection),
      ).toEqual([true]);
    });

    it("but not one that ends at a double bar", () => {
      expect(
        candidatesOf(
          [4],
          replaceAt(3, withBarline("Double", running), repeat(8, running)),
        ).map((segment) => segment.crossesSection),
      ).toEqual([false, false]);
    });

    it("nor one whose pickup comes before a repeat sign", () => {
      expect(
        candidatesOf(
          [4],
          [pickup, withRepeatStart(running), ...repeat(3, running)],
        ).map((segment) => segment.crossesSection),
      ).toEqual([false]);
    });
  });
}

function edgeTests() {
  describe("marks the hands of a candidate", () => {
    it("whose last note runs on into the next measure", () => {
      expect(
        candidatesOf(
          [4],
          repeat(
            8,
            bar([
              [0, [60]],
              [1, [62]],
              [2, [64]],
              [3, [62]],
            ]),
          ),
        )[0]?.leadsOn,
      ).toEqual(["RightHand"]);
    });

    it("but none at the end of the piece", () => {
      expect(candidatesOf([4], repeat(4, running))[0]?.leadsOn).toEqual([]);
    });

    it("and none whose first note is struck", () => {
      expect(candidatesOf([4], repeat(8, running))[0]?.tiedIn).toEqual([]);
    });
  });
}
