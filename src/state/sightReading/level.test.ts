import { sort } from "#core/compare.ts";
import { unique } from "#core/list.ts";
import * as Fixtures from "#state/fixtures.ts";
import type { Mode } from "#state/score/keySignature.ts";
import type { Fit, HandFit } from "#state/sightReading/level.ts";
import * as Level from "#state/sightReading/level.ts";

describe("SightReading.Level", () => {
  keyTests();
  fitTests();
  tempoTests();
  limitTests();
  densityTests();
  plainHandsTests();
  phraseTests();
  initialTests();

  it("all lists the Initial level and then Levels 1 to 8", () => {
    expect(Level.all).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("name calls the first level Initial", () => {
    expect(Level.name(Level.first)).toEqual("Initial");
  });

  it("name calls another level by its number", () => {
    expect(Level.name(3)).toEqual("Level 3");
  });

  it("description gives each level its own line", () => {
    expect(unique(Level.all.map(Level.description)).length).toEqual(9);
  });

  it("patternIds lists the patterns a level introduces", () => {
    expect(Level.patternIds(2)).toEqual([
      "key-d-major",
      "key-e-minor",
      "key-g-minor",
      "whole-notes",
      "dotted-quarter-eighth",
      "ties",
      "hands-together",
    ]);
  });

  it("patternIds leaves out the patterns left out of practice", () => {
    expect(Level.patternIds(1).includes("accents")).toEqual(false);
  });
});

function keyTests() {
  describe("bounds allows the keys of the table", () => {
    it("at the Initial level", () => {
      expect(keysAt(0)).toEqual(
        sort([
          [0, "major"],
          [-1, "minor"],
        ]),
      );
    });

    it("at Level 1", () => {
      expect(keysAt(1)).toEqual(
        sort([
          [0, "major"],
          [1, "major"],
          [-1, "major"],
          [0, "minor"],
          [-1, "minor"],
        ]),
      );
    });

    it("at Level 3", () => {
      expect(keysAt(3)).toEqual(sort(levelThreeKeys));
    });

    it("at Level 5", () => {
      expect(keysAt(5)).toEqual(
        sort([
          ...levelThreeKeys,
          [4, "major"],
          [-4, "major"],
          [3, "minor"],
          [-3, "minor"],
        ]),
      );
    });

    it("at Level 8", () => {
      expect(keysAt(8)).toEqual(
        sort([
          ...levelThreeKeys,
          [4, "major"],
          [-4, "major"],
          [3, "minor"],
          [-3, "minor"],
          [4, "minor"],
          [-4, "minor"],
          [5, "major"],
          [-5, "major"],
        ]),
      );
    });
  });
}

const levelThreeKeys = [
  [0, "major"],
  [1, "major"],
  [-1, "major"],
  [0, "minor"],
  [-1, "minor"],
  [2, "major"],
  [1, "minor"],
  [-2, "minor"],
  [3, "major"],
  [-2, "major"],
  [-3, "major"],
  [2, "minor"],
] satisfies readonly (readonly [number, string])[];

function keysAt(level: number): [number, string][] {
  return sort(
    Level.bounds(level).keys.map(([fifths, mode]): [number, string] => [
      fifths,
      mode === "Minor" ? "minor" : "major",
    ]),
  );
}

function fitTests() {
  describe("fits", () => {
    it("takes four measures of 4/4 in C at Level 1", () => {
      expect(
        Level.fits(1, ["key-c-major", "time-4-4", "quarter-notes"], plain),
      ).toEqual(true);
    });

    it("refuses a dotted quarter at Level 1", () => {
      expect(Level.fits(1, ["dotted-quarter-eighth"], plain)).toEqual(false);
    });

    it("takes a dotted quarter at Level 2", () => {
      expect(Level.fits(2, ["dotted-quarter-eighth"], plain)).toEqual(true);
    });

    it("takes 3/8 at Level 3", () => {
      expect(Level.fits(3, ["time-3-8"], inThreeEight)).toEqual(true);
    });

    it("refuses 3/8 at Level 2", () => {
      expect(Level.fits(2, ["time-3-8"], inThreeEight)).toEqual(false);
    });

    it("refuses an unknown pattern id", () => {
      expect(Level.fits(8, ["kazoo-solo"], plain)).toEqual(false);
    });

    it("accepts four measures of 2/4 at Level 1", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          timeSignature: { beats: 2, beatType: 4 },
        }),
      ).toEqual(true);
    });

    it("accepts eight measures of 2/4 at Level 1", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          timeSignature: { beats: 2, beatType: 4 },
          measures: 8,
        }),
      ).toEqual(true);
    });

    it("refuses six measures of 2/4 at Level 1", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          timeSignature: { beats: 2, beatType: 4 },
          measures: 6,
        }),
      ).toEqual(false);
    });

    it("refuses eight measures of 3/4 at Level 1", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          timeSignature: { beats: 3, beatType: 4 },
          measures: 8,
        }),
      ).toEqual(false);
    });

    it("refuses two notes in one hand at Level 2", () => {
      expect(Level.fits(2, [], { ...plain, maxNotesPerHand: 2 })).toEqual(
        false,
      );
    });

    it("refuses a key the level does not allow", () => {
      expect(Level.fits(1, [], { ...plain, fifths: 2 })).toEqual(false);
    });
  });
}

