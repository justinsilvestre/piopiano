// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { removeStrayText } from "#web/excerpt-stray-text.ts";

function cleaned(body: string): Element {
  const measure = new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
  removeStrayText([measure]);
  return measure;
}

function wordsDirection(text: string): string {
  return `<direction><direction-type><words>${text}</words></direction-type><staff>1</staff></direction>`;
}

describe("removeStrayText", () => {
  it("removes a direction holding only words", () => {
    expect(
      cleaned(wordsDirection("Conteo")).querySelector("direction"),
    ).toBeNull();
  });

  it("keeps cresc.", () => {
    expect(
      cleaned(wordsDirection("cresc.")).querySelector("words"),
    ).not.toBeNull();
  });

  it("keeps dim.", () => {
    expect(
      cleaned(wordsDirection("dim.")).querySelector("words"),
    ).not.toBeNull();
  });

  it("keeps rit., which marks a tempo change", () => {
    expect(
      cleaned(wordsDirection("rit.")).querySelector("words"),
    ).not.toBeNull();
  });

  it("keeps a tempo, which marks a tempo change", () => {
    expect(
      cleaned(wordsDirection("a tempo")).querySelector("words"),
    ).not.toBeNull();
  });

  it("keeps a dynamic written beside the words", () => {
    const body =
      "<direction><direction-type><words>dolce</words></direction-type><direction-type><dynamics><p/></dynamics></direction-type></direction>";
    expect(cleaned(body).querySelector("dynamics")).not.toBeNull();
  });

  it("removes D.C. al Fine with its playback jump", () => {
    const body =
      '<direction><direction-type><words>D.C. al Fine</words></direction-type><sound dacapo="yes"/></direction>';
    expect(cleaned(body).querySelector("direction")).toBeNull();
  });

  it("removes a segno sign", () => {
    const body =
      '<direction><direction-type><segno/></direction-type><sound segno="s1"/></direction>';
    expect(cleaned(body).querySelector("direction")).toBeNull();
  });

  it("removes a coda sign on a barline", () => {
    const body = '<barline location="right"><coda/></barline>';
    expect(cleaned(body).querySelector("coda")).toBeNull();
  });

  it("removes a measure's own Fine", () => {
    expect(cleaned('<sound fine="yes"/>').querySelector("sound")).toBeNull();
  });

  it("keeps a tempo in a direction it empties", () => {
    const body =
      '<direction><direction-type><words>To Coda</words></direction-type><sound tocoda="c1" tempo="80"/></direction>';
    expect(cleaned(body).querySelector("sound")?.getAttribute("tempo")).toBe(
      "80",
    );
  });

  it("removes a rehearsal mark", () => {
    const body =
      "<direction><direction-type><rehearsal>A</rehearsal></direction-type></direction>";
    expect(cleaned(body).querySelector("direction")).toBeNull();
  });

  it("removes lyrics", () => {
    const body =
      "<note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><lyric><text>la</text></lyric></note>";
    expect(cleaned(body).querySelector("lyric")).toBeNull();
  });

  describe("for words written as a dynamic", () => {
    const dynamics = (inner: string) =>
      `<direction><direction-type><dynamics>${inner}</dynamics></direction-type><staff>1</staff></direction>`;

    it("removes them beside a dynamic mark", () => {
      const body = dynamics(
        "<p/><other-dynamics>dolce grazioso</other-dynamics>",
      );
      expect(cleaned(body).querySelector("other-dynamics")).toBeNull();
    });

    it("removes a direction holding only them", () => {
      const body = dynamics("<other-dynamics>dolce</other-dynamics>");
      expect(cleaned(body).querySelector("direction")).toBeNull();
    });

    it("keeps a dynamic mark written in letters", () => {
      const body = dynamics("<other-dynamics>pf</other-dynamics>");
      expect(cleaned(body).querySelector("other-dynamics")).not.toBeNull();
    });
  });
});
