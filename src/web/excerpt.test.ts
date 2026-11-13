// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import type { Adaptation } from "#state/sightReading/exercise.ts";
import { buildExcerpt, withDeclaration } from "#web/excerpt.ts";

function fixture(name: string): string {
  return readFileSync(
    join(process.cwd(), "e2e", "fixtures", `${name}.musicxml`),
    "utf8",
  );
}

function excerptOf(
  name: string,
  firstMeasure: number,
  lastMeasure: number,
  adaptations: Adaptation[] = [],
): Element {
  const xml = buildExcerpt(fixture(name), {
    firstMeasure,
    lastMeasure,
    adaptations,
    tempoBpm: 72,
    layout: "OnItsOwn",
  });
  return new DOMParser().parseFromString(xml, "application/xml")
    .documentElement;
}

function texts(root: Element, selector: string): string[] {
  return [...root.querySelectorAll(selector)].map((each) =>
    (each.textContent ?? "").trim(),
  );
}

/** Spells each note of a measure as letter, alteration, and octave, such as "C#5", or "rest". */
function spellings(root: Element, measurePosition: number): string[] {
  const measure = root.querySelectorAll("part > measure")[measurePosition];
  return [...(measure?.querySelectorAll(":scope > note") ?? [])].map((note) => {
    const pitch = note.querySelector("pitch");
    if (!pitch) return "rest";
    const alter = Number(pitch.querySelector("alter")?.textContent ?? 0);
    const sign = alter > 0 ? "#".repeat(alter) : "b".repeat(-alter);
    return `${pitch.querySelector("step")?.textContent}${sign}${pitch.querySelector("octave")?.textContent}`;
  });
}

const twoParts = `<?xml version="1.0"?>
<score-partwise version="4.0">
  <part-list>
    <part-group type="start" number="1"/>
    <score-part id="P1"><part-name>Piano</part-name></score-part>
    <score-part id="P2"><part-name>Violin</part-name></score-part>
    <part-group type="stop" number="1"/>
  </part-list>
  <part id="P1"><measure number="1"><attributes><divisions>1</divisions><time><beats>1</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note></measure></part>
  <part id="P2"><measure number="1"><note><rest/><duration>1</duration><type>quarter</type></note></measure></part>
</score-partwise>`;

