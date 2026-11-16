// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { LikelihoodMeter } from "#view/ui/LikelihoodMeter.tsx";

const meter = () => screen.getByRole("img");

describe("LikelihoodMeter", () => {
  it("names how likely the reading is", () => {
    render(<LikelihoodMeter likelihood={0.5} />);
    expect(meter().getAttribute("aria-label")).toBe("Likelihood 50 out of 100");
  });

  it("shows the same words in its tooltip", () => {
    render(<LikelihoodMeter likelihood={1} before={0.92} />);
    expect(meter().querySelector(".likelihood-meter-tip")?.textContent).toBe(
      "Likelihood 100 out of 100, up from 92 before this note",
    );
  });

  describe("when the note made the reading likelier", () => {
    it("draws the part it gained", () => {
      render(<LikelihoodMeter likelihood={0.44} before={0.19} />);
      expect(meter().querySelector(".likelihood-meter-gain")).toBeTruthy();
    });
  });

  describe("when the note made the reading less likely", () => {
    it("draws the part it lost", () => {
      render(<LikelihoodMeter likelihood={0.21} before={0.29} />);
      expect(meter().querySelector(".likelihood-meter-loss")).toBeTruthy();
    });
  });

  describe("when the note left the reading as likely as it was", () => {
    it("draws no change", () => {
      render(<LikelihoodMeter likelihood={0.5} before={0.5} />);
      expect(
        meter().querySelector(".likelihood-meter-gain, .likelihood-meter-loss"),
      ).toBeNull();
    });
  });
});
