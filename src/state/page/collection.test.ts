import * as Collection from "#state/page/collection.ts";

describe("Page.Collection", () => {
  describe("creditText", () => {
    it("names a shared composer as written", () => {
      expect(
        Collection.creditText({ kind: "ComposedBy", value: "Schumann" }),
      ).toEqual("Schumann");
    });

    it("marks a shared arranger with arr.", () => {
      expect(
        Collection.creditText({ kind: "ArrangedBy", value: "Bartók" }),
      ).toEqual("arr. Bartók");
    });
  });
});