describe("buildExcerpt", () => {
  describe("when cutting measures", () => {
    it("keeps only the requested measures", () => {
      const root = excerptOf("little-rondo", 3, 5);
      expect(root.querySelectorAll("part > measure").length).toBe(3);
    });

    it("renumbers them from 1", () => {
      const root = excerptOf("little-rondo", 3, 5);
      expect(
        [...root.querySelectorAll("part > measure")].map((measure) =>
          measure.getAttribute("number"),
        ),
      ).toEqual(["1", "2", "3"]);
    });

    it("keeps the notes of the measures at those written positions", () => {
      const root = excerptOf("little-study", 1, 1);
      expect(spellings(root, 0)).toEqual(["G4", "E4", "G2", "C3"]);
    });

    it("keeps only the first part", () => {
      const xml = buildExcerpt(twoParts, {
        firstMeasure: 0,
        lastMeasure: 0,
        adaptations: [],
        tempoBpm: 72,
        layout: "OnItsOwn",
      });
      expect(xml).not.toContain("Violin");
    });

    it("refuses measures beyond the part", () => {
      expect(() =>
        buildExcerpt(fixture("little-study"), {
          firstMeasure: 2,
          lastMeasure: 3,
          adaptations: [],
          tempoBpm: 72,
          layout: "OnItsOwn",
        }),
      ).toThrow(RangeError);
    });
  });

  describe("when the excerpt starts after the first measure", () => {
    it("writes the attributes in effect into its first measure", () => {
      const root = excerptOf("little-rondo", 4, 5);
      expect(
        [
          ...root.querySelectorAll("measure:first-of-type > attributes > *"),
        ].map((child) => child.tagName),
      ).toEqual(["divisions", "key", "time", "staves", "clef", "clef"]);
    });

    it("writes the divisions in effect", () => {
      const root = excerptOf("little-rondo", 4, 5);
      expect(texts(root, "measure:first-of-type divisions")).toEqual(["2"]);
    });

    it("keeps later attribute changes inside the excerpt", () => {
      const root = excerptOf("pickup-in-g", 2, 3);
      expect(
        texts(root, "measure:nth-of-type(2) > attributes clef sign"),
      ).toEqual(["G"]);
    });
  });

  describe("when the exercise's tempo differs from the source's", () => {
    it("writes the exercise's tempo at the start", () => {
      const root = excerptOf("little-rondo", 4, 5);
      expect(
        root
          .querySelector("measure:first-of-type > direction > sound")
          ?.getAttribute("tempo"),
      ).toBe("72");
    });

    it("states the tempo only once", () => {
      const root = excerptOf("little-study", 0, 1);
      expect(root.querySelectorAll("sound[tempo]").length).toBe(1);
    });
  });

  describe("when the source states no tempo", () => {
    it("writes the exercise's tempo", () => {
      const xml = buildExcerpt(twoParts, {
        firstMeasure: 0,
        lastMeasure: 0,
        adaptations: [],
        tempoBpm: 72,
        layout: "OnItsOwn",
      });
      expect(xml).toContain('<sound tempo="72"/>');
    });
  });

  describe("when the source is in cut time", () => {
    it("writes the time signature as numbers", () => {
      const cutTime = twoParts.replace("<time>", '<time symbol="cut">');
      const xml = buildExcerpt(cutTime, {
        firstMeasure: 0,
        lastMeasure: 0,
        adaptations: [],
        tempoBpm: 72,
        layout: "OnItsOwn",
      });
      expect(xml).not.toContain('symbol="cut"');
    });
  });

  describe("removes the source's", () => {
    it.each([
      "work",
      "movement-title",
      "creator",
      "rights",
      "credit",
      "page-layout",
      "print",
    ])("%s", (name) => {
      const root = excerptOf("pickup-in-g", 0, 1);
      expect(root.querySelector(name)).toBeNull();
    });
  });

  describe("hides the part's", () => {
    it.each(["part-name", "part-abbreviation"])("%s", (name) => {
      const xml = buildExcerpt(
        twoParts.replace(
          "<part-name>Piano</part-name>",
          "<part-name>Piano</part-name><part-abbreviation>Pno.</part-abbreviation>",
        ),
        {
          firstMeasure: 0,
          lastMeasure: 0,
          adaptations: [],
          tempoBpm: 72,
          layout: "OnItsOwn",
        },
      );
      const root = new DOMParser().parseFromString(
        xml,
        "application/xml",
      ).documentElement;
      expect(root.querySelector(name)?.getAttribute("print-object")).toBe("no");
    });
  });

  describe("when the excerpt starts with a pickup", () => {
    it("marks the pickup as incomplete", () => {
      const root = excerptOf("pickup-in-g", 0, 1);
      expect(
        root.querySelector("measure:first-of-type")?.getAttribute("implicit"),
      ).toBe("yes");
    });

    it("numbers the pickup 0 and the next measure 1", () => {
      const root = excerptOf("pickup-in-g", 0, 1);
      expect(
        [...root.querySelectorAll("part > measure")].map((measure) =>
          measure.getAttribute("number"),
        ),
      ).toEqual(["0", "1"]);
    });
  });

  describe("when the kept hand's pickup holds only rests", () => {
    const leftHand: Adaptation[] = [{ kind: "OneHand", value: "LeftHand" }];

    it("numbers the measures from 1 without the pickup", () => {
      const root = excerptOf("pickup-in-g", 0, 2, leftHand);
      expect(
        [...root.querySelectorAll("part > measure")].map((measure) =>
          measure.getAttribute("number"),
        ),
      ).toEqual(["1", "2"]);
    });

    it("writes the exercise's tempo in the first measure left", () => {
      const root = excerptOf("pickup-in-g", 0, 2, leftHand);
      expect(
        root
          .querySelector("measure:first-of-type sound")
          ?.getAttribute("tempo"),
      ).toBe("72");
    });

    it("writes the key in the first measure left", () => {
      const root = excerptOf("pickup-in-g", 0, 2, leftHand);
      expect(
        root.querySelector("measure:first-of-type > attributes > key > fifths")
          ?.textContent,
      ).toBe("1");
    });
  });

  describe("when the excerpt is laid out in place", () => {
    const inPlace = (
      firstMeasure: number,
      lastMeasure: number,
      adaptations: Adaptation[] = [],
    ) =>
      new DOMParser().parseFromString(
        buildExcerpt(fixture("pickup-in-g"), {
          firstMeasure,
          lastMeasure,
          adaptations,
          tempoBpm: 72,
          layout: "InPlace",
        }),
        "application/xml",
      ).documentElement;
    const numbers = (root: Element) =>
      [...root.querySelectorAll("part > measure")].map((measure) =>
        measure.getAttribute("number"),
      );

    it("keeps the numbers the measures have in the piece", () => {
      expect(numbers(inPlace(2, 3))).toEqual(["2", "3"]);
    });

    it("keeps a pickup that holds only rests, so that every measure asked for is there", () => {
      const leftHand: Adaptation[] = [{ kind: "OneHand", value: "LeftHand" }];
      expect(numbers(inPlace(0, 2, leftHand))).toEqual(["0", "1", "2"]);
    });

    it("writes no tempo of its own", () => {
      expect(inPlace(1, 2).querySelector('sound[tempo="72"]')).toBeNull();
    });

    it("ends with the barline its last measure has in the piece", () => {
      expect(inPlace(1, 2).querySelector("barline")).toBeNull();
    });

    it("still states the key in effect at its start", () => {
      expect(
        inPlace(2, 3).querySelector(
          "measure:first-of-type > attributes > key > fifths",
        )?.textContent,
      ).toBe("1");
    });
  });

  describe("when the excerpt starts with a full measure", () => {
    it("does not mark it as incomplete", () => {
      const root = excerptOf("pickup-in-g", 1, 2);
      expect(
        root.querySelector("measure:first-of-type")?.hasAttribute("implicit"),
      ).toBe(false);
    });
  });

  describe("when a tie crosses the excerpt's edges", () => {
    it("removes a tie's end in the first measure", () => {
      const root = excerptOf("pickup-in-g", 2, 3);
      expect(root.querySelector('[type="stop"]')).toBeNull();
    });

    it("removes a tie's start in the last measure", () => {
      const root = excerptOf("pickup-in-g", 0, 1);
      expect(root.querySelector('[type="start"]')).toBeNull();
    });

    it("keeps a tie within the excerpt", () => {
      const root = excerptOf("pickup-in-g", 1, 2);
      expect(root.querySelectorAll("tie, tied").length).toBe(4);
    });
  });

  describe("with a transposition up two semitones from G to A major", () => {
    const transposeUp: Adaptation[] = [
      { kind: "Transposed", semitones: 2, targetFifths: 3 },
    ];

    it("rewrites the key signature", () => {
      const root = excerptOf("pickup-in-g", 1, 2, transposeUp);
      expect(texts(root, "key fifths")).toEqual(["3"]);
    });

    it("spells the notes in the new key, crossing octaves where needed", () => {
      const root = excerptOf("pickup-in-g", 1, 2, transposeUp);
      expect(spellings(root, 0)).toEqual([
        "A4",
        "B4",
        "C#5",
        "E5",
        "A2",
        "E3",
        "A3",
      ]);
    });

    it("moves accidentals outside the key with their letter", () => {
      const root = excerptOf("pickup-in-g", 1, 2, transposeUp);
      expect(spellings(root, 1)).toEqual(["E5", "D#5", "B4", "G#3"]);
    });

    it("rewrites printed accidentals", () => {
      const root = excerptOf("pickup-in-g", 1, 2, transposeUp);
      expect(texts(root, "accidental")).toEqual(["sharp"]);
    });

    it("leaves rests alone", () => {
      const root = excerptOf("pickup-in-g", 0, 0, transposeUp);
      expect(spellings(root, 0)).toEqual(["E5", "rest"]);
    });
  });

  describe("with a transposition down two semitones from C to B-flat major", () => {
    it("spells the notes with flats, crossing the octave below", () => {
      const root = excerptOf("little-study", 0, 0, [
        { kind: "Transposed", semitones: -2, targetFifths: -2 },
      ]);
      expect(spellings(root, 0)).toEqual(["Bb3", "C4", "D4", "Eb4", "Bb2"]);
    });
  });

  describe("with the right hand only", () => {
    const rightHand: Adaptation[] = [{ kind: "OneHand", value: "RightHand" }];

    it("keeps only the right hand's notes", () => {
      const root = excerptOf("little-study", 0, 1, rightHand);
      expect(spellings(root, 1)).toEqual(["G4", "E4"]);
    });

    it("removes the moves back in time between the hands", () => {
      const root = excerptOf("little-study", 0, 1, rightHand);
      expect(root.querySelector("backup")).toBeNull();
    });

    it("writes a single staff", () => {
      const root = excerptOf("little-study", 0, 1, rightHand);
      expect(texts(root, "staves")).toEqual(["1"]);
    });

    it("keeps the treble clef only", () => {
      const root = excerptOf("little-study", 0, 1, rightHand);
      expect(texts(root, "clef sign")).toEqual(["G"]);
    });
  });

  describe("with the left hand only", () => {
    const leftHand: Adaptation[] = [{ kind: "OneHand", value: "LeftHand" }];

    it("keeps only the left hand's notes", () => {
      const root = excerptOf("little-study", 0, 1, leftHand);
      expect(spellings(root, 1)).toEqual(["G2", "C3"]);
    });

    it("keeps the bass clef without a staff number", () => {
      const root = excerptOf("little-study", 0, 1, leftHand);
      expect(root.querySelector("clef")?.outerHTML.replace(/\s/g, "")).toBe(
        "<clef><sign>F</sign><line>4</line></clef>",
      );
    });

    it("numbers the remaining staff 1", () => {
      const root = excerptOf("little-study", 0, 1, leftHand);
      expect(new Set(texts(root, "staff"))).toEqual(new Set(["1"]));
    });
  });

  describe("with an octave shift of the left hand", () => {
    it("moves only the left hand's notes", () => {
      const root = excerptOf("little-study", 1, 1, [
        { kind: "OctaveShift", hand: "LeftHand", octaves: 1 },
      ]);
      expect(spellings(root, 0)).toEqual(["G4", "E4", "G3", "C4"]);
    });
  });

  describe("with thinned chords", () => {
    it("keeps each chord's lowest and highest notes", () => {
      const root = excerptOf("chord-study", 0, 0, [{ kind: "ThinnedChords" }]);
      expect(spellings(root, 0)).toEqual([
        "C4",
        "G4",
        "F4",
        "C5",
        "C3",
        "D3",
        "E3",
        "F3",
      ]);
    });
  });

  describe("with ornaments removed", () => {
    it("drops grace notes", () => {
      const root = excerptOf("pickup-in-g", 1, 2, [
        { kind: "OrnamentsRemoved" },
      ]);
      expect(root.querySelector("grace")).toBeNull();
    });

    it("drops ornament marks", () => {
      const root = excerptOf("pickup-in-g", 1, 2, [
        { kind: "OrnamentsRemoved" },
      ]);
      expect(root.querySelector("ornaments")).toBeNull();
    });
  });

  describe("when the piano is written as two single-staff parts", () => {
    it("keeps both hands' notes", () => {
      const root = excerptOf("split-piano", 0, 0);
      expect(spellings(root, 0)).toEqual([
        "B4",
        "D5",
        "C5",
        "G2",
        "B2",
        "D3",
        "D3",
      ]);
    });

    it("writes both clefs into an excerpt that starts later", () => {
      const root = excerptOf("split-piano", 1, 1);
      expect(texts(root, "measure:first-of-type clef sign")).toEqual([
        "G",
        "F",
      ]);
    });

    it("keeps only the left hand's notes with the left hand only", () => {
      const root = excerptOf("split-piano", 0, 0, [
        { kind: "OneHand", value: "LeftHand" },
      ]);
      expect(spellings(root, 0)).toEqual(["G2", "B2", "D3", "D3"]);
    });

    it("moves only the left hand's notes with an octave shift", () => {
      const root = excerptOf("split-piano", 1, 1, [
        { kind: "OctaveShift", hand: "LeftHand", octaves: 1 },
      ]);
      expect(spellings(root, 0)).toEqual(["G4", "G3"]);
    });

    it("thins the left hand's chord to its outer notes", () => {
      const root = excerptOf("split-piano", 0, 0, [{ kind: "ThinnedChords" }]);
      expect(spellings(root, 0)).toEqual(["B4", "D5", "C5", "G2", "D3", "D3"]);
    });

    it("transposes both hands", () => {
      const root = excerptOf("split-piano", 1, 1, [
        { kind: "Transposed", semitones: 2, targetFifths: 3 },
      ]);
      expect(spellings(root, 0)).toEqual(["A4", "A2"]);
    });
  });

  describe("when the result is loaded into OpenSheetMusicDisplay", () => {
    it("reads a split piano as one instrument with two staves", async () => {
      const xml = buildExcerpt(fixture("split-piano"), {
        firstMeasure: 0,
        lastMeasure: 1,
        adaptations: [],
        tempoBpm: 72,
        layout: "OnItsOwn",
      });
      const osmd = new OpenSheetMusicDisplay(document.createElement("div"), {
        autoResize: false,
      });
      await osmd.load(xml);
      expect(osmd.Sheet.Instruments.map((each) => each.Staves.length)).toEqual([
        2,
      ]);
    });

    it("parses an excerpt with every adaptation applied", async () => {
      const xml = buildExcerpt(fixture("pickup-in-g"), {
        firstMeasure: 0,
        lastMeasure: 3,
        adaptations: [
          { kind: "Transposed", semitones: 2, targetFifths: 3 },
          { kind: "OneHand", value: "RightHand" },
          { kind: "OctaveShift", hand: "RightHand", octaves: -1 },
          { kind: "ThinnedChords" },
          { kind: "OrnamentsRemoved" },
        ],
        tempoBpm: 72,
        layout: "OnItsOwn",
      });
      const osmd = new OpenSheetMusicDisplay(document.createElement("div"), {
        autoResize: false,
      });
      await osmd.load(xml);
      expect(osmd.Sheet.SourceMeasures.length).toBe(4);
    });

    it("does not print the part name", async () => {
      const xml = buildExcerpt(fixture("little-study"), {
        firstMeasure: 0,
        lastMeasure: 0,
        adaptations: [],
        tempoBpm: 72,
        layout: "OnItsOwn",
      });
      const osmd = new OpenSheetMusicDisplay(document.createElement("div"), {
        autoResize: false,
      });
      await osmd.load(xml);
      expect(osmd.Sheet.Instruments[0]?.NameLabel.print).toBe(false);
    });

    it("reads the exercise's tempo", async () => {
      const xml = buildExcerpt(fixture("little-rondo"), {
        firstMeasure: 4,
        lastMeasure: 5,
        adaptations: [],
        tempoBpm: 72,
        layout: "OnItsOwn",
      });
      const osmd = new OpenSheetMusicDisplay(document.createElement("div"), {
        autoResize: false,
      });
      await osmd.load(xml);
      expect(osmd.Sheet.DefaultStartTempoInBpm).toBe(72);
    });

    it("reads a one-hand excerpt as a single staff", async () => {
      const xml = buildExcerpt(fixture("little-study"), {
        firstMeasure: 0,
        lastMeasure: 2,
        adaptations: [{ kind: "OneHand", value: "RightHand" }],
        tempoBpm: 72,
        layout: "OnItsOwn",
      });
      const osmd = new OpenSheetMusicDisplay(document.createElement("div"), {
        autoResize: false,
      });
      await osmd.load(xml);
      expect(osmd.Sheet.Instruments[0]?.Staves.length).toBe(1);
    });
  });
});

describe("withDeclaration", () => {
  it("adds the XML declaration when the serializer left it out", () => {
    expect(withDeclaration("<score-partwise/>")).toMatch(
      /^<\?xml [^?]*\?>\n<score/,
    );
  });

  it("keeps a single declaration when the serializer kept it", () => {
    const serialized = '<?xml version="1.0"?><score-partwise/>';
    expect(withDeclaration(serialized)).toBe(serialized);
  });
});
