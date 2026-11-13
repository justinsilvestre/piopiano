// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { keepOneHand } from "#web/excerpt-hands.ts";

function measure(body: string): Element {
  return new DOMParser().parseFromString(
    `<measure>${body}</measure>`,
    "application/xml",
  ).documentElement;
}

/** Lists a measure's children by tag name and duration, such as "note:4 backup:2". */
function shape(element: Element): string {
  return [...element.children]
    .map(
      (child) =>
        `${child.tagName}:${child.querySelector("duration")?.textContent ?? ""}`,
    )
    .join(" ");
}

const twoVoicesOnTheRight =
  "<note><duration>4</duration><voice>1</voice><staff>1</staff></note>" +
  "<backup><duration>4</duration></backup>" +
  "<note><duration>4</duration><voice>2</voice><staff>2</staff></note>" +
  "<backup><duration>4</duration></backup>" +
  "<forward><duration>2</duration></forward>" +
  "<note><duration>2</duration><voice>3</voice><staff>1</staff></note>";

describe("keepOneHand", () => {
  it("keeps the moves in time that a second voice on the kept staff needs", () => {
    const element = measure(twoVoicesOnTheRight);
    keepOneHand([element], "RightHand");
    expect(shape(element)).toBe("note:4 backup:2 note:2");
  });

  it("drops the moves in time that only served the removed staff", () => {
    const element = measure(twoVoicesOnTheRight);
    keepOneHand([element], "LeftHand");
    expect(shape(element)).toBe("note:4");
  });

  it("removes directions written for the other staff", () => {
    const element = measure(
      "<direction><staff>2</staff></direction><note><duration>1</duration><staff>1</staff></note>",
    );
    keepOneHand([element], "RightHand");
    expect(element.querySelector("direction")).toBeNull();
  });
});
