import * as Fixtures from "#state/fixtures.ts";
import * as Key from "#state/score/key.ts";
import type { Candidate } from "#state/sightReading/analysis.ts";
import { noVariants } from "#state/sightReading/analysis.ts";
import * as Pattern from "#state/sightReading/pattern.ts";
import * as Table from "#state/sightReading/pieceGradeTable.ts";

/**
 * Four measures of 4/4 in C major, with single notes at a slow pace and the given patterns.
 */
function plain(patternIds: readonly string[]): Candidate {
  return {
    segment: {
      firstMeasure: 0,
      lastMeasure: 3,
      hasPickup: false,
      rightRange: [60, 67],
      leftRange: undefined,
      longestLeap: 2,
      notesPerMeasure: 4,
      asWritten: { longestLeap: 2, notesPerMeasure: 4 },
      closure: 1,
      crossesSection: false,
      tiedIn: [],
      leadsOn: [],
    },
    patternIds,
    timeSignature: { beats: 4, beatType: 4 },
    fifths: 0,
    key: undefined,
    maxNotesRight: 1,
    maxNotesLeft: 0,
    tempoBpm: 100,
    pitchClasses: 0xfff,
    handParts: undefined,
    rightHand: Fixtures.handFit,
    leftHand: undefined,
    busiestHalfNote: 2,
    fingerprint: 0,
    longestIrregularTuplet: 0,
    variants: noVariants,
  };
}

const quarterNotes = plain(["quarter-notes"]);

function withNotesPerMeasure(notes: number, candidate: Candidate): Candidate {
  return {
    ...candidate,
    segment: { ...candidate.segment, notesPerMeasure: notes },
  };
}