/** A hand playing quarter notes within a fifth. */
const tune: HandFit = Fixtures.handFit;

const plain: Fit = {
  measures: 4,
  timeSignature: { beats: 4, beatType: 4 },
  fifths: 0,
  mode: undefined,
  maxNotesPerHand: 1,
  tempoBpm: 72,
  hands: [tune],
  ranges: [[60, 67]],
  busiestHalfNote: 4,
  closure: 0.1,
};

/** A tune in C major from middle C up to the G above. */
const inC: Fit = { ...plain, mode: "Major" };

const inThreeEight: Fit = {
  ...plain,
  timeSignature: { beats: 3, beatType: 8 },
};

function tempoTests() {
  describe("tempoFor", () => {
    it("caps a fast written tempo at the top of the level's band", () => {
      expect(Level.tempoFor(1, 120)).toEqual(72);
    });

    it("keeps a written tempo slower than the band", () => {
      expect(Level.tempoFor(1, 50)).toEqual(50);
    });

    it("keeps the written tempo at Level 8", () => {
      expect(Level.tempoFor(8, 200)).toEqual(200);
    });
  });
}

function limitTests() {
  describe("fits, for the music in each hand,", () => {
    it("takes a key signature whose mode is not found when the level allows it in both modes", () => {
      expect(Level.fits(2, [], { ...plain, fifths: 1 })).toEqual(true);
    });

    it("refuses a key signature whose mode is not found when the level allows it only in one mode", () => {
      expect(Level.fits(2, [], { ...plain, fifths: 2 })).toEqual(false);
    });

    it("takes a key signature the level allows in the mode found", () => {
      expect(Level.fits(2, [], { ...plain, fifths: 2, mode: "Major" })).toEqual(
        true,
      );
    });

    it("refuses a hand that spans more than an octave at Level 3", () => {
      expect(
        Level.fits(3, [], { ...plain, hands: [{ ...tune, span: 14 }] }),
      ).toEqual(false);
    });

    it("takes a hand that spans more than an octave at Level 4", () => {
      expect(
        Level.fits(4, [], {
          ...plain,
          measures: 8,
          hands: [{ ...tune, span: 14 }],
        }),
      ).toEqual(true);
    });

    it("refuses a leap of more than an octave at Level 3", () => {
      expect(
        Level.fits(3, [], { ...plain, hands: [{ ...tune, longestLeap: 14 }] }),
      ).toEqual(false);
    });

    it("refuses three leger lines at Level 3", () => {
      expect(
        Level.fits(3, [], { ...plain, hands: [{ ...tune, legerLines: 3 }] }),
      ).toEqual(false);
    });

    it("refuses sixteen notes a measure at Level 3's fastest tempo", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          tempoBpm: 120,
          hands: [{ ...tune, notesPerMeasure: 16 }],
        }),
      ).toEqual(false);
    });

    it("takes sixteen notes a measure at a slow written tempo", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          tempoBpm: 60,
          hands: [{ ...tune, notesPerMeasure: 16 }],
        }),
      ).toEqual(true);
    });

    it("refuses a hand out of its usual clef at Level 3", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          hands: [{ ...tune, isInUsualClef: false }],
        }),
      ).toEqual(false);
    });

    it("takes a hand out of its usual clef at Level 4", () => {
      expect(
        Level.fits(4, [], {
          ...plain,
          measures: 8,
          hands: [{ ...tune, isInUsualClef: false }],
        }),
      ).toEqual(true);
    });

    it("refuses music in which no hand plays four different pitches", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          hands: [{ ...tune, distinctPitches: 3 }],
        }),
      ).toEqual(false);
    });

    it("refuses music in which every hand plays only a few long notes", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          hands: [{ ...tune, notesPerMeasure: 1 }],
        }),
      ).toEqual(false);
    });

    it("refuses music in which every hand repeats two measures", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          hands: [{ ...tune, repeatedMeasures: 2 }],
        }),
      ).toEqual(false);
    });

    it("takes an accompanying figure under a hand that carries a tune", () => {
      expect(
        Level.fits(2, [], {
          ...plain,
          hands: [tune, { ...tune, distinctPitches: 3, repeatedMeasures: 3 }],
        }),
      ).toEqual(true);
    });
  });
}

