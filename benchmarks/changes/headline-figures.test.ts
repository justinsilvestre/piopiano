import { describe, expect, it } from "vitest";
import { headlineTable } from "./headline-figures";

const agreeing = (offered: number, preferred: number) => ({
  "By kind › Where the experts agree": {
    "Mozart sonata movements · Chord": {
      "Offered in hindsight": offered,
      "Preferred in hindsight": preferred,
    },
  },
});

describe("headlineTable", () => {
  it("gives a figure before and after, with the change", () => {
    expect(headlineTable(agreeing(93.5, 84.2), agreeing(93.5, 84.6))).toContain(
      "| Preferred where the experts agree (%) | 84.2 | 84.6 | +0.4 |",
    );
  });

  it("gives the time not offered as 100 less the share offered", () => {
    expect(headlineTable(agreeing(93.5, 84.2), agreeing(93.7, 84.2))).toContain(
      "| Not offered in hindsight where the experts agree (%) | 6.5 | 6.3 | -0.2 |",
    );
  });

  it("writes a dash for a figure a summary lacks", () => {
    expect(headlineTable({}, agreeing(93.5, 84.2))).toContain(
      "| Preferred where the experts agree (%) | – | 84.2 | – |",
    );
  });
});
