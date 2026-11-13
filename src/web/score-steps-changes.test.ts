// @vitest-environment jsdom
import { OpenSheetMusicDisplay } from "opensheetmusicdisplay";
import { describe, expect, it } from "vitest";
import { extractSteps } from "#web/score-steps.ts";

/**
 * Four measures of 4/4 with one division to the quarter note, marked Allegro at the start.
 * Measure 1 has a whole-note C5 over a whole-note C3 in the bass clef.
 * Measure 2 begins with the lower staff changed to the treble clef, and has half notes D5 and E5, with "rit." over the E5,
 * over a whole-note C4. Measure 3 begins with the lower staff back in the bass clef and has a half-note F5 with a
 * three-stroke tremolo, then A5 and C6 written as half notes that alternate in a tremolo, over a whole-note C3.
 * Measure 4 has a whole-note G4 over a whole-note G3, with the lower staff changed to the treble clef at its second beat.
 * For dynamics, the C5 has "cresc." written under it, the D5 is marked sf and the E5 mf, a diminuendo begins at the F5, a crescendo at the A5, and the G4 is marked mf again.
 */
const PIECE = `<?xml version="1.0" encoding="UTF-8"?>
<score-partwise version="3.1">
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes><divisions>1</divisions><key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time><staves>2</staves>
        <clef number="1"><sign>G</sign><line>2</line></clef>
        <clef number="2"><sign>F</sign><line>4</line></clef></attributes>
      <direction placement="above"><direction-type><words>Allegro</words></direction-type><staff>1</staff><sound tempo="120"/></direction>
      <direction placement="below"><direction-type><words>cresc.</words></direction-type><staff>1</staff></direction>
      ${note("C", 5, 4, "whole")}
      <backup><duration>4</duration></backup>
      ${note("C", 3, 4, "whole", { staff: 2 })}
    </measure>
    <measure number="2">
      <attributes><clef number="2"><sign>G</sign><line>2</line></clef></attributes>
      <direction placement="below"><direction-type><dynamics><sf/></dynamics></direction-type><staff>1</staff></direction>
      ${note("D", 5, 2, "half")}
      <direction placement="above"><direction-type><words>rit.</words></direction-type><staff>1</staff></direction>
      <direction placement="below"><direction-type><dynamics><mf/></dynamics></direction-type><staff>1</staff></direction>
      ${note("E", 5, 2, "half")}
      <backup><duration>4</duration></backup>
      ${note("C", 4, 4, "whole", { staff: 2 })}
    </measure>
    <measure number="3">
      <attributes><clef number="2"><sign>F</sign><line>4</line></clef></attributes>
      <direction placement="above"><direction-type><words>a tempo</words></direction-type><staff>1</staff></direction>
      <direction placement="below"><direction-type><wedge type="diminuendo"/></direction-type><staff>1</staff></direction>
      ${note("F", 5, 2, "half", { notations: '<ornaments><tremolo type="single">3</tremolo></ornaments>' })}
      <direction placement="below"><direction-type><wedge type="stop"/></direction-type><staff>1</staff></direction>
      <direction placement="below"><direction-type><wedge type="crescendo"/></direction-type><staff>1</staff></direction>
      ${alternating("A", "start")}${alternating("C", "stop")}
      <backup><duration>4</duration></backup>
      ${note("C", 3, 4, "whole", { staff: 2 })}
    </measure>
    <measure number="4">
      <direction placement="below"><direction-type><wedge type="stop"/></direction-type><staff>1</staff></direction>
      <direction placement="below"><direction-type><dynamics><mf/></dynamics></direction-type><staff>1</staff></direction>
      ${note("G", 4, 4, "whole")}
      <backup><duration>4</duration></backup>
      ${note("G", 3, 1, "quarter", { staff: 2 })}
      <attributes><clef number="2"><sign>G</sign><line>2</line></clef></attributes>
      ${note("G", 4, 3, "half", { staff: 2, dot: true })}
    </measure>
  </part>
</score-partwise>`;