function densityTests() {
  describe("fits, for the busiest stretch and the quickest notes,", () => {
    it("refuses a hand that strikes eight times within a half note at Level 3's fastest tempo", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          tempoBpm: 88,
          hands: [{ ...tune, busiestHalfNote: 8 }],
        }),
      ).toEqual(false);
    });

    it("takes a hand that strikes eight times within a half note at a slow written tempo", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          tempoBpm: 60,
          hands: [{ ...tune, busiestHalfNote: 8 }],
        }),
      ).toEqual(true);
    });

    it("refuses both hands striking twelve times within a half note at Level 3", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          tempoBpm: 72,
          busiestHalfNote: 12,
          hands: [tune, tune],
        }),
      ).toEqual(false);
    });

    it("refuses sixteenth notes at Level 2", () => {
      expect(
        Level.fits(2, [], {
          ...plain,
          hands: [{ ...tune, shortestValue: 0.0625 }],
        }),
      ).toEqual(false);
    });

    it("takes sixteenth notes at Level 3", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          hands: [{ ...tune, shortestValue: 0.0625 }],
        }),
      ).toEqual(true);
    });

    it("refuses thirty-second notes at Level 7", () => {
      expect(
        Level.fits(7, [], {
          ...plain,
          measures: 16,
          hands: [{ ...tune, shortestValue: 0.03125 }],
        }),
      ).toEqual(false);
    });

    it("takes thirty-second notes at Level 8", () => {
      expect(
        Level.fits(8, [], {
          ...plain,
          measures: 20,
          hands: [{ ...tune, shortestValue: 0.03125 }],
        }),
      ).toEqual(true);
    });
  });
}

