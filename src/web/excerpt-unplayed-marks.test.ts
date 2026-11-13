// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { removeUnreadMarks } from "#web/excerpt-unplayed-marks.ts";

function measure(body: string): Element {
  return new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
}

function cleaned(body: string): Element {
  const element = measure(body);
  removeUnreadMarks([element]);
  return element;
}

describe("removeUnreadMarks", () => {
  describe("for a pedal mark", () => {
    const pedal =
      '<direction><direction-type><pedal type="start"/></direction-type><staff>2</staff></direction>';

    it("removes the whole direction", () => {
      expect(cleaned(pedal).querySelector("direction")).toBeNull();
    });

    it("keeps a tempo sound in the same direction", () => {
      const body =
        '<direction><direction-type><pedal type="start"/></direction-type><sound tempo="80"/></direction>';
      expect(cleaned(body).querySelector("direction > sound")).not.toBeNull();
    });

    it("keeps other direction types in the same direction", () => {
      const body =
        '<direction><direction-type><pedal type="start"/></direction-type><direction-type><words>dolce</words></direction-type></direction>';
      expect(cleaned(body).querySelector("words")).not.toBeNull();
    });
  });

  describe("for a sudden accent with a loudness-only sound", () => {
    const body =
      '<direction><direction-type><dynamics><sf/></dynamics></direction-type><sound dynamics="120"/></direction>';

    it("removes the whole direction", () => {
      expect(cleaned(body).querySelector("direction")).toBeNull();
    });
  });

  describe("for a sudden accent", () => {
    it("removes sfz", () => {
      const body =
        "<direction><direction-type><dynamics><sfz/></dynamics></direction-type></direction>";
      expect(cleaned(body).querySelector("direction")).toBeNull();
    });

    it("removes rfz", () => {
      const body =
        "<direction><direction-type><dynamics><rfz/></dynamics></direction-type></direction>";
      expect(cleaned(body).querySelector("rfz")).toBeNull();
    });

    it("keeps an ordinary dynamic written beside it", () => {
      const body =
        "<direction><direction-type><dynamics><sf/><p/></dynamics></direction-type></direction>";
      expect(cleaned(body).querySelector("dynamics > p")).not.toBeNull();
    });
  });

  describe("for an ordinary dynamic", () => {
    it("keeps mf", () => {
      const body =
        "<direction><direction-type><dynamics><mf/></dynamics></direction-type></direction>";
      expect(cleaned(body).querySelector("mf")).not.toBeNull();
    });

    it("keeps a hairpin", () => {
      const body =
        '<direction><direction-type><wedge type="crescendo"/></direction-type></direction>';
      expect(cleaned(body).querySelector("wedge")).not.toBeNull();
    });
  });

  it("removes a chord symbol", () => {
    const body =
      "<harmony><root><root-step>C</root-step></root></harmony><note><duration>1</duration></note>";
    expect(cleaned(body).querySelector("harmony")).toBeNull();
  });

  it("keeps the notes beside a chord symbol", () => {
    const body =
      "<harmony><root><root-step>C</root-step></root></harmony><note><duration>1</duration></note>";
    expect(cleaned(body).querySelector("note")).not.toBeNull();
  });

  describe("for technical marks on a note", () => {
    const withString = (rest: string) =>
      `<note><duration>1</duration><notations><technical><string>3</string>${rest}</technical></notations></note>`;

    it("removes a string number", () => {
      expect(cleaned(withString("")).querySelector("string")).toBeNull();
    });

    it("removes a bowing mark", () => {
      expect(
        cleaned(withString("<up-bow/>")).querySelector("up-bow"),
      ).toBeNull();
    });

    it("keeps fingering", () => {
      const body = withString("<fingering>2</fingering>");
      expect(cleaned(body).querySelector("fingering")).not.toBeNull();
    });

    it("removes a technical group left empty", () => {
      expect(cleaned(withString("")).querySelector("technical")).toBeNull();
    });

    it("removes notations left empty", () => {
      expect(cleaned(withString("")).querySelector("notations")).toBeNull();
    });
  });

  describe("for an ending", () => {
    const barline =
      '<barline location="right"><ending number="1" type="stop"/><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>';

    it("removes the ending", () => {
      expect(cleaned(barline).querySelector("ending")).toBeNull();
    });

    it("keeps the repeat sign", () => {
      expect(cleaned(barline).querySelector("repeat")).not.toBeNull();
    });

    it("keeps the barline", () => {
      expect(
        cleaned(barline).querySelector("barline > bar-style"),
      ).not.toBeNull();
    });
  });
});
