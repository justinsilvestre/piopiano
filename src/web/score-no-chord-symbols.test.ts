import { describe, expect, it } from "vitest";
import { withoutNoChordSymbols } from "#web/score-no-chord-symbols.ts";

function harmony(kind: string): string {
  return `<harmony print-frame="no"><root><root-step text="">C</root-step></root><kind text="V43">${kind}</kind></harmony>`;
}

const NOTE = "<note><duration>1</duration></note>";

describe("withoutNoChordSymbols", () => {
  it("removes a harmony whose kind is none", () => {
    expect(
      withoutNoChordSymbols(`<measure>${harmony("none")}${NOTE}</measure>`),
    ).toBe(`<measure>${NOTE}</measure>`);
  });

  it("keeps a harmony that names a chord", () => {
    const xml = `<measure>${harmony("major")}${NOTE}</measure>`;
    expect(withoutNoChordSymbols(xml)).toBe(xml);
  });

  it("keeps a chord that follows a removed harmony", () => {
    expect(
      withoutNoChordSymbols(`${harmony("none")}${NOTE}${harmony("minor")}`),
    ).toBe(`${NOTE}${harmony("minor")}`);
  });

  it("removes a harmony whose kind is none written with spaces around it", () => {
    expect(withoutNoChordSymbols(harmony(" none "))).toBe("");
  });
});
