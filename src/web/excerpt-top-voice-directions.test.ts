// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { keepTopVoice } from "#web/excerpt-top-voice.ts";

function note(step: string, octave: number, voice: number): string {
  return `<note><pitch><step>${step}</step><octave>${octave}</octave></pitch><duration>4</duration><voice>${voice}</voice><type>half</type><staff>1</staff></note>`;
}

function dynamic(name: string, staff = 1): string {
  return `<direction placement="below"><direction-type><dynamics><${name}/></dynamics></direction-type><staff>${staff}</staff></direction>`;
}

const backup = "<backup><duration>4</duration></backup>";
const tempo =
  '<direction><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>72</per-minute></metronome></direction-type><sound tempo="72"/></direction>';

function adapted(body: string): Element {
  const element = new DOMParser().parseFromString(
    `<measure><attributes><divisions>2</divisions></attributes>${body}</measure>`,
    "application/xml",
  ).documentElement;
  keepTopVoice([element]);
  return element;
}

function dynamicsAfterAdapting(body: string): string[] {
  return [...adapted(body).querySelectorAll("dynamics > *")].map(
    (each) => each.tagName,
  );
}

describe("keepTopVoice", () => {
  describe("for a dynamic written after the notes of the voice it keeps", () => {
    const body = `${note("C", 5, 1)}${dynamic("f")}${backup}${note("E", 4, 2)}${dynamic("mp")}`;

    it("keeps that dynamic and drops the other voice's", () => {
      expect(dynamicsAfterAdapting(body)).toEqual(["f"]);
    });
  });

  describe("for a dynamic written before the first note of a voice it drops", () => {
    const body = `${note("C", 5, 1)}${backup}${dynamic("mp")}${note("E", 4, 2)}`;

    it("removes the dynamic", () => {
      expect(dynamicsAfterAdapting(body)).toEqual([]);
    });
  });

  describe("for a dynamic of the lower staff", () => {
    const body = `${note("C", 5, 1)}${backup}${note("E", 4, 2)}${dynamic("p", 2)}`;

    it("keeps the dynamic", () => {
      expect(dynamicsAfterAdapting(body)).toEqual(["p"]);
    });
  });

  describe("for a tempo mark written after a voice it drops", () => {
    const body = `${note("C", 5, 1)}${backup}${note("E", 4, 2)}${tempo}`;

    it("keeps the tempo mark", () => {
      expect(adapted(body).querySelector("metronome")).not.toBeNull();
    });
  });
});
