// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { quartersPerMinute, replaceTempos } from "#web/excerpt-tempo.ts";

function element(xml: string): Element {
  return new DOMParser().parseFromString(xml, "application/xml")
    .documentElement;
}

/** Parses measure bodies into the measures of one part, replaces their tempos with 72, and returns them. */
function measuresAt72(...bodies: string[]): Element[] {
  const part = element(
    `<part>${bodies.map((body) => `<measure>${body}</measure>`).join("")}</part>`,
  );
  const measures = [...part.querySelectorAll("measure")];
  replaceTempos(measures, 72);
  return measures;
}

function texts(measures: Element[], selector: string): string[] {
  return measures.flatMap((measure) =>
    [...measure.querySelectorAll(selector)].map(
      (each) => each.textContent ?? "",
    ),
  );
}

const opening = "<attributes><divisions>1</divisions></attributes><note/>";
const allegro =
  '<direction><direction-type><words>Allegro</words></direction-type><direction-type><metronome><beat-unit>half</beat-unit><per-minute>165</per-minute></metronome></direction-type><sound tempo="330"/></direction><note/>';
const dolce =
  "<direction><direction-type><words>dolce</words></direction-type></direction><note/>";
const forteAt90 =
  '<direction><direction-type><dynamics><f/></dynamics></direction-type><sound tempo="90" dynamics="106"/></direction><note/>';

describe("quartersPerMinute", () => {
  it("reads the playback tempo of a sound", () => {
    expect(quartersPerMinute(element('<sound tempo="72"/>'))).toBe(72);
  });

  it("reads a dotted-quarter metronome mark in quarter notes", () => {
    const mark =
      "<direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>60</per-minute></metronome></direction-type></direction>";
    expect(quartersPerMinute(element(mark))).toBe(90);
  });

  it("finds no tempo in a dynamic", () => {
    const dynamic =
      "<direction><direction-type><dynamics><p/></dynamics></direction-type></direction>";
    expect(quartersPerMinute(element(dynamic))).toBeNull();
  });
});

describe("replaceTempos", () => {
  it("writes the tempo as a quarter-note metronome mark", () => {
    const [first] = measuresAt72(opening);
    expect(texts([first as Element], "metronome > beat-unit")).toEqual([
      "quarter",
    ]);
  });

  it("writes the tempo's number on the mark", () => {
    const [first] = measuresAt72(opening);
    expect(texts([first as Element], "per-minute")).toEqual(["72"]);
  });

  it("writes the tempo as the playback tempo", () => {
    const [first] = measuresAt72(opening);
    expect(first?.querySelector("sound")?.getAttribute("tempo")).toBe("72");
  });

  it("places the mark after the leading attributes", () => {
    const [first] = measuresAt72(opening);
    expect(first?.children[1]?.tagName).toBe("direction");
  });

  it("leaves a single metronome mark", () => {
    const measures = measuresAt72(opening + allegro, allegro);
    expect(texts(measures, "per-minute")).toEqual(["72"]);
  });

  it("removes the tempo words beside a metronome mark", () => {
    const measures = measuresAt72(opening, allegro);
    expect(texts(measures, "words")).toEqual([]);
  });

  describe("in 6/8", () => {
    const sixEight =
      "<attributes><divisions>1</divisions><time><beats>6</beats><beat-type>8</beat-type></time></attributes><note/>";

    it("counts dotted quarter notes", () => {
      const [first] = measuresAt72(sixEight);
      expect(first?.querySelector("metronome > beat-unit-dot")).not.toBeNull();
    });

    it("writes the number of dotted quarter notes per minute", () => {
      const [first] = measuresAt72(sixEight);
      expect(texts([first as Element], "per-minute")).toEqual(["48"]);
    });

    it("keeps the playback tempo in quarter notes", () => {
      const [first] = measuresAt72(sixEight);
      expect(first?.querySelector("sound")?.getAttribute("tempo")).toBe("72");
    });
  });

  describe("in 3/8", () => {
    const threeEight =
      "<attributes><divisions>1</divisions><time><beats>3</beats><beat-type>8</beat-type></time></attributes><note/>";

    it("counts eighth notes", () => {
      const [first] = measuresAt72(threeEight);
      expect(texts([first as Element], "beat-unit")).toEqual(["eighth"]);
    });

    it("writes the number of eighth notes per minute", () => {
      const [first] = measuresAt72(threeEight);
      expect(texts([first as Element], "per-minute")).toEqual(["144"]);
    });
  });

  it("removes a sound that only sets the tempo", () => {
    const measures = measuresAt72(opening, '<sound tempo="40"/><note/>');
    expect(measures[1]?.querySelector("sound")).toBeNull();
  });

  it("keeps words that state no tempo", () => {
    const measures = measuresAt72(opening, dolce);
    expect(texts(measures, "words")).toEqual(["dolce"]);
  });

  it("keeps a dynamic beside a playback tempo", () => {
    const measures = measuresAt72(opening, forteAt90);
    expect(measures[1]?.querySelector("dynamics > f")).not.toBeNull();
  });

  it("keeps the playback dynamics of a sound that also sets the tempo", () => {
    const measures = measuresAt72(opening, forteAt90);
    expect(measures[1]?.querySelector("sound")?.getAttribute("dynamics")).toBe(
      "106",
    );
  });

  it("removes the playback tempo of a sound that also sets the dynamics", () => {
    const measures = measuresAt72(opening, forteAt90);
    expect(measures[1]?.querySelector("sound")?.hasAttribute("tempo")).toBe(
      false,
    );
  });
});
