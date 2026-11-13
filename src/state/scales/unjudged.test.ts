import * as Level from "#state/scales/level.ts";
import * as Unjudged from "#state/scales/unjudged.ts";

describe("Scales.Unjudged.forLevel", () => {
  it("lists fingering at every level", () => {
    expect(
      Level.all.filter(
        (level) =>
          !Unjudged.forLevel(level).some(({ requirement }) =>
            requirement.includes("Fingering"),
          ),
      ),
    ).toEqual([]);
  });

  it("gives every requirement a reason", () => {
    expect(
      Level.all
        .flatMap(Unjudged.forLevel)
        .filter(({ reason }) => reason === ""),
    ).toEqual([]);
  });

  it("lists only fingering at the Initial level", () => {
    expect(Unjudged.forLevel(0).length).toEqual(1);
  });

  it("lists staccato at Level 5", () => {
    expect(
      Unjudged.forLevel(5).some(({ requirement }) =>
        requirement.startsWith("Staccato"),
      ),
    ).toEqual(true);
  });

  it("lists legato or staccato at Level 6", () => {
    expect(
      Unjudged.forLevel(6).some(({ requirement }) =>
        requirement.startsWith("Legato or staccato"),
      ),
    ).toEqual(true);
  });

  it("lists the staccato scale in thirds at Level 7", () => {
    expect(
      Unjudged.forLevel(7).some(({ requirement }) =>
        requirement.includes("scale in thirds"),
      ),
    ).toEqual(true);
  });

  it("lists the staccato scale in sixths at Level 8", () => {
    expect(
      Unjudged.forLevel(8).some(({ requirement }) =>
        requirement.includes("scale in sixths"),
      ),
    ).toEqual(true);
  });
});
