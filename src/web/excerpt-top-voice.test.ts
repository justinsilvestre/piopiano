// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { keepTopVoice } from "#web/excerpt-top-voice.ts";

function measure(body: string): Element {
  return new DOMParser().parseFromString(
    `<measure><attributes><divisions>2</divisions></attributes>${body}</measure>`,
    "application/xml",
  ).documentElement;
}

type Written = {
  step: string;
  octave?: number;
  duration?: number;
  type?: string;
  voice?: number;
  staff?: number;
  isChordTone?: boolean;
  extra?: string;
};

function note({
  step,
  octave = 4,
  duration = 2,
  type = "quarter",
  voice = 1,
  staff = 1,
  isChordTone = false,
  extra = "",
}: Written): string {
  const chord = isChordTone ? "<chord/>" : "";
  return `<note>${chord}<pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>${duration}</duration><voice>${voice}</voice><type>${type}</type><stem>down</stem><staff>${staff}</staff>${extra}</note>`;
}

function rest(duration: number, type: string, voice: number): string {
  return `<note><rest/><duration>${duration}</duration><voice>${voice}</voice><type>${type}</type><staff>1</staff></note>`;
}

const backup = (duration: number) =>
  `<backup><duration>${duration}</duration></backup>`;

/** The upper staff's notes and rests in written order, as their letters or "rest". */
function upperLine(element: Element): string[] {
  return [...element.querySelectorAll("note")]
    .filter((each) => each.querySelector("staff")?.textContent === "1")
    .map((each) => each.querySelector("step")?.textContent ?? "rest");
}

function adapted(body: string): Element {
  const element = measure(body);
  keepTopVoice([element]);
  return element;
}