function plainHandsTests() {
  describe("fits, for plain hands,", () => {
    it("refuses hands that take turns off the beat at Level 3", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          hands: [{ ...tune, offBeatAlone: 0.8 }, tune],
        }),
      ).toEqual(false);
    });

    it("takes one hand whose notes fall off the beat at Level 3", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          hands: [{ ...tune, offBeatAlone: 0.8 }],
        }),
      ).toEqual(true);
    });

    it("refuses a hand that holds a note while it moves on at Level 3", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          hands: [{ ...tune, movesWhileHolding: 1 }],
        }),
      ).toEqual(false);
    });

    it("takes a hand that holds a note while it moves on at Level 4", () => {
      expect(
        Level.fits(4, [], {
          ...plain,
          measures: 8,
          hands: [{ ...tune, movesWhileHolding: 1 }],
        }),
      ).toEqual(true);
    });

    it("refuses music that rests on two of four downbeats in every hand at Level 1", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          hands: [{ ...tune, silentDownbeats: 2 }],
        }),
      ).toEqual(false);
    });

    it("takes music that rests on one of four downbeats at Level 1", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          hands: [{ ...tune, silentDownbeats: 1 }],
        }),
      ).toEqual(true);
    });

    it("takes music in which another hand plays on the downbeats at Level 2", () => {
      expect(
        Level.fits(2, [], {
          ...plain,
          hands: [{ ...tune, silentDownbeats: 4 }, tune],
        }),
      ).toEqual(true);
    });

    it("refuses music that ends on a note from outside the key at Level 1", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          hands: [{ ...tune, endsOnChromatic: true }],
        }),
      ).toEqual(false);
    });

    it("refuses a lowest hand that ends on the leading note at Level 2", () => {
      expect(
        Level.fits(2, [], {
          ...plain,
          hands: [tune, { ...tune, endsOnLeadingNote: true }],
        }),
      ).toEqual(false);
    });

    it("takes a lowest hand that ends on the leading note where a phrase ends at Level 2", () => {
      expect(
        Level.fits(2, [], {
          ...plain,
          closure: 0.4,
          hands: [tune, { ...tune, endsOnLeadingNote: true }],
        }),
      ).toEqual(true);
    });

    it("takes a tune over a lower hand that ends on the leading note at Level 2", () => {
      expect(
        Level.fits(2, [], {
          ...plain,
          hands: [{ ...tune, endsOnLeadingNote: true }, tune],
        }),
      ).toEqual(true);
    });

    it("refuses a tune that rests for a third of the excerpt", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          hands: [{ ...tune, restShare: 0.34 }],
        }),
      ).toEqual(false);
    });
  });
}

function phraseTests() {
  describe("fits, for where the melody starts and ends,", () => {
    it("refuses a melody that starts after more than half a measure of rest at Level 3", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          hands: [{ ...tune, leadingRest: 0.75 }],
        }),
      ).toEqual(false);
    });

    it("refuses a melody that starts on the end of the phrase before at Level 3", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          hands: [{ ...tune, startsOnTail: true }],
        }),
      ).toEqual(false);
    });

    it("refuses a melody that ends on notes leading into the next phrase at Level 1", () => {
      expect(
        Level.fits(1, [], {
          ...plain,
          hands: [{ ...tune, endsOnPickup: true }],
        }),
      ).toEqual(false);
    });

    it("refuses a melody that ends in the middle of a run at Level 2", () => {
      expect(
        Level.fits(2, [], {
          ...plain,
          hands: [{ ...tune, endsMidRun: true }, accompaniment],
        }),
      ).toEqual(false);
    });

    it("takes an accompaniment that ends in the middle of a run at Level 2", () => {
      expect(
        Level.fits(2, [], {
          ...plain,
          hands: [tune, { ...accompaniment, endsMidRun: true }],
        }),
      ).toEqual(true);
    });

    it("takes a melody that ends in the middle of a run at Level 4", () => {
      expect(
        Level.fits(4, [], {
          ...plain,
          measures: 8,
          hands: [{ ...tune, endsMidRun: true }],
        }),
      ).toEqual(true);
    });

    it("refuses a melody that plays one figure in three of four measures at Level 2", () => {
      expect(
        Level.fits(2, [], {
          ...plain,
          hands: [{ ...tune, commonestFigure: 3 }],
        }),
      ).toEqual(false);
    });

    it("takes a melody that plays one figure in three of four measures at Level 3", () => {
      expect(
        Level.fits(3, [], {
          ...plain,
          hands: [{ ...tune, commonestFigure: 3 }],
        }),
      ).toEqual(true);
    });
  });
}

