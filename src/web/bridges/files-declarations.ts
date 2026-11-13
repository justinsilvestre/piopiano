import type { Credit, Declared } from "#state/library/declared.ts";

/**
 * Reads the text a MusicXML file declares about itself: titles, creators, rights, and the words printed on its pages
 * with their placement. It never reads the notes.
 */
export function readDeclarations(musicXml: string): Declared {
  const doc = new DOMParser().parseFromString(musicXml, "application/xml");
  const root = doc.documentElement;
  const text = (selector: string) => cleanText(root.querySelector(selector));
  return {
    workTitle: text(":scope > work > work-title"),
    workNumber: text(":scope > work > work-number"),
    movementTitle: text(":scope > movement-title"),
    movementNumber: text(":scope > movement-number"),
    creators: [
      ...root.querySelectorAll(":scope > identification > creator"),
    ].map((creator) => ({
      role: creator.getAttribute("type") ?? "",
      name: cleanText(creator),
    })),
    rights: [...root.querySelectorAll(":scope > identification > rights")]
      .map(cleanText)
      .filter(Boolean),
    credits: [...root.querySelectorAll(":scope > credit")]
      .map(readCredit)
      .filter((credit) => credit.lines.length > 0),
  };
}

function readCredit(credit: Element): Credit {
  const words = [...credit.querySelectorAll(":scope > credit-words")];
  const placed = words.find((word) => word.hasAttribute("default-y"));
  const first = placed ?? words[0];
  return {
    types: [...credit.querySelectorAll(":scope > credit-type")]
      .map(cleanText)
      .filter(Boolean),
    lines: words.flatMap((word) =>
      (word.textContent ?? "").split(/\r?\n/).map(collapse).filter(Boolean),
    ),
    fontSize: numberAttribute(first, "font-size"),
    justify:
      first?.getAttribute("justify") ??
      first?.getAttribute("halign") ??
      undefined,
    defaultY: numberAttribute(first, "default-y"),
    page: Number.parseInt(credit.getAttribute("page") ?? "1", 10) || 1,
  };
}

function numberAttribute(element: Element | undefined, name: string) {
  const value = Number.parseFloat(element?.getAttribute(name) ?? "");
  return Number.isFinite(value) ? value : undefined;
}

function cleanText(element: Element | null): string {
  return collapse(element?.textContent ?? "");
}

/** Joins runs of whitespace, including no-break and narrow no-break spaces, into single spaces. */
function collapse(text: string): string {
  return text.replace(/[\s  ]+/g, " ").trim();
}
