import { withDesktopApp } from "./desktopApp.ts";
import { click, textOf } from "./webDriver.ts";

describe("The desktop app", () => {
  it("opens on Home", async () => {
    const heading = await withDesktopApp((session) =>
      textOf(session, "css selector", "main h2"),
    );
    expect(heading).toBe("Welcome to Piopiano");
  });

  it("draws the score of a built-in piece", async () => {
    const score = await withDesktopApp(async (session) => {
      await click(session, "partial link text", "Easy Classics");
      await click(session, "partial link text", "Ode to Joy");
      return textOf(session, "css selector", ".score-area svg");
    });
    expect(score).toContain("Piano");
  });
});
