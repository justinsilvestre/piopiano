import { z } from "zod";
import { ok } from "#core/result.ts";
import { maybe, parse, parseJson } from "#core/schema.ts";
import * as Detail from "#state/library/detail.ts";
import * as Piece from "#state/library/piece.ts";

const piece = {
  id: "p",
  title: "Study",
  composer: "",
  arranger: "",
  genre: undefined,
  period: undefined,
  fileName: "study.musicxml",
  musicXml: "<score/>",
  chosenKey: undefined,
  filledByAssistant: [],
  addedAt: 1,
  lastOpenedAt: 2,
  edition: undefined,
} satisfies Piece.Piece as Piece.Piece;

const details = {
  title: "Study",
  composer: "",
  arranger: "",
  genre: undefined,
  period: undefined,
} satisfies Piece.Details as Piece.Details;

const storedBeforeKeys =
  '{"id": "p", "title": "Study", "composer": "", "fileName": "study.musicxml", "musicXml": "<score/>", "addedAt": 1, "lastOpenedAt": 2}';

describe("Library.Piece", () => {
  describe("wasOpened", () => {
    it("is true once the piece was opened after it was added", () => {
      expect(Piece.wasOpened(piece)).toBe(true);
    });

    it("is false while the piece has been opened only by being added", () => {
      expect(Piece.wasOpened({ ...piece, lastOpenedAt: 1 })).toBe(false);
    });
  });

  describe("decoder", () => {
    it("reads a piece stored before keys and details could be chosen as having none of them", () => {
      expect(parseJson(Piece.schema, storedBeforeKeys)).toEqual(ok(piece));
    });

    it("reads back the arranger, genre, period, and the details the assistant filled in", () => {
      const detailed: Piece.Piece = {
        ...piece,
        arranger: "J. Smith",
        genre: "Classical",
        period: "Romantic",
        filledByAssistant: [{ detail: "Composer", source: "FromKnownWork" }],
      };
      expect(parse(Piece.schema, Piece.encode(detailed))).toEqual(ok(detailed));
    });

    it("reads back a chosen key", () => {
      const chosen: Piece.Piece = {
        ...piece,
        chosenKey: {
          kind: "ChoseKey",
          tonic: { letter: "F", alteration: 1 },
          mode: "Minor",
        },
      };
      expect(parse(Piece.schema, Piece.encode(chosen))).toEqual(ok(chosen));
    });

    it("reads back a choice of no key", () => {
      const chosen: Piece.Piece = {
        ...piece,
        chosenKey: { kind: "ChoseNoKey" },
      };
      expect(parse(Piece.schema, Piece.encode(chosen))).toEqual(ok(chosen));
    });
  });

  describe("inCategory", () => {
    it("accepts any piece when nothing is chosen", () => {
      expect(Piece.inCategory(undefined, undefined, piece)).toEqual(true);
    });

    it("accepts a piece of the chosen genre", () => {
      expect(
        Piece.inCategory("Jazz", undefined, { ...piece, genre: "Jazz" }),
      ).toEqual(true);
    });

    it("rejects a piece of another genre", () => {
      expect(
        Piece.inCategory("Jazz", undefined, { ...piece, genre: "Pop" }),
      ).toEqual(false);
    });

    it("rejects a piece without a period when a period is chosen", () => {
      expect(Piece.inCategory(undefined, "Baroque", piece)).toEqual(false);
    });

    it("requires both the genre and the period when both are chosen", () => {
      expect(
        Piece.inCategory("Classical", "Baroque", {
          ...piece,
          genre: "Classical",
          period: "Romantic",
        }),
      ).toEqual(false);
    });
  });

  describe("matches", () => {
    it("finds a piece by its arranger", () => {
      expect(
        Piece.matches("smith", { ...piece, arranger: "J. Smith" }),
      ).toEqual(true);
    });
  });

  describe("setDetails", () => {
    it("trims the text the user typed", () => {
      expect(
        Piece.setDetails({ ...details, composer: "  Erik Satie " }, piece)
          .composer,
      ).toEqual("Erik Satie");
    });

    it("keeps the period of a classical piece", () => {
      expect(
        Piece.setDetails(
          { ...details, genre: "Classical", period: "Baroque" },
          piece,
        ).period,
      ).toEqual("Baroque");
    });

    it("drops the period of a piece in another genre", () => {
      expect(
        Piece.setDetails(
          { ...details, genre: "Jazz", period: "Baroque" },
          piece,
        ).period,
      ).toBeUndefined();
    });

    it("marks the details the assistant filled in as reviewed", () => {
      expect(
        Piece.setDetails(details, {
          ...piece,
          filledByAssistant: [{ detail: "Genre", source: "FromKnownWork" }],
        }).filledByAssistant,
      ).toEqual([]);
    });
  });

  describe("Library.Detail.describeFilled", () => {
    it("groups the details by where they came from", () => {
      expect(
        Detail.describeFilled([
          { detail: "Title", source: "FromFileName" },
          { detail: "Composer", source: "FromKnownWork" },
          { detail: "Genre", source: "FromKnownWork" },
          { detail: "Period", source: "FromKnownWork" },
        ]),
      ).toEqual(
        "title from the file name; composer, genre, and period from its knowledge of the work",
      );
    });
  });

  describe("encode", () => {
    it("leaves out the chosen key when there is none", () => {
      expect(
        parse(
          maybe(
            z
              .object({ chosenKey: z.unknown() })
              .transform((record) => record.chosenKey),
          ),
          Piece.encode(piece),
        ),
      ).toEqual(ok(undefined));
    });
  });
});
