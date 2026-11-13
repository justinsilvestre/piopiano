// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { augmentMeasures } from "#web/excerpt-augment.ts";

function measure(body: string): Element {
  return new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
}

function time(beats: number, beatType: number): string {
  return `<attributes><divisions>4</divisions><time><beats>${beats}</beats><beat-type>${beatType}</beat-type></time></attributes>`;
}

const SIXTEENTH = `<note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>16th</type><beam number="1">continue</beam><beam number="2">continue</beam></note>`;
const SIXTEENTHS = SIXTEENTH + SIXTEENTH;

const EIGHTH = `<note><pitch><step>D</step><octave>5</octave></pitch><duration>2</duration><type>eighth</type><beam number="1">end</beam></note>`;

const textsOf = (element: Element, selector: string) =>
  [...element.querySelectorAll(selector)].map((each) => each.textContent);

describe("augmentMeasures", () => {
  it("doubles every duration", () => {
    const element = measure(time(2, 4) + SIXTEENTHS + EIGHTH);
    augmentMeasures([element]);
    expect(textsOf(element, "note > duration")).toEqual(["2", "2", "4"]);
  });

  it("doubles every written type", () => {
    const element = measure(time(2, 4) + SIXTEENTHS + EIGHTH);
    augmentMeasures([element]);
    expect(textsOf(element, "note > type")).toEqual([
      "eighth",
      "eighth",
      "quarter",
    ]);
  });

  it("keeps only the beams the doubled values carry", () => {
    const element = measure(time(2, 4) + SIXTEENTHS + EIGHTH);
    augmentMeasures([element]);
    expect(
      [...element.querySelectorAll("note")].map(
        (note) => note.querySelectorAll("beam").length,
      ),
    ).toEqual([1, 1, 0]);
  });

  it("lets the renderer choose the stem of a note that loses its beam", () => {
    const element = measure(
      `<note><pitch><step>D</step><octave>5</octave></pitch><duration>2</duration><type>eighth</type><stem>up</stem><beam number="1">end</beam></note>`,
    );
    augmentMeasures([element]);
    expect(element.querySelector("stem")).toBeNull();
  });

  it("doubles a move back in time", () => {
    const element = measure(`${EIGHTH}<backup><duration>2</duration></backup>`);
    augmentMeasures([element]);
    expect(textsOf(element, "backup > duration")).toEqual(["4"]);
  });

  it("rewrites 2/4 as 4/4", () => {
    const element = measure(time(2, 4));
    augmentMeasures([element]);
    expect(textsOf(element, "time > *")).toEqual(["4", "4"]);
  });

  it("rewrites 3/8 as 3/4", () => {
    const element = measure(time(3, 8));
    augmentMeasures([element]);
    expect(textsOf(element, "time > *")).toEqual(["3", "4"]);
  });

  it("keeps the type of a rest that fills its measure", () => {
    const element = measure(
      `<note><rest measure="yes"/><duration>8</duration><type>whole</type></note>`,
    );
    augmentMeasures([element]);
    expect(textsOf(element, "note > type")).toEqual(["whole"]);
  });

  it("doubles the type a tuplet counts in", () => {
    const element = measure(
      `<note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type><time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes><normal-type>eighth</normal-type></time-modification></note>`,
    );
    augmentMeasures([element]);
    expect(textsOf(element, "normal-type")).toEqual(["quarter"]);
  });

  describe("when it re-beams by the beat of the new meter", () => {
    const sixteenth = (beam = "") =>
      `<note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><voice>1</voice><type>16th</type>${beam}</note>`;
    const beamsOf = (element: Element) =>
      [...element.querySelectorAll("note")].map((note) =>
        [...note.querySelectorAll("beam[number='1']")]
          .map((beam) => beam.textContent)
          .join(""),
      );

    it("beams each beat's eighth notes together", () => {
      const element = measure(
        time(2, 4) +
          sixteenth(
            '<beam number="1">begin</beam><beam number="2">begin</beam>',
          ) +
          sixteenth(
            '<beam number="1">continue</beam><beam number="2">continue</beam>',
          ) +
          sixteenth(
            '<beam number="1">continue</beam><beam number="2">continue</beam>',
          ) +
          sixteenth('<beam number="1">end</beam><beam number="2">end</beam>'),
      );
      augmentMeasures([element]);
      expect(beamsOf(element)).toEqual(["begin", "end", "begin", "end"]);
    });

    it("beams eighth notes that were written with flags", () => {
      const element = measure(time(2, 4) + sixteenth() + sixteenth());
      augmentMeasures([element]);
      expect(beamsOf(element)).toEqual(["begin", "end"]);
    });

    it("removes the beam of an eighth note left alone in its beat", () => {
      const element = measure(
        `${time(2, 4)}<note><pitch><step>C</step><octave>5</octave></pitch><duration>3</duration><voice>1</voice><type>eighth</type><dot/><beam number="1">begin</beam></note>${sixteenth('<beam number="1">end</beam><beam number="2">backward hook</beam>')}`,
      );
      augmentMeasures([element]);
      expect(beamsOf(element)).toEqual(["", ""]);
    });

    it("gives a chord tone the beams of its chord", () => {
      const chordTone = sixteenth().replace("<pitch>", "<chord/><pitch>");
      const element = measure(
        time(2, 4) + sixteenth() + chordTone + sixteenth() + chordTone,
      );
      augmentMeasures([element]);
      expect(beamsOf(element)).toEqual(["begin", "begin", "end", "end"]);
    });
  });
});
