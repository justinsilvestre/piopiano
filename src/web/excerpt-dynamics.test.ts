// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { simplifyDynamics } from "./excerpt-dynamics";

/** Parses measure bodies into the measures of one part and simplifies their dynamics. */
function simplified(...bodies: string[]): Element[] {
  const part = new DOMParser().parseFromString(
    `<part>${bodies.map((body) => `<measure>${body}</measure>`).join("")}</part>`,
    "application/xml",
  ).documentElement;
  const measures = [...part.querySelectorAll("measure")];
  simplifyDynamics(measures);
  return measures;
}

function dynamic(mark: string, staff: number): string {
  return `<direction><direction-type><dynamics><${mark}/></dynamics></direction-type><staff>${staff}</staff></direction>`;
}

function wedge(type: string, staff: number): string {
  return `<direction><direction-type><wedge type="${type}"/></direction-type><staff>${staff}</staff></direction>`;
}

function note(staff: number): string {
  return `<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><staff>${staff}</staff></note>`;
}

function rest(staff: number): string {
  return `<note><rest/><duration>4</duration><staff>${staff}</staff></note>`;
}

const backup = "<backup><duration>4</duration></backup>";

function marks(measures: Element[], selector: string): string[] {
  return measures.flatMap((measure) =>
    [...measure.querySelectorAll(selector)].map((mark) => mark.tagName),
  );
}

describe("simplifyDynamics", () => {
  describe("when the staves state different dynamics at the same moment", () => {
    it("keeps only the upper staff's", () => {
      const measures = simplified(
        dynamic("p", 1) + note(1) + backup + dynamic("f", 2) + note(2),
      );
      expect(marks(measures, "dynamics > *")).toEqual(["p"]);
    });
  });

  describe("when the staves state the same dynamic at the same moment", () => {
    it("keeps both", () => {
      const measures = simplified(
        dynamic("p", 1) + note(1) + backup + dynamic("p", 2) + note(2),
      );
      expect(marks(measures, "dynamics > *")).toEqual(["p", "p"]);
    });
  });

  describe("when the lower staff's dynamic comes at another moment", () => {
    it("keeps it", () => {
      const measures = simplified(
        dynamic("p", 1) + note(1) + dynamic("f", 2) + note(2),
      );
      expect(marks(measures, "dynamics > *")).toEqual(["p", "f"]);
    });
  });

  describe("when a hairpin starts over a staff that plays nothing", () => {
    it("removes the hairpin and its end", () => {
      const measures = simplified(
        note(1) + backup + wedge("crescendo", 2) + rest(2),
        note(1) + backup + wedge("stop", 2) + note(2),
      );
      expect(marks(measures, "wedge")).toEqual([]);
    });
  });

  describe("when a hairpin starts over a staff that plays", () => {
    it("keeps it", () => {
      const measures = simplified(
        wedge("diminuendo", 1) + note(1),
        wedge("stop", 1) + note(1),
      );
      expect(marks(measures, "wedge")).toEqual(["wedge", "wedge"]);
    });
  });
});
