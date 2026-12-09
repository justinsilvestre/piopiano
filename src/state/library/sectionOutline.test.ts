import type { Section } from "#state/library/section.ts";
import * as SectionOutline from "#state/library/sectionOutline.ts";

function section(id: string, start: number, end: number): Section {
  return {
    id,
    pieceId: "p",
    name: id,
    startMeasure: start,
    endMeasure: end,
    chosenKey: undefined,
    createdAt: 0,
    updatedAt: 0,
  };
}

const whole = section("p", 1, 32);

const sections = [
  section("middle", 17, 24),
  section("first", 1, 16),
  section("opening", 1, 8),
  section("second", 17, 32),
  section("nine", 9, 16),
  section("bridge", 14, 18),
];

const rows = SectionOutline.rows(SectionOutline.build(whole, sections)).map(
  (row) => [row.section.id, row.depth],
);

describe("Library.SectionOutline", () => {
  describe("rows", () => {
    it("lists each section under the smallest section containing it, in order of their measures", () => {
      expect(rows).toEqual([
        ["p", 0],
        ["first", 1],
        ["opening", 2],
        ["nine", 2],
        ["bridge", 1],
        ["second", 1],
        ["middle", 2],
      ]);
    });

    it("keeps two sections with the same measures at the same level", () => {
      expect(
        SectionOutline.rows(
          SectionOutline.build(whole, [section("a", 1, 8), section("b", 1, 8)]),
        ).map((row) => row.depth),
      ).toEqual([0, 1, 1]);
    });
  });

  describe("next", () => {
    it("gives the next section at the same level", () => {
      expect(
        SectionOutline.next("opening", SectionOutline.build(whole, sections))
          ?.id,
      ).toEqual("nine");
    });

    it("gives the section it lies within after the last one at its level", () => {
      expect(
        SectionOutline.next("nine", SectionOutline.build(whole, sections))?.id,
      ).toEqual("first");
    });

    it("gives the whole piece after the last top-level section", () => {
      expect(
        SectionOutline.next("second", SectionOutline.build(whole, sections))
          ?.id,
      ).toEqual("p");
    });

    it("gives nothing after the whole piece", () => {
      expect(
        SectionOutline.next("p", SectionOutline.build(whole, sections)),
      ).toBeUndefined();
    });
  });
});
