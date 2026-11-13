// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { tidyVoices } from "#web/excerpt-voices.ts";

function tidied(body: string): Element {
  const measure = new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
  tidyVoices([measure]);
  return measure;
}

function note(voice: number, staff: number, stem = "down"): string {
  return `<note><pitch><step>C</step><octave>4</octave></pitch><duration>6</duration><voice>${voice}</voice><type>half</type><dot/><stem>${stem}</stem><staff>${staff}</staff></note>`;
}

function rest(voice: number, staff: number, duration = 2): string {
  return `<note><rest/><duration>${duration}</duration><voice>${voice}</voice><type>quarter</type><staff>${staff}</staff></note>`;
}

const backup = (duration: number) =>
  `<backup><duration>${duration}</duration></backup>`;

describe("tidyVoices", () => {
  describe("for a staff where one voice plays and another only rests", () => {
    const body = `${note(5, 2)}${backup(6)}${rest(6, 2)}<direction><direction-type><words>x</words></direction-type><staff>2</staff></direction>`;

    it("removes the resting voice's rests", () => {
      expect(tidied(body).querySelector("rest")).toBeNull();
    });

    it("keeps what follows the rests in its place in time", () => {
      expect(
        tidied(body).querySelector("forward > duration")?.textContent,
      ).toBe("2");
    });
  });

  it("keeps the rests of a staff where no voice plays", () => {
    expect(tidied(rest(1, 1, 6)).querySelector("rest")).not.toBeNull();
  });

  it("keeps the rests of a voice that plays elsewhere on the staff", () => {
    const element = tidied(
      `${note(1, 1)}${backup(6)}${rest(2, 1)}${note(2, 1).replace("<duration>6", "<duration>4")}`,
    );
    expect(element.querySelector("rest")).not.toBeNull();
  });

  it("removes the stems of a staff written in one voice", () => {
    expect(tidied(note(1, 1)).querySelector("stem")).toBeNull();
  });

  it("keeps the stems of a staff written in two voices", () => {
    const element = tidied(
      `${note(1, 1, "up")}${backup(6)}${note(2, 1, "down")}`,
    );
    expect(element.querySelectorAll("stem").length).toBe(2);
  });

  it("keeps a note written without a stem", () => {
    expect(tidied(note(1, 1, "none")).querySelector("stem")).not.toBeNull();
  });

  describe("for a rest placed on the staff", () => {
    const placedRest = `<note><rest><display-step>E</display-step><display-octave>4</display-octave></rest><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>`;

    it("lets the renderer place it on a staff written in one voice", () => {
      expect(
        tidied(note(1, 1) + placedRest).querySelector("display-step"),
      ).toBeNull();
    });

    it("keeps its place on a staff written in two voices", () => {
      const element = tidied(
        `${note(1, 1)}${backup(6)}${note(2, 1).replace("<duration>6", "<duration>4")}${placedRest.replace("<voice>1", "<voice>2")}`,
      );
      expect(element.querySelector("display-step")).not.toBeNull();
    });
  });

  describe("for a hidden rest", () => {
    const hiddenRest = (voice: number) =>
      rest(voice, 1).replace("<note>", '<note print-object="no">');

    it("shows it on a staff written in one voice", () => {
      expect(
        tidied(note(1, 1) + hiddenRest(1)).querySelector("[print-object]"),
      ).toBeNull();
    });

    it("keeps it hidden on a staff written in two voices", () => {
      const element = tidied(
        `${note(1, 1)}${hiddenRest(1)}${backup(8)}${note(2, 1)}${rest(2, 1)}`,
      );
      expect(element.querySelector("[print-object]")).not.toBeNull();
    });

    it("keeps it hidden in a pickup measure", () => {
      const measure = new DOMParser().parseFromString(
        `<measure implicit="yes">${hiddenRest(1)}${note(1, 1)}</measure>`,
        "application/xml",
      ).documentElement;
      tidyVoices([measure]);
      expect(measure.querySelector("[print-object]")).not.toBeNull();
    });
  });
});
