import * as SortMenu from "#state/page/librarySortMenu.ts";

describe("Page.LibrarySortMenu", () => {
  describe("sortLabel", () => {
    it("says grades go from easiest", () => {
      expect(SortMenu.sortLabel("Grade")).toEqual("Grade, easiest first");
    });

    it("names other sorts as they are", () => {
      expect(SortMenu.sortLabel("Title")).toEqual("Title");
    });
  });
});
