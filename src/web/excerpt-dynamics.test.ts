// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { simplifyDynamics } from "#web/excerpt-dynamics.ts";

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

function note(staff: number): string {
  return `<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><staff>${staff}</staff></note>`;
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
    it("keeps only the upper staff's", () => {
      const measures = simplified(
        dynamic("p", 1) + note(1) + backup + dynamic("p", 2) + note(2),
      );
      expect(marks(measures, "dynamics > *")).toEqual(["p"]);
    });
  });

  describe("when a staff states two dynamics before its next note", () => {
    it("keeps the first", () => {
      const measures = simplified(
        dynamic("p", 2) +
          note(2) +
          "<backup><duration>2</duration></backup>" +
          dynamic("pp", 2) +
          "<forward><duration>2</duration></forward>",
      );
      expect(marks(measures, "dynamics > *")).toEqual(["p"]);
    });
  });

  describe("when a staff states a dynamic at each of two notes", () => {
    it("keeps both", () => {
      const measures = simplified(
        dynamic("p", 2) + note(2) + dynamic("f", 2) + note(2),
      );
      expect(marks(measures, "dynamics > *")).toEqual(["p", "f"]);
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

  describe("when a dynamic comes after its staff's last note", () => {
    it("removes it", () => {
      const rest = `<note><rest/><duration>4</duration><staff>1</staff></note>`;
      const measures = simplified(note(1), note(1) + dynamic("p", 1) + rest);
      expect(marks(measures, "dynamics > *")).toEqual([]);
    });
  });

  describe("when a staff states the dynamic already in effect", () => {
    it("removes the repetition", () => {
      const measures = simplified(
        dynamic("f", 1) + note(1),
        dynamic("f", 1) + note(1),
      );
      expect(marks(measures, "dynamics > *")).toEqual(["f"]);
    });
  });

  describe("when a hairpin comes between two equal dynamics", () => {
    it("keeps both", () => {
      const wedge = `<direction><direction-type><wedge type="diminuendo"/></direction-type><staff>1</staff></direction>`;
      const measures = simplified(
        dynamic("f", 1) + wedge + note(1),
        dynamic("f", 1) + note(1),
      );
      expect(marks(measures, "dynamics > *")).toEqual(["f", "f"]);
    });
  });

  describe("when the other staff states the same dynamic later", () => {
    it("keeps it", () => {
      const measures = simplified(
        dynamic("f", 1) + note(1),
        dynamic("f", 2) + note(2),
      );
      expect(marks(measures, "dynamics > *")).toEqual(["f", "f"]);
    });
  });

  describe("when a dynamic comes before a note in a later measure", () => {
    it("keeps it", () => {
      const measures = simplified(note(1) + dynamic("p", 1), note(1));
      expect(marks(measures, "dynamics > *")).toEqual(["p"]);
    });
  });
});
