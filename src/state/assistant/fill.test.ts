import * as Fill from "#state/assistant/fill.ts";
import type { Proposal, Proposals } from "#state/assistant/reply.ts";
import type { FileDetails } from "#state/library/fileDetails.ts";
import type { Piece } from "#state/library/piece.ts";

const fromFile = {
  title: "Prelude Op.28 No. 20",
  composer: "Chopin",
  arranger: "",
} satisfies FileDetails;

const piece = {
  id: "p",
  title: fromFile.title,
  composer: fromFile.composer,
  arranger: "",
  genre: undefined,
  period: undefined,
  fileName: "prelude.mxl",
  musicXml: "",
  chosenKey: undefined,
  filledByAssistant: [],
  addedAt: 0,
  lastOpenedAt: 0,
  edition: undefined,
} satisfies Piece;

const none = {
  title: undefined,
  composer: undefined,
  arranger: undefined,
  genre: undefined,
  period: undefined,
} satisfies Proposals;

const known = <A>(value: A): Proposal<A> => ({
  value,
  source: "FromKnownWork",
});

describe("Assistant.Fill", () => {
  describe("fill", () => {
    it("replaces the file's composer with a fuller form of the same", () => {
      expect(
        Fill.fill(
          fromFile,
          { ...none, composer: known("Frédéric Chopin") },
          piece,
        ).composer,
      ).toEqual("Frédéric Chopin");
    });

    it("keeps the file's composer rather than a different one", () => {
      expect(
        Fill.fill(fromFile, { ...none, composer: known("Franz Liszt") }, piece)
          .composer,
      ).toEqual("Chopin");
    });

    it("keeps a composer the user typed", () => {
      expect(
        Fill.fill(
          fromFile,
          { ...none, composer: known("Frédéric Chopin") },
          { ...piece, composer: "F. Chopin" },
        ).composer,
      ).toEqual("F. Chopin");
    });

    it("fills in an empty arranger", () => {
      expect(
        Fill.fill(fromFile, { ...none, arranger: known("J. Smith") }, piece)
          .arranger,
      ).toEqual("J. Smith");
    });

    it("replaces a title that stands in for a missing one with the file name", () => {
      expect(
        Fill.fill(
          { ...fromFile, title: "" },
          { ...none, title: known("Träumerei") },
          { ...piece, title: "traumerei.mxl", fileName: "traumerei.mxl" },
        ).title,
      ).toEqual("Träumerei");
    });

    it("fills in the genre and period", () => {
      const filled = Fill.fill(
        fromFile,
        { ...none, genre: known("Classical"), period: known("Romantic") },
        piece,
      );
      expect([filled.genre, filled.period]).toEqual(["Classical", "Romantic"]);
    });

    it("keeps a genre the user chose", () => {
      expect(
        Fill.fill(
          fromFile,
          { ...none, genre: known("Classical") },
          { ...piece, genre: "Exercise" },
        ).genre,
      ).toEqual("Exercise");
    });

    it("adds no period to a piece the user put in another genre", () => {
      expect(
        Fill.fill(
          fromFile,
          { ...none, period: known("Modern") },
          { ...piece, genre: "Jazz" },
        ).period,
      ).toEqual(undefined);
    });

    it("records each detail it filled in with where it came from", () => {
      expect(
        Fill.fill(
          fromFile,
          {
            ...none,
            composer: known("Frédéric Chopin"),
            arranger: known("Chopin"),
            genre: { value: "Classical", source: "FromFile" },
          },
          { ...piece, arranger: "Typed" },
        ).filledByAssistant,
      ).toEqual([
        { detail: "Composer", source: "FromKnownWork" },
        { detail: "Genre", source: "FromFile" },
      ]);
    });
  });

  describe("adoptAll", () => {
    it("takes on every proposal and keeps the rest", () => {
      expect(
        Fill.adoptAll(
          { ...none, composer: known("Frédéric Chopin") },
          {
            title: "Prelude",
            composer: "Chopin",
            arranger: "",
            genre: "Classical",
            period: undefined,
          },
        ),
      ).toEqual({
        title: "Prelude",
        composer: "Frédéric Chopin",
        arranger: "",
        genre: "Classical",
        period: undefined,
      });
    });
  });
});
