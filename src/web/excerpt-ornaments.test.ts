// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { removeOrnaments } from "#web/excerpt-ornaments.ts";

function measure(body: string): Element {
  return new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
}

describe("removeOrnaments", () => {
  it("keeps the note that carried a trill", () => {
    const element = measure(
      "<note><duration>1</duration><notations><ornaments><trill-mark/></ornaments></notations></note>",
    );
    removeOrnaments([element]);
    expect(element.querySelectorAll("note").length).toBe(1);
  });

  it("keeps a note's other notations", () => {
    const element = measure(
      "<note><duration>1</duration><notations><ornaments><mordent/></ornaments><fermata/></notations></note>",
    );
    removeOrnaments([element]);
    expect(element.querySelector("fermata")).not.toBeNull();
  });
});