/** A hand that mostly leaps, as a bass line or a broken chord does. */
const accompaniment: HandFit = { ...tune, stepwiseShare: 0.2 };

function initialTests() {
  describe("at the Initial level", () => {
    it("bounds are Level 1's apart from keys, time signatures, and the key-note position", () => {
      const levelOne = Level.bounds(1);
      expect(Level.bounds(0)).toEqual({
        ...levelOne,
        keys: Level.bounds(0).keys,
        timeSignatures: Level.bounds(0).timeSignatures,
        needsKeyNotePosition: true,
      });
    });

    it("bounds keep Level 1's span", () => {
      expect(Level.bounds(0).maxSpan).toEqual(7);
    });

    it("bounds keep Level 1's leap", () => {
      expect(Level.bounds(0).maxLeap).toEqual(7);
    });

    it("bounds allow no leger lines", () => {
      expect(Level.bounds(0).maxLegerLines).toEqual(0);
    });

    it("bounds keep Level 1's speed", () => {
      expect(Level.bounds(0).maxNotesPerSecond).toBeCloseTo(3, 9);
    });

    it("bounds keep Level 1's busiest stretch", () => {
      expect(Level.bounds(0).maxPeakPerSecond).toBeCloseTo(4, 9);
    });

    it("bounds keep Level 1's busiest stretch for both hands", () => {
      expect(Level.bounds(0).maxPeakBothHandsPerSecond).toBeCloseTo(4.5, 9);
    });

    it("bounds keep Level 1's tempo band", () => {
      expect(Level.bounds(0).tempoBand).toEqual([60, 72]);
    });

    it("bounds keep Level 1's timing tolerance", () => {
      expect(Level.bounds(0).timingToleranceBeats).toBeCloseTo(0.5, 9);
    });

    it("bounds keep Level 1's look time", () => {
      expect(Level.bounds(0).lookTimeSeconds).toEqual(30);
    });

    it("bounds keep eighth notes as the shortest value", () => {
      expect(Level.bounds(0).shortestValue).toBeCloseTo(0.125, 9);
    });

    it("bounds allow one note at a time in each hand", () => {
      expect(Level.bounds(0).maxNotesPerHand).toEqual(1);
    });

    it("bounds ask for usual clefs, plain hands, and a varied melody", () => {
      expect([
        Level.bounds(0).needsUsualClefs,
        Level.bounds(0).needsPlainHands,
        Level.bounds(0).needsVariedMelody,
      ]).toEqual([true, true, true]);
    });

    it("bounds allow only 2/4 and 4/4", () => {
      expect(Level.bounds(0).timeSignatures).toEqual([
        { beats: 2, beatType: 4 },
        { beats: 4, beatType: 4 },
      ]);
    });

    it("bounds take four or eight measures", () => {
      expect(Level.bounds(0).lengths).toEqual([4, 8]);
    });

    it("newKeys gives C major and D minor", () => {
      expect(Level.newKeys(0)).toEqual([
        [0, "Major"],
        [-1, "Minor"],
      ] satisfies [number, Mode][]);
    });

    it("newKeys at Level 1 gives G and F major and A minor", () => {
      expect(Level.newKeys(1)).toEqual([
        [1, "Major"],
        [-1, "Major"],
        [0, "Minor"],
      ] satisfies [number, Mode][]);
    });

    it("fits refuses a hand that reaches the sixth above the key note", () => {
      expect(Level.fits(0, [], { ...inC, ranges: [[60, 69]] })).toEqual(false);
    });

    it("fits refuses music when one of two hands leaves the position", () => {
      expect(
        Level.fits(0, [], {
          ...inC,
          hands: [tune, tune],
          ranges: [
            [60, 67],
            [52, 59],
          ],
        }),
      ).toEqual(false);
    });

    it("fits takes two hands each in the position, an octave or more apart", () => {
      expect(
        Level.fits(0, [], {
          ...inC,
          hands: [tune, tune],
          ranges: [
            [60, 67],
            [48, 55],
          ],
        }),
      ).toEqual(true);
    });

    it("fits refuses D minor music in C major's position", () => {
      expect(
        Level.fits(0, [], {
          ...inC,
          fifths: -1,
          mode: "Minor",
          ranges: [[60, 67]],
        }),
      ).toEqual(false);
    });

    it("fits refuses A minor", () => {
      expect(
        Level.fits(0, [], { ...inC, mode: "Minor", ranges: [[57, 64]] }),
      ).toEqual(false);
    });

    it("bounds do not ask for the key-note position at Level 1", () => {
      expect(Level.bounds(1).needsKeyNotePosition).toEqual(false);
    });

    it("fits takes four measures of 4/4 in C major from the key note up to the fifth", () => {
      expect(
        Level.fits(0, ["key-c-major", "time-4-4", "quarter-notes"], inC),
      ).toEqual(true);
    });

    it("fits takes the position from the key note an octave higher", () => {
      expect(Level.fits(0, [], { ...inC, ranges: [[72, 79]] })).toEqual(true);
    });

    it("fits takes a hand that plays only part of the position", () => {
      expect(Level.fits(0, [], { ...inC, ranges: [[62, 65]] })).toEqual(true);
    });

    it("fits refuses a hand in another five-finger position", () => {
      expect(Level.fits(0, [], { ...inC, ranges: [[62, 69]] })).toEqual(false);
    });

    it("fits refuses a hand that reaches below the key note", () => {
      expect(Level.fits(0, [], { ...inC, ranges: [[59, 64]] })).toEqual(false);
    });

    it("fits takes a tune of three different pitches", () => {
      expect(
        Level.fits(0, [], {
          ...inC,
          hands: [{ ...tune, distinctPitches: 3 }],
        }),
      ).toEqual(true);
    });

    it("fits refuses a tune of two different pitches", () => {
      expect(
        Level.fits(0, [], {
          ...inC,
          hands: [{ ...tune, distinctPitches: 2 }],
        }),
      ).toEqual(false);
    });

    it("fits takes D minor from D up to A", () => {
      expect(
        Level.fits(0, [], {
          ...inC,
          fifths: -1,
          mode: "Minor",
          ranges: [[50, 57]],
        }),
      ).toEqual(true);
    });

    it("fits refuses an excerpt whose key is not found", () => {
      expect(Level.fits(0, [], plain)).toEqual(false);
    });

    it("fits refuses G major", () => {
      expect(
        Level.fits(0, [], { ...inC, fifths: 1, ranges: [[67, 74]] }),
      ).toEqual(false);
    });

    it("fits refuses 3/4", () => {
      expect(
        Level.fits(0, [], {
          ...inC,
          timeSignature: { beats: 3, beatType: 4 },
        }),
      ).toEqual(false);
    });

    it("fits takes eight measures of 2/4", () => {
      expect(
        Level.fits(0, [], {
          ...inC,
          timeSignature: { beats: 2, beatType: 4 },
          measures: 8,
        }),
      ).toEqual(true);
    });

    it("fits refuses a pattern introduced at Level 1", () => {
      expect(Level.fits(0, ["dotted-half-notes"], inC)).toEqual(false);
    });

    it("fits at Level 1 takes a hand in another five-finger position", () => {
      expect(Level.fits(1, [], { ...inC, ranges: [[62, 69]] })).toEqual(true);
    });

    it("fits at Level 1 takes 3/4", () => {
      expect(
        Level.fits(1, [], {
          ...inC,
          timeSignature: { beats: 3, beatType: 4 },
        }),
      ).toEqual(true);
    });

    it("tempoFor keeps to Level 1's band", () => {
      expect(Level.tempoFor(0, 120)).toEqual(72);
    });

    it("patternIds lists the patterns met first", () => {
      expect(Level.patternIds(0)).toEqual([
        "key-c-major",
        "key-d-minor",
        "time-4-4",
        "time-2-4",
        "half-notes",
        "quarter-notes",
        "eighth-notes",
      ]);
    });
  });
}
