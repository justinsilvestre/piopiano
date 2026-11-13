import { inputCheckText } from "#state/ui/inputCheck.ts";

describe("inputCheckText", () => {
  it("invites the user to play a key before any is heard", () => {
    expect(inputCheckText(undefined)).toEqual(
      "Play any key to check your keyboard",
    );
  });

  it("names the last note heard", () => {
    expect(inputCheckText(61)).toEqual("✓ Heard C♯4");
  });
});