describe("keepTopVoice", () => {
  describe("for a chord in the right hand", () => {
    const body =
      note({ step: "C" }) +
      note({ step: "G", isChordTone: true }) +
      note({ step: "E", isChordTone: true }) +
      note({ step: "D", duration: 6, type: "half", extra: "<dot/>" });

    it("keeps its highest note", () => {
      expect(upperLine(adapted(body))).toEqual(["G", "D"]);
    });

    it("writes the highest note as a note of its own", () => {
      expect(adapted(body).querySelector("chord")).toBeNull();
    });
  });

  describe("for two voices in the right hand", () => {
    const body =
      note({ step: "E", octave: 5, duration: 4, type: "half" }) +
      note({ step: "D", octave: 5, duration: 4, type: "half" }) +
      backup(8) +
      note({ step: "C", voice: 2 }) +
      note({ step: "D", voice: 2 }) +
      note({ step: "E", voice: 2 }) +
      note({ step: "F", voice: 2 });

    it("keeps the upper voice", () => {
      expect(upperLine(adapted(body))).toEqual(["E", "D"]);
    });

    it("leaves no move back in time on a staff written alone", () => {
      expect(adapted(body).querySelector("backup")).toBeNull();
    });
  });

  describe("where the upper voice rests", () => {
    const body =
      note({ step: "E", octave: 5, duration: 4, type: "half" }) +
      rest(4, "half", 1) +
      backup(8) +
      rest(4, "half", 2) +
      note({ step: "C", voice: 2 }) +
      note({ step: "D", voice: 2 });

    it("takes the lower voice's notes", () => {
      expect(upperLine(adapted(body))).toEqual(["E", "C", "D"]);
    });

    it("writes them in the first voice", () => {
      expect(
        [...adapted(body).querySelectorAll("note voice")].map(
          (voice) => voice.textContent,
        ),
      ).toEqual(["1", "1", "1"]);
    });
  });

  describe("where both voices rest", () => {
    const body =
      note({ step: "E", octave: 5 }) +
      rest(2, "quarter", 1) +
      note({ step: "D", octave: 5, duration: 4, type: "half" }) +
      backup(8) +
      note({ step: "C", voice: 2 }) +
      rest(2, "quarter", 2) +
      note({ step: "B", octave: 3, duration: 4, type: "half", voice: 2 });

    it("keeps one of the staff's rests", () => {
      expect(upperLine(adapted(body))).toEqual(["E", "rest", "D"]);
    });
  });

  it("keeps the left hand's notes", () => {
    const element = adapted(
      note({ step: "C" }) +
        note({ step: "E", isChordTone: true }) +
        backup(2) +
        note({ step: "C", octave: 3, staff: 2 }),
    );
    expect(element.querySelectorAll("note").length).toBe(2);
  });

  it("removes the stems of notes from a lower voice", () => {
    const element = adapted(
      note({ step: "E", octave: 5 }) + note({ step: "C", isChordTone: true }),
    );
    expect(element.querySelector("stem")).toBeNull();
  });

  describe("for beamed eighth notes over a held note", () => {
    const eighth = (step: string, value: string) =>
      note({
        step,
        octave: 5,
        duration: 1,
        type: "eighth",
        extra: `<beam number="1">${value}</beam>`,
      });
    const body =
      note({ step: "G", octave: 5, duration: 2 }) +
      eighth("F", "begin") +
      eighth("E", "end") +
      backup(4) +
      note({
        step: "C",
        duration: 3,
        type: "quarter",
        voice: 2,
        extra: "<dot/>",
      }) +
      note({ step: "D", duration: 1, type: "eighth", voice: 2 });

    it("keeps the beam of a group that lost no notes", () => {
      expect(
        [...adapted(body).querySelectorAll("beam")].map(
          (beam) => beam.textContent,
        ),
      ).toEqual(["begin", "end"]);
    });
  });

  it("beams a note whose group lost its other notes with the next kept note of its beat", () => {
    const element = adapted(
      note({
        step: "G",
        octave: 5,
        duration: 1,
        type: "eighth",
        extra: '<beam number="1">begin</beam>',
      }) +
        note({
          step: "C",
          duration: 1,
          type: "eighth",
          extra: '<beam number="1">end</beam>',
        }) +
        backup(2) +
        note({ step: "E", octave: 4, duration: 1, type: "eighth", voice: 2 }) +
        note({ step: "F", octave: 5, duration: 1, type: "eighth", voice: 2 }),
    );
    expect(
      [...element.querySelectorAll("beam")].map((beam) => beam.textContent),
    ).toEqual(["begin", "end"]);
  });

  it("keeps a staccato written on a chord note that is left out", () => {
    const element = adapted(
      note({
        step: "C",
        extra:
          "<notations><articulations><staccato/></articulations></notations>",
      }) + note({ step: "E", isChordTone: true }),
    );
    expect(element.querySelectorAll("staccato").length).toBe(1);
  });

  it("writes a new rest where no voice has one that fits", () => {
    const element = adapted(
      `${note({ step: "E", octave: 5 })}<forward><duration>2</duration></forward>${backup(4)}${note({ step: "C", voice: 2, duration: 4, type: "half" })}`,
    );
    expect(upperLine(element)).toEqual(["E", "rest"]);
  });

  it("rests on the lower staff when its only notes crossed to the upper staff and were left out", () => {
    const element = adapted(
      note({
        step: "E",
        octave: 5,
        duration: 6,
        type: "half",
        extra: "<dot/>",
      }) +
        backup(6) +
        note({
          step: "C",
          duration: 6,
          type: "half",
          voice: 5,
          extra: "<dot/>",
        }),
    );
    expect(
      element
        .querySelector("note > rest[measure=yes]")
        ?.parentElement?.querySelector("staff")?.textContent,
    ).toBe("2");
  });

  it("beams the top notes of chords whose beams are written on their lowest notes", () => {
    const chordOfEighths = (value: string) =>
      note({
        step: "C",
        duration: 1,
        type: "eighth",
        extra: `<beam number="1">${value}</beam>`,
      }) + note({ step: "E", duration: 1, type: "eighth", isChordTone: true });
    const element = adapted(chordOfEighths("begin") + chordOfEighths("end"));
    expect(
      [...element.querySelectorAll("beam")].map((beam) => beam.textContent),
    ).toEqual(["begin", "end"]);
  });

  it("shows a rest that the staff hid behind another voice's rest", () => {
    const hiddenRest =
      '<note print-object="no"><rest/><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>';
    const element = adapted(
      note({ step: "E", octave: 5 }) +
        hiddenRest +
        backup(4) +
        note({ step: "C", voice: 2 }) +
        rest(2, "quarter", 2),
    );
    expect(element.querySelector("note[print-object=no]")).toBeNull();
  });

  it("beams the kept eighth notes by the beat", () => {
    const eighth = (step: string, beam: string) =>
      note({ step, octave: 5, duration: 1, type: "eighth", extra: beam }) +
      note({
        step: "C",
        duration: 1,
        type: "eighth",
        isChordTone: true,
      });
    const element = adapted(
      eighth("D", "") +
        eighth("E", '<beam number="1">begin</beam>') +
        eighth("E", '<beam number="1">continue</beam>') +
        eighth("D", '<beam number="1">end</beam>'),
    );
    expect(
      [...element.querySelectorAll("beam")].map((beam) => beam.textContent),
    ).toEqual(["begin", "end", "begin", "end"]);
  });

  it("gives a tied note none of the marks of the notes struck with it", () => {
    const element = adapted(
      note({ step: "G", octave: 5, extra: '<tie type="start"/>' }) +
        note({ step: "G", octave: 5, extra: '<tie type="stop"/>' }) +
        note({
          step: "E",
          isChordTone: true,
          extra:
            "<notations><articulations><staccato/></articulations></notations>",
        }),
    );
    expect(element.querySelector("staccato")).toBeNull();
  });
});
