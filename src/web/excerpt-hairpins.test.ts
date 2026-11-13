// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { removeOddHairpins } from "#web/excerpt-hairpins.ts";

/** Parses measure bodies into the measures of one part, removes their odd hairpins, and lists the wedges left. */
function wedgesLeft(...bodies: string[]): string[] {
  const part = new DOMParser().parseFromString(
    `<part>${bodies.map((body) => `<measure>${body}</measure>`).join("")}</part>`,
    "application/xml",
  ).documentElement;
  removeOddHairpins([...part.querySelectorAll("measure")]);
  return [...part.querySelectorAll("wedge")].map(
    (wedge) => wedge.getAttribute("type") ?? "",
  );
}

function wedge(type: string, staff = 1): string {
  return `<direction><direction-type><wedge type="${type}"/></direction-type><staff>${staff}</staff></direction>`;
}

function note(staff = 1): string {
  return `<note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><staff>${staff}</staff></note>`;
}

function rest(staff = 1): string {
  return `<note><rest/><duration>4</duration><staff>${staff}</staff></note>`;
}

const backup = "<backup><duration>8</duration></backup>";
const plainMeasure = note() + note();

describe("removeOddHairpins", () => {
  it("keeps a hairpin that ends within its measure", () => {
    const wedges = wedgesLeft(
      wedge("crescendo") + note() + wedge("stop") + note(),
      plainMeasure,
    );
    expect(wedges).toEqual(["crescendo", "stop"]);
  });

  it("removes a hairpin that starts where a staff plays no note", () => {
    const wedges = wedgesLeft(
      wedge("diminuendo") +
        note() +
        wedge("stop") +
        note() +
        backup +
        rest(2) +
        rest(2),
      plainMeasure,
    );
    expect(wedges).toEqual([]);
  });

  it("removes a hairpin that continues past a barline", () => {
    const wedges = wedgesLeft(
      wedge("crescendo") + plainMeasure,
      note() + wedge("stop") + note(),
      plainMeasure,
    );
    expect(wedges).toEqual([]);
  });

  it("removes a hairpin that is never ended", () => {
    const wedges = wedgesLeft(wedge("crescendo") + plainMeasure, plainMeasure);
    expect(wedges).toEqual([]);
  });

  it("removes a hairpin still open when the excerpt's last note begins", () => {
    const wedges = wedgesLeft(
      plainMeasure,
      note() + wedge("crescendo") + note() + wedge("stop"),
    );
    expect(wedges).toEqual([]);
  });

  it("keeps a hairpin in the last measure that ends as its last note begins", () => {
    const wedges = wedgesLeft(
      plainMeasure,
      wedge("diminuendo") + note() + wedge("stop") + note(),
    );
    expect(wedges).toEqual(["diminuendo", "stop"]);
  });

  it("removes a hairpin that starts after its staff's last note", () => {
    const wedges = wedgesLeft(
      note() + wedge("crescendo") + rest() + wedge("stop"),
      rest() + rest(),
    );
    expect(wedges).toEqual([]);
  });
});
