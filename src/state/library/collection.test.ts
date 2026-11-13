import { ok } from "#core/result.ts";
import { parseJson } from "#core/schema.ts";
import * as Collection from "#state/library/collection.ts";

const album = {
  id: "album",
  title: "Album",
  description: "Short pieces.",
  pieces: ["melody", "song", "march"],
} satisfies Collection.Collection;

const studies = {
  id: "studies",
  title: "Studies",
  description: "Exercises.",
  pieces: ["study"],
} satisfies Collection.Collection;

describe("Library.Collection", () => {
  describe("membership", () => {
    it("finds the collection of a piece", () => {
      expect(Collection.membership([album, studies]).get("song")?.id).toEqual(
        "album",
      );
    });

    it("finds no collection for a piece in none", () => {
      expect(
        Collection.membership([album, studies]).get("own-piece"),
      ).toBeUndefined();
    });
  });

  describe("presentPieces", () => {
    it("gives the pieces in the order of the set, leaving out those not present", () => {
      expect(
        Collection.presentPieces(
          new Map([
            ["march", 3],
            ["melody", 1],
          ]),
          album,
        ),
      ).toEqual([1, 3]);
    });
  });

  describe("countAmong", () => {
    it("counts the practiced pieces of a collection", () => {
      expect(
        Collection.countAmong(new Set(["song", "march", "study"]), album),
      ).toEqual(2);
    });
  });

  describe("decoder", () => {
    it("reads a collection without a description as having an empty one", () => {
      expect(
        parseJson(
          Collection.schema,
          '{"id": "studies", "title": "Studies", "pieces": ["study"]}',
        ),
      ).toEqual(ok({ ...studies, description: "" }));
    });
  });
});
