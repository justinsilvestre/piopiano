import * as Genre from "#state/library/genre.ts";

describe("Library.Genre", () => {
  describe("mostCommonFirst", () => {
    it("gives each genre once", () => {
      expect(Genre.mostCommonFirst(["Folk", "Folk", "Folk"])).toEqual(["Folk"]);
    });

    it("puts the most common genre first", () => {
      expect(Genre.mostCommonFirst(["Classical", "Folk", "Folk"])).toEqual([
        "Folk",
        "Classical",
      ]);
    });

    it("keeps equally common genres in their usual order", () => {
      expect(Genre.mostCommonFirst(["Folk", "Classical"])).toEqual([
        "Classical",
        "Folk",
      ]);
    });

    it("gives nothing for no genres", () => {
      expect(Genre.mostCommonFirst([])).toEqual([]);
    });
  });
});