function note(
  step: string,
  octave: number,
  duration: number,
  type: string,
  options: { staff?: number; notations?: string; dot?: boolean } = {},
): string {
  const { staff = 1, notations, dot = false } = options;
  return `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration>
    <voice>${staff === 1 ? 1 : 5}</voice><type>${type}</type>${dot ? "<dot/>" : ""}<staff>${staff}</staff>
    ${notations ? `<notations>${notations}</notations>` : ""}</note>`;
}

function alternating(step: string, end: "start" | "stop"): string {
  const octave = end === "start" ? 5 : 6;
  return `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>1</duration><voice>1</voice>
    <type>half</type><time-modification><actual-notes>2</actual-notes><normal-notes>1</normal-notes></time-modification>
    <staff>1</staff><notations><ornaments><tremolo type="${end}">3</tremolo></ornaments></notations></note>`;
}

async function stepsOf(xml: string) {
  const container = document.createElement("div");
  document.body.append(container);
  const osmd = new OpenSheetMusicDisplay(container, { autoResize: false });
  await osmd.load(xml);
  return extractSteps(osmd);
}

async function stepWith(midi: number) {
  const steps = await stepsOf(PIECE);
  return steps.find((step) => step.notes.some((each) => each.midi === midi));
}

async function noteWith(midi: number) {
  return (await stepWith(midi))?.notes.find((each) => each.midi === midi);
}

describe("extractSteps", () => {
  describe("for clefs", () => {
    it("follows a clef change at the start of a measure", async () => {
      expect((await stepWith(74))?.clefs.lower).toBe("Treble");
    });

    it("follows a later clef change back at the start of a measure", async () => {
      expect((await stepWith(77))?.clefs.lower).toBe("Bass");
    });

    it("keeps a clef before a change within a measure", async () => {
      expect((await stepWith(55))?.clefs.lower).toBe("Bass");
    });

    it("follows a clef change within a measure", async () => {
      const steps = await stepsOf(PIECE);
      expect(steps.at(-1)?.clefs.lower).toBe("Treble");
    });
  });

  describe("for tempo", () => {
    it("marks a step where words change the tempo without naming a speed", async () => {
      expect((await stepWith(76))?.marksTempoChange).toBe(true);
    });

    it("marks a step where words at the start of a measure change the tempo", async () => {
      expect((await stepWith(77))?.marksTempoChange).toBe(true);
    });

    it("leaves other steps unmarked", async () => {
      expect((await stepWith(74))?.marksTempoChange).toBe(false);
    });
  });

  describe("for dynamics", () => {
    it("marks a step where a dynamic sets a new loudness", async () => {
      expect((await stepWith(76))?.marksDynamic).toBe(true);
    });

    it("marks a step where a crescendo begins", async () => {
      expect((await stepWith(81))?.marksDynamic).toBe(true);
    });

    it("marks a step where the word cresc. is written", async () => {
      expect((await stepWith(72))?.marksDynamic).toBe(true);
    });

    it("leaves a step where a diminuendo begins unmarked", async () => {
      expect((await stepWith(77))?.marksDynamic).toBe(false);
    });

    it("leaves a step where the same loudness is marked again unmarked", async () => {
      expect((await stepWith(67))?.marksDynamic).toBe(false);
    });

    it("leaves a step with an accent such as sf unmarked", async () => {
      expect((await stepWith(74))?.marksDynamic).toBe(false);
    });
  });

  describe("for tremolos", () => {
    it("reads a tremolo on one note", async () => {
      expect((await noteWith(77))?.tremolo).toBe("Repeated");
    });

    it("reads a tremolo between two notes", async () => {
      expect((await noteWith(81))?.tremolo).toBe("Alternating");
    });

    it("leaves the tremolo empty on a plain note", async () => {
      expect((await noteWith(74))?.tremolo).toBeUndefined();
    });
  });
});
