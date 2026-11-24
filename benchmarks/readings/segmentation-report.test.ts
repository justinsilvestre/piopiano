import { describe, expect, it } from "vitest";
import { segmentationTable } from "./segmentation-report.ts";

describe("segmentationTable", () => {
  it("writes each score as the share of the expert's time it leaves undivided, and a dash where there is no other expert", () => {
    expect(
      segmentationTable([
        {
          name: "Themes · One",
          scores: [
            {
              expert: "One",
              atTheTime: { time: 4, overSegmentation: 1, underSegmentation: 0 },
              hindsight: { time: 4, overSegmentation: 0, underSegmentation: 2 },
              otherExpert: undefined,
            },
          ],
        },
      ]),
    ).toContain("| Themes · One | 4.0 | 75.0% / 100.0% | 100.0% / 50.0% | – |");
  });
});
