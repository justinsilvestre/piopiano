import { describe, expect, it } from "vitest";
import {
  type ConversionRow,
  manifestOf,
  rowsOfManifest,
  sourceNameOf,
} from "./beethoven-conversion";

const ROW: ConversionRow = {
  piece: "Piano_Sonatas/Beethoven,_Ludwig_van/Op002_No1/1",
  sourceFile: "01-1.mscx",
  sourceHash: "abc",
  converter: "MuseScore 4.5.2",
  scoreHash: "def",
  remarks: "converted",
};

describe("sourceNameOf", () => {
  it("names DCML's score file from the sonata and movement numbers", () => {
    expect(sourceNameOf('{ "sonata_number": 8, "movement": 1 }')).toBe(
      "08-1.mscx",
    );
  });
});

describe("manifestOf", () => {
  it("writes a header and one line per row", () => {
    expect(manifestOf([ROW]).split("\n")).toEqual([
      "piece\tsource_file\tsource_sha256\tconverter\tscore_sha256\tremarks",
      "Piano_Sonatas/Beethoven,_Ludwig_van/Op002_No1/1\t01-1.mscx\tabc\tMuseScore 4.5.2\tdef\tconverted",
      "",
    ]);
  });
});

describe("rowsOfManifest", () => {
  it("reads back the rows a manifest was written from", () => {
    expect(rowsOfManifest(manifestOf([ROW]))).toEqual([ROW]);
  });
});
