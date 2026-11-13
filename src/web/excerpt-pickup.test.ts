// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { dropRestOnlyPickup, filledLength } from "#web/excerpt-pickup.ts";

function measure(body: string): Element {
  return new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
}

describe("filledLength", () => {
  it("adds up the durations of successive notes", () => {
    const notes =
      "<note><duration>2</duration></note><note><duration>1</duration></note>";
    expect(filledLength(measure(notes))).toBe(3);
  });

  it("takes the longest of the voices interleaved with backups", () => {
    const voices =
      "<note><duration>2</duration></note><backup><duration>2</duration></backup><note><duration>3</duration></note>";
    expect(filledLength(measure(voices))).toBe(3);
  });

  it("does not count chord tones or grace notes", () => {
    const notes =
      "<note><grace/></note><note><duration>2</duration></note><note><chord/><duration>2</duration></note>";
    expect(filledLength(measure(notes))).toBe(2);
  });
});

describe("dropRestOnlyPickup", () => {
  /** Parses a pickup measure and the next one into one part and drops the pickup if it holds only rests. */
  function dropped(pickupBody: string, nextBody: string): Element[] {
    const part = new DOMParser().parseFromString(
      `<part><measure implicit="yes">${pickupBody}</measure><measure>${nextBody}</measure></part>`,
      "application/xml",
    ).documentElement;
    return dropRestOnlyPickup([...part.querySelectorAll("measure")]);
  }

  const attributes =
    "<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>";
  const quarterRest = "<note><rest/><duration>1</duration></note>";
  const quarterNote =
    "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note>";
  const wholeNote =
    "<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration></note>";
  const piano =
    "<direction><direction-type><dynamics><p/></dynamics></direction-type></direction>";

  describe("when the pickup holds only rests", () => {
    it("removes it", () => {
      expect(dropped(attributes + quarterRest, wholeNote)).toHaveLength(1);
    });

    it("moves its attributes to the next measure", () => {
      const [next] = dropped(attributes + quarterRest, wholeNote);
      expect(
        next?.querySelector("attributes > time > beats")?.textContent,
      ).toBe("4");
    });

    it("moves its directions after the next measure's attributes", () => {
      const [next] = dropped(attributes + piano + quarterRest, wholeNote);
      expect(next?.children[1]?.tagName).toBe("direction");
    });

    it("leaves the next measure unmarked when it is full", () => {
      const [next] = dropped(attributes + quarterRest, wholeNote);
      expect(next?.hasAttribute("implicit")).toBe(false);
    });
  });

  describe("when the pickup holds a note", () => {
    it("keeps it", () => {
      expect(dropped(attributes + quarterNote, wholeNote)).toHaveLength(2);
    });
  });
});
