import * as D from "#core/decode.ts";
import { ok } from "#core/result.ts";
import * as BuiltIn from "#state/library/builtIn.ts";

const entry: BuiltIn.Entry = {
  id: "bach-minuet",
  file: "bach-minuet.mxl",
  title: "Minuet",
  composer: "J. S. Bach",
  arranger: "",
  license: "Public domain",
  source: "https://example.org/minuet",
  genre: undefined,
  period: undefined,
};

const categorized: BuiltIn.Entry = {
  ...entry,
  genre: "Classical",
  period: "Baroque",
};

const choice: BuiltIn.Choice = {
  id: "bach-minuet",
  chosenKey: { kind: "ChoseNoKey" },
  lastOpenedAt: 7,
};

const manifest =
  '[{"id": "bach-minuet", "file": "bach-minuet.mxl", "title": "Minuet", "composer": "J. S. Bach", "arranger": "", "license": "Public domain", "source": "https://example.org/minuet"}]';

const categorizedManifest =
  '[{"id": "bach-minuet", "file": "bach-minuet.mxl", "title": "Minuet", "composer": "J. S. Bach", "arranger": "", "license": "Public domain", "source": "https://example.org/minuet", "genre": "Classical", "period": "Baroque"}]';

describe("Library.BuiltIn", () => {
  describe("manifestDecoder", () => {
    it("reads the entries of the manifest, without a genre or period when they have none", () => {
      expect(D.decodeString(BuiltIn.manifestDecoder, manifest)).toEqual(
        ok([entry]),
      );
    });

    it("reads the genre and period of an entry", () => {
      expect(
        D.decodeString(BuiltIn.manifestDecoder, categorizedManifest),
      ).toEqual(ok([categorized]));
    });
  });

  describe("toPiece", () => {
    it("gives the piece its edition", () => {
      expect(BuiltIn.toPiece([], entry).edition).toEqual({
        file: "bach-minuet.mxl",
        license: "Public domain",
        source: "https://example.org/minuet",
      });
    });

    it("gives the piece the genre of its entry", () => {
      expect(BuiltIn.toPiece([], categorized).genre).toEqual("Classical");
    });

    it("gives the piece the period of its entry", () => {
      expect(BuiltIn.toPiece([], categorized).period).toEqual("Baroque");
    });

    it("leaves the MusicXML out until the piece is opened", () => {
      expect(BuiltIn.toPiece([], entry).musicXml).toEqual("");
    });

    describe("when the user has made choices for the piece", () => {
      it("applies the chosen key", () => {
        expect(BuiltIn.toPiece([choice], entry).chosenKey).toEqual({
          kind: "ChoseNoKey",
        });
      });

      it("applies when it was last opened", () => {
        expect(BuiltIn.toPiece([choice], entry).lastOpenedAt).toEqual(7);
      });
    });
  });

  describe("choiceOf", () => {
    it("keeps the choices of a built-in piece", () => {
      expect(BuiltIn.choiceOf(BuiltIn.toPiece([choice], entry))).toEqual(
        choice,
      );
    });

    it("keeps nothing for a piece the user added", () => {
      const piece = BuiltIn.toPiece([], entry);
      expect(
        BuiltIn.choiceOf({ ...piece, edition: undefined }),
      ).toBeUndefined();
    });
  });

  describe("a choice when encoded and decoded", () => {
    it("is the same choice", () => {
      expect(
        D.decodeValue(BuiltIn.choiceDecoder, BuiltIn.encodeChoice(choice)),
      ).toEqual(ok(choice));
    });
  });
});
