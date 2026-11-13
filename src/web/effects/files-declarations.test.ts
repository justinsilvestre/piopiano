// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { readDeclarations } from "#web/effects/files-declarations.ts";

const declaredScore = `<?xml version="1.0"?>
<score-partwise version="4.0">
  <work><work-number>Op. 15</work-number><work-title>Kinderszenen</work-title></work>
  <movement-number>7</movement-number>
  <movement-title>Träumerei</movement-title>
  <identification>
    <creator type="composer">Robert  Schumann</creator>
    <creator type="arranger">A. Arranger</creator>
    <rights>© 2020 Someone</rights>
  </identification>
  <part-list/>
</score-partwise>`;

const printedScore = `<?xml version="1.0"?>
<score-partwise version="4.0">
  <credit page="1">
    <credit-words default-x="656" default-y="1793.75" justify="center" font-size="24">Praeludium 1</credit-words>
  </credit>
  <credit page="1">
    <credit-type>composer</credit-type>
    <credit-words default-x="1250" default-y="1628" justify="right">Johann Sebastian Bach </credit-words>
    <credit-words>1685 – 1750</credit-words>
  </credit>
  <credit page="2"><credit-words halign="left">Title&#10;Subtitle</credit-words></credit>
  <credit page="1"><credit-words> </credit-words></credit>
  <part-list/>
</score-partwise>`;

describe("readDeclarations", () => {
  it("reads the work, movement, creators, and rights", () => {
    expect(readDeclarations(declaredScore)).toEqual({
      workTitle: "Kinderszenen",
      workNumber: "Op. 15",
      movementTitle: "Träumerei",
      movementNumber: "7",
      creators: [
        { role: "composer", name: "Robert Schumann" },
        { role: "arranger", name: "A. Arranger" },
      ],
      rights: ["© 2020 Someone"],
      credits: [],
    });
  });

  it("reads the printed text with its placement", () => {
    expect(readDeclarations(printedScore).credits[0]).toEqual({
      types: [],
      lines: ["Praeludium 1"],
      fontSize: 24,
      justify: "center",
      defaultY: 1793.75,
      page: 1,
    });
  });

  it("joins the lines of a credit and reads its stated role", () => {
    expect(readDeclarations(printedScore).credits[1]).toMatchObject({
      types: ["composer"],
      lines: ["Johann Sebastian Bach", "1685 – 1750"],
      justify: "right",
    });
  });

  it("splits a credit at line breaks and falls back to its alignment", () => {
    expect(readDeclarations(printedScore).credits[2]).toMatchObject({
      lines: ["Title", "Subtitle"],
      justify: "left",
      page: 2,
    });
  });

  it("leaves out credits with no text", () => {
    expect(readDeclarations(printedScore).credits).toHaveLength(3);
  });

  it("leaves fields empty when the score declares nothing", () => {
    expect(readDeclarations("<score-partwise/>")).toEqual({
      workTitle: "",
      workNumber: "",
      movementTitle: "",
      movementNumber: "",
      creators: [],
      rights: [],
      credits: [],
    });
  });
});
