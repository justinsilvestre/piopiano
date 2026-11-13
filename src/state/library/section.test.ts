import { z } from "zod";
import { ok } from "#core/result.ts";
import { maybe, parse, parseJson } from "#core/schema.ts";
import * as Section from "#state/library/section.ts";

const section: Section.Section = {
  id: "s",
  pieceId: "p",
  name: "A",
  startMeasure: 1,
  endMeasure: 4,
  chosenKey: undefined,
  createdAt: 7,
  updatedAt: 7,
};

const storedBeforeKeys =
  '{"id": "s", "pieceId": "p", "name": "A", "startMeasure": 1, "endMeasure": 4, "createdAt": 7}';

describe("Library.Section", () => {
  describe("wholePiece", () => {
    it("starts at the score's first measure, such as a pickup numbered 0", () => {
      expect(Section.wholePiece("p", 0, 105).startMeasure).toEqual(0);
    });
  });

  describe("divide", () => {
    it("starts a new range at each division", () => {
      expect(Section.divide(1, 12, [5, 9])).toEqual([
        [1, 4],
        [5, 8],
        [9, 12],
      ]);
    });

    it("accepts divisions in any order", () => {
      expect(Section.divide(1, 12, [9, 5])).toEqual([
        [1, 4],
        [5, 8],
        [9, 12],
      ]);
    });

    it("ignores divisions outside the range or at its start", () => {
      expect(Section.divide(5, 12, [2, 5, 13, 8])).toEqual([
        [5, 7],
        [8, 12],
      ]);
    });

    it("ignores repeated divisions", () => {
      expect(Section.divide(1, 4, [3, 3])).toEqual([
        [1, 2],
        [3, 4],
      ]);
    });

    it("keeps a single-measure range at the end", () => {
      expect(Section.divide(1, 4, [4])).toEqual([
        [1, 3],
        [4, 4],
      ]);
    });
  });

  describe("containing", () => {
    it("lists the sections that include a measure, shortest first", () => {
      expect(
        Section.containing(6, [
          { ...section, id: "long", startMeasure: 1, endMeasure: 12 },
          { ...section, id: "short", startMeasure: 5, endMeasure: 8 },
          { ...section, id: "elsewhere", startMeasure: 9, endMeasure: 12 },
        ]).map((found) => found.id),
      ).toEqual(["short", "long"]);
    });

    it("includes sections that start or end at the measure", () => {
      expect(
        Section.containing(4, [
          { ...section, id: "ending", startMeasure: 1, endMeasure: 4 },
          { ...section, id: "starting", startMeasure: 4, endMeasure: 9 },
        ]).map((found) => found.id),
      ).toEqual(["ending", "starting"]);
    });
  });

  describe("rangeName", () => {
    it("names a range by its first and last measure", () => {
      expect(Section.rangeName(5, 12)).toEqual("Measures 5–12");
    });

    it("names a single measure on its own", () => {
      expect(Section.rangeName(7, 7)).toEqual("Measure 7");
    });
  });

  describe("decoder", () => {
    it("treats a section stored without a change time as last changed when it was created", () => {
      expect(
        parseJson(
          Section.schema.transform((decoded) => decoded.updatedAt),
          storedBeforeKeys,
        ),
      ).toEqual(ok(7));
    });

    it("reads a section stored before keys could be chosen as having no chosen key", () => {
      expect(parseJson(Section.schema, storedBeforeKeys)).toEqual(ok(section));
    });

    it("reads back a chosen key", () => {
      const chosen: Section.Section = {
        ...section,
        chosenKey: {
          kind: "ChoseKey",
          tonic: { letter: "B", alteration: -1 },
          mode: "Major",
        },
      };
      expect(parse(Section.schema, Section.encode(chosen))).toEqual(ok(chosen));
    });
  });

  describe("encode", () => {
    it("leaves out the chosen key when there is none", () => {
      expect(
        parse(
          maybe(
            z
              .object({ chosenKey: z.unknown() })
              .transform((record) => record.chosenKey),
          ),
          Section.encode(section),
        ),
      ).toEqual(ok(undefined));
    });
  });
});
