import * as CreditText from "#state/library/creditText.ts";

describe("Library.CreditText", () => {
  describe("isPlaceholder", () => {
    it("recognizes MuseScore's placeholder title, ignoring case", () => {
      expect(CreditText.isPlaceholder("Untitled Score")).toEqual(true);
    });

    it("accepts a real title", () => {
      expect(CreditText.isPlaceholder("Träumerei")).toEqual(false);
    });
  });

  describe("isRoleLine", () => {
    it("recognizes a rights line", () => {
      expect(CreditText.isRoleLine("(c) 2019 Ruth Okafor")).toEqual(true);
    });

    it("recognizes a pair of dates", () => {
      expect(CreditText.isRoleLine("1685 – 1750")).toEqual(true);
    });

    it("accepts a name", () => {
      expect(CreditText.isRoleLine("Johann Sebastian Bach")).toEqual(false);
    });
  });

  describe("arrangement", () => {
    it("reads a bare credit", () => {
      expect(CreditText.arrangement("arr. John Smith")).toEqual({
        before: "",
        arranger: "John Smith",
      });
    });

    it("reads a credit for an instrument", () => {
      expect(CreditText.arrangement("Arranged for piano by Jane Doe")).toEqual({
        before: "",
        arranger: "Jane Doe",
      });
    });

    it("ignores a word that only begins like the credit", () => {
      expect(
        CreditText.arrangement("Arrival of the Queen of Sheba"),
      ).toBeUndefined();
    });
  });

  describe("cleanName", () => {
    it("removes a prefix and dates", () => {
      expect(CreditText.cleanName("Music by Erik Satie (1866–1925)")).toEqual(
        "Erik Satie",
      );
    });
  });

  describe("isCatalogueNumber", () => {
    it("recognizes a Bach catalogue number", () => {
      expect(CreditText.isCatalogueNumber("BWV 846")).toEqual(true);
    });

    it("recognizes an opus with a number", () => {
      expect(CreditText.isCatalogueNumber("Op. 28, No. 20")).toEqual(true);
    });

    it("rejects a title", () => {
      expect(CreditText.isCatalogueNumber("Kinderszenen")).toEqual(false);
    });
  });
});