describe("SightReading.PieceGradeTable", () => {
  describe("entries", () => {
    it("give a grade to every pattern of the catalog but the key patterns", () => {
      expect(
        Pattern.catalog
          .filter(
            (pattern) =>
              Pattern.keyOfPattern(pattern.id) === undefined &&
              !Table.entries.some((entry) => entry.patternId === pattern.id),
          )
          .map((pattern) => pattern.id),
      ).toEqual([]);
    });

    it("give a reason wherever a pattern's grade differs from its sight-reading level", () => {
      expect(
        Table.entries
          .filter(
            (entry) =>
              entry.reason === "" &&
              Pattern.byId(entry.patternId)?.level !== entry.grade,
          )
          .map((entry) => entry.patternId),
      ).toEqual([]);
    });

    it("keep the sight-reading level wherever the source is the sight-reading parameters", () => {
      expect(
        Table.entries
          .filter(
            (entry) =>
              entry.source === "SightReadingParameters" &&
              Pattern.byId(entry.patternId)?.level !== entry.grade,
          )
          .map((entry) => entry.patternId),
      ).toEqual([]);
    });

    it("give a reason wherever the source is the app's own judgment", () => {
      expect(
        Table.entries
          .filter(
            (entry) => entry.source === "OwnJudgment" && entry.reason === "",
          )
          .map((entry) => entry.patternId),
      ).toEqual([]);
    });

    it("count three-note chords for Grade 2", () => {
      expect(Table.ofPattern("three-part-chords")).toEqual(2);
    });

    it("count the patterns of the Initial level for Initial", () => {
      expect(
        Pattern.forLevel(0)
          .filter((pattern) => Pattern.keyOfPattern(pattern.id) === undefined)
          .filter((pattern) => Table.ofPattern(pattern.id) !== 0)
          .map((pattern) => pattern.id),
      ).toEqual([]);
    });

    it("count hands together for Initial", () => {
      expect(Table.ofPattern("hands-together")).toEqual(0);
    });
  });

  describe("sourceOf", () => {
    it("takes a key's grade from the scale requirements", () => {
      expect(Table.sourceOf({ kind: "InKey", value: [2, "Major"] })).toEqual(
        "ScaleRequirements",
      );
    });

    it("takes a pattern's source from its entry", () => {
      expect(
        Table.sourceOf({ kind: "PatternReason", value: "quarter-notes" }),
      ).toEqual("SightReadingParameters");
    });
  });

  describe("reasonFromId", () => {
    it("reads the id of irregular tuplets back", () => {
      expect(
        Table.reasonFromId(Table.reasonId({ kind: "IrregularTuplets" })),
      ).toEqual({ kind: "IrregularTuplets" });
    });
  });

  describe("ofKey", () => {
    it("counts C major for Initial", () => {
      expect(Table.ofKey(0, "Major")).toEqual([[0, "Major"], 0]);
    });

    it("counts A minor for Grade 1", () => {
      expect(Table.ofKey(0, "Minor")).toEqual([[0, "Minor"], 1]);
    });

    it("counts A major for Grade 2", () => {
      expect(Table.ofKey(3, "Major")).toEqual([[3, "Major"], 2]);
    });

    it("counts E major for Grade 3", () => {
      expect(Table.ofKey(4, "Major")).toEqual([[4, "Major"], 3]);
    });

    it("counts F-sharp major for Grade 4", () => {
      expect(Table.ofKey(6, "Major")).toEqual([[6, "Major"], 4]);
    });

    it("counts G-flat major as F-sharp major", () => {
      expect(Table.ofKey(-6, "Major")).toEqual([[-6, "Major"], 4]);
    });

    it("counts E-flat minor for Grade 5", () => {
      expect(Table.ofKey(-6, "Minor")).toEqual([[-6, "Minor"], 5]);
    });

    it("counts a key with seven sharps for Grade 5", () => {
      expect(Table.ofKey(7, "Minor")).toEqual([[7, "Minor"], 5]);
    });

    it("reads a signature whose mode is not known in the key of the lower grade", () => {
      expect(Table.ofKey(3, undefined)).toEqual([[3, "Major"], 2]);
    });

    it("reads one flat without a known mode as D minor", () => {
      expect(Table.ofKey(-1, undefined)).toEqual([[-1, "Minor"], 0]);
    });

    it("reads a church mode as either key of its signature", () => {
      expect(Table.ofKey(1, "Dorian")).toEqual([[1, "Major"], 1]);
    });
  });

  describe("ofCandidate", () => {
    it("gives the highest grade of a candidate's patterns", () => {
      expect(Table.ofCandidate(plain(["quarter-notes", "triplets"]))).toEqual(
        3,
      );
    });

    it("adds a grade when three demands reach the candidate's highest grade", () => {
      expect(
        Table.ofCandidate(plain(["triplets", "spread-chords", "time-9-8"])),
      ).toEqual(4);
    });

    it("gives Initial to a candidate of the Initial level in C major", () => {
      expect(Table.ofCandidate(quarterNotes)).toEqual(0);
    });

    it("counts the key of the candidate's mode", () => {
      expect(
        Table.ofCandidate({
          ...quarterNotes,
          fifths: 2,
          key: Key.fromSignature("Minor", 2),
        }),
      ).toEqual(3);
    });

    it("counts a key with five flats for Grade 5", () => {
      expect(Table.ofCandidate({ ...quarterNotes, fifths: -5 })).toEqual(5);
    });

    it("counts a key pattern for no grade of its own", () => {
      expect(
        Table.ofCandidate(plain(["quarter-notes", "key-d-flat-major"])),
      ).toEqual(0);
    });

    it("counts two-note chords in one hand for Grade 1", () => {
      expect(Table.ofCandidate({ ...quarterNotes, maxNotesLeft: 2 })).toEqual(
        1,
      );
    });

    it("counts nearly six notes a second for Grade 1", () => {
      expect(
        Table.ofCandidate(
          withNotesPerMeasure(14, { ...quarterNotes, tempoBpm: 100 }),
        ),
      ).toEqual(1);
    });

    it("does not add a grade when three demands reach Grade 1", () => {
      expect(
        Table.ofCandidate(
          withNotesPerMeasure(14, {
            ...quarterNotes,
            maxNotesLeft: 2,
            patternIds: ["pickup"],
          }),
        ),
      ).toEqual(1);
    });

    it("counts a two-beat time signature without a pattern of its own for Grade 1", () => {
      expect(
        Table.ofCandidate({
          ...quarterNotes,
          timeSignature: { beats: 2, beatType: 2 },
        }),
      ).toEqual(1);
    });

    it("counts four notes in one hand for Grade 3", () => {
      expect(Table.ofCandidate({ ...quarterNotes, maxNotesLeft: 4 })).toEqual(
        3,
      );
    });

    it("counts sixteen notes a second for Grade 6", () => {
      expect(
        Table.ofCandidate(
          withNotesPerMeasure(64, { ...quarterNotes, tempoBpm: 60 }),
        ),
      ).toEqual(6);
    });

    it("takes a written tempo above 160 as 160", () => {
      expect(
        Table.ofCandidate(
          withNotesPerMeasure(16, { ...quarterNotes, tempoBpm: 400 }),
        ),
      ).toEqual(4);
    });

    it("counts a leap of two octaves for Grade 5", () => {
      const segment = quarterNotes.segment;
      expect(
        Table.ofCandidate({
          ...quarterNotes,
          segment: { ...segment, longestLeap: 24 },
        }),
      ).toEqual(5);
    });

    it("counts an irregular tuplet of ten notes for Grade 7", () => {
      expect(
        Table.ofCandidate({ ...quarterNotes, longestIrregularTuplet: 10 }),
      ).toEqual(7);
    });

    it("counts an irregular tuplet of nine notes for no grade of its own", () => {
      expect(
        Table.ofCandidate({ ...quarterNotes, longestIrregularTuplet: 9 }),
      ).toEqual(0);
    });

    it("counts an unknown pattern as beyond the grades", () => {
      expect(Table.ofCandidate(plain(["no-such-pattern"]))).toEqual(
        Table.beyond,
      );
    });
  });
});
