import * as Prompt from "#state/assistant/prompt.ts";
import * as Declared from "#state/library/declared.ts";

describe("Assistant.Prompt.forPiece", () => {
  it("lists the file name and each declared detail on a line of its own", () => {
    const declared = {
      ...Declared.none,
      workTitle: "Prelude Op.28 No. 20",
      creators: [{ role: "composer", name: "Chopin" }],
      rights: ["Public domain"],
      credits: [
        {
          types: [],
          lines: ["Prelude", "Op. 28"],
          fontSize: undefined,
          justify: undefined,
          defaultY: undefined,
          page: 1,
        },
      ],
    };
    expect(Prompt.forPiece("prelude.mxl", declared).user).toEqual(
      [
        "File name: prelude.mxl",
        "Declared by the file:",
        "- work-title: Prelude Op.28 No. 20",
        "- rights: Public domain",
        "- creator (composer): Chopin",
        "- printed on the page: Prelude | Op. 28",
      ].join("\n"),
    );
  });

  it("says when the file declares nothing", () => {
    expect(Prompt.forPiece("score.mxl", Declared.none).user).toEqual(
      "File name: score.mxl\nDeclared by the file:\n- nothing",
    );
  });
});
