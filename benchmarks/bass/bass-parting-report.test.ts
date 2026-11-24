import { describe, expect, it } from "vitest";
import { NO_BASS_PARTINGS } from "./bass-parting-figures";
import type { PlacedBassPartingPlace } from "./bass-parting-places";
import {
  bassPartingCountWords,
  bassPartingLine,
  bassPartingSection,
} from "./bass-parting-report";
import type { BassParting } from "./bass-partings";

const parting = (more: Partial<BassParting> = {}): BassParting => ({
  onset: 2.5,
  end: 2.75,
  event: 10,
  reading: "I6 in C major",
  expertMember: 1,
  expertBass: "E",
  engineMember: "the root, C",
  engineBass: "C3",
  standing: "NeverOpened",
  ...more,
});

const placeOf = (more: Partial<BassParting> = {}): PlacedBassPartingPlace => {
  const part = parting(more);
  return {
    standing: part.standing,
    onset: part.onset,
    end: part.end,
    parts: [part],
    where: "m12 b3",
  };
};

describe("bassPartingLine", () => {
  it("says where a bass on the experts' note is never opened", () => {
    expect(bassPartingLine(placeOf(), "both experts name")).toBe(
      "- m12 b3, 0.25 whole notes: both experts name I6 in C major, over E; the engine hears the chord over the root, C, with C3 as the bass, and a bass on E is never opened.",
    );
  });

  it("says where a bass on the experts' note is offered behind", () => {
    expect(
      bassPartingLine(
        placeOf({ standing: "RankedBehind" }),
        "the expert names",
      ),
    ).toContain("and a bass on E is offered behind it.");
  });

  it("says where a bass on the experts' note is set aside", () => {
    expect(
      bassPartingLine(placeOf({ standing: "SetAside" }), "the expert names"),
    ).toContain("and a bass on E is set aside.");
  });

  it("says where the engine's chord has no member to put in the bass", () => {
    expect(
      bassPartingLine(
        placeOf({
          standing: "MissingMember",
          expertMember: 3,
          expertBass: "F",
        }),
        "the expert names",
      ),
    ).toContain("and its chord has no seventh to put in the bass.");
  });

  it("says where the engine takes the experts' note but keeps the chord over another member", () => {
    expect(
      bassPartingLine(
        placeOf({ standing: "Taken", engineBass: "E3" }),
        "the expert names",
      ),
    ).toContain(
      "the engine takes E3 as the bass but keeps the chord over the root, C.",
    );
  });

  it("says where the engine has no member in the bass", () => {
    expect(
      bassPartingLine(
        placeOf({ engineMember: "no chord member", engineBass: undefined }),
        "the expert names",
      ),
    ).toContain(
      "the engine hears the chord with no member in the bass, taking no bass note,",
    );
  });

  it("names each reading once over the place", () => {
    const place = placeOf();
    const next = parting({ onset: 2.75, end: 3, reading: "I6 in G major" });
    expect(
      bassPartingLine(
        { ...place, end: 3, parts: [...place.parts, next, next] },
        "both experts name",
      ),
    ).toContain("name I6 in C major, then I6 in G major, over E;");
  });
});

describe("bassPartingCountWords", () => {
  it("counts the places by standing", () => {
    expect(
      bassPartingCountWords({
        ...NO_BASS_PARTINGS,
        places: { ...NO_BASS_PARTINGS.places, SetAside: 2 },
      }),
    ).toContain("2 set aside");
  });
});

describe("bassPartingSection", () => {
  const piece = { bassPartings: NO_BASS_PARTINGS, bassPartingPlaces: [] };
  const link = { kind: "Unprepared", command: "prepare" } as const;

  it("is headed by what it lists, for two experts", () => {
    expect(bassPartingSection({ ...piece, experts: 2 }, link)[0]).toBe(
      "## Where the engine prefers the experts' chord over another bass",
    );
  });

  it("is headed by what it lists, for one expert", () => {
    expect(bassPartingSection({ ...piece, experts: 1 }, link)[0]).toBe(
      "## Where the engine prefers the expert's chord over another bass",
    );
  });
});
