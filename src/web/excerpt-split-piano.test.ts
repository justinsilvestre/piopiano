// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { mergeSplitPiano } from "#web/excerpt-split-piano.ts";

function mergedFixture(): Element {
  const xml = readFileSync(
    join(process.cwd(), "e2e", "fixtures", "split-piano.musicxml"),
    "utf8",
  );
  const root = new DOMParser().parseFromString(
    xml,
    "application/xml",
  ).documentElement;
  mergeSplitPiano(root);
  return root;
}

function texts(root: Element, selector: string): string[] {
  return [...root.querySelectorAll(selector)].map((each) =>
    (each.textContent ?? "").trim(),
  );
}

const twoInstruments = `<score-partwise>
  <part-list>
    <score-part id="P1"><part-name>Flute</part-name></score-part>
    <score-part id="P2"><part-name>Piano</part-name></score-part>
  </part-list>
  <part id="P1"><measure number="1"><note><rest/><duration>1</duration></note></measure></part>
  <part id="P2"><measure number="1"><note><rest/><duration>1</duration></note></measure></part>
</score-partwise>`;

describe("mergeSplitPiano", () => {
  describe("when the piano is written as two single-staff parts of the same name", () => {
    it("leaves a single part", () => {
      expect(mergedFixture().querySelectorAll("part").length).toBe(1);
    });

    it("leaves a single entry in the part list", () => {
      expect(mergedFixture().querySelectorAll("score-part").length).toBe(1);
    });

    it("states two staves", () => {
      expect(texts(mergedFixture(), "staves")).toEqual(["2"]);
    });

    it("writes the lower part's clef as the second staff's", () => {
      const root = mergedFixture();
      expect(
        root
          .querySelector(
            'measure:first-of-type > attributes > clef[number="2"]',
          )
          ?.querySelector("sign")?.textContent,
      ).toBe("F");
    });

    it("puts the lower part's notes on the second staff", () => {
      expect(texts(mergedFixture(), "measure:first-of-type staff")).toEqual([
        "2",
        "2",
        "2",
        "2",
      ]);
    });

    it("gives the lower part's notes a voice of their own", () => {
      expect(texts(mergedFixture(), "measure:first-of-type voice")).toEqual([
        "1",
        "1",
        "1",
        "5",
        "5",
        "5",
        "5",
      ]);
    });

    it("moves back to the start of the measure before the lower part's notes", () => {
      expect(
        texts(mergedFixture(), "measure:first-of-type > backup duration"),
      ).toEqual(["4"]);
    });

    it("writes every duration in a common division of the quarter note", () => {
      expect(
        texts(mergedFixture(), "measure:first-of-type > note duration"),
      ).toEqual(["2", "1", "1", "2", "2", "2", "2"]);
    });

    it("keeps a single closing barline", () => {
      expect(mergedFixture().querySelectorAll("barline").length).toBe(1);
    });

    it("keeps the closing barline at the end of its measure", () => {
      expect(
        mergedFixture().querySelector("measure:last-of-type > :last-child")
          ?.tagName,
      ).toBe("barline");
    });
  });

  describe("when the second part is another instrument", () => {
    it("leaves both parts alone", () => {
      const root = new DOMParser().parseFromString(
        twoInstruments,
        "application/xml",
      ).documentElement;
      mergeSplitPiano(root);
      expect(root.querySelectorAll("part").length).toBe(2);
    });
  });
});
