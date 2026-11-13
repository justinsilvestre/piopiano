// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { ShowMore } from "#view/ui/ShowMore.tsx";

function shown(count: number) {
  return (
    <ShowMore onPress={() => {}} plural="pieces" shown={count} total={10} />
  );
}

describe("Ui.ShowMore", () => {
  describe("when part of the list is shown", () => {
    it("offers to show more", () => {
      render(shown(6));
      expect(screen.getByRole("button").textContent).toContain("Show more");
    });

    it("says how much of the list is shown", () => {
      render(shown(6));
      expect(screen.getByText("Showing 6 of 10 pieces")).toBeTruthy();
    });
  });

  describe("when the whole list is shown", () => {
    it("leaves out the button", () => {
      render(<div>{shown(10)}</div>);
      expect(screen.queryByRole("button")).toBeNull();
    });
  });
});
