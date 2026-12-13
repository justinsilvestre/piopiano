import { describe, expect, it } from "vitest";
import { graced, note, ornamented } from "#state/fixtures.ts";
import {
  isKeyOf,
  ornamentKeysOf,
  ornamentStartKeysOf,
} from "#state/score/ornamentKeys.ts";

describe("ornamentKeysOf", () => {
  it("adds the keys a half step and a whole step above a trilled note", () => {
    expect(ornamentKeysOf(ornamented("Trill", note("RightHand", 60)))).toEqual([
      61, 62,
    ]);
  });

  it("adds the keys above a note with an upper mordent", () => {
    expect(
      ornamentKeysOf(ornamented("UpperMordent", note("RightHand", 60))),
    ).toEqual([61, 62]);
  });

  it("adds the keys below a note with a lower mordent", () => {
    expect(
      ornamentKeysOf(ornamented("LowerMordent", note("RightHand", 60))),
    ).toEqual([59, 58]);
  });

  it("adds the keys on both sides of a note with a turn", () => {
    expect(ornamentKeysOf(ornamented("Turn", note("RightHand", 60)))).toEqual([
      61, 62, 59, 58,
    ]);
  });

  it("adds the keys of the grace notes that lead into a note", () => {
    expect(ornamentKeysOf(graced([64, 62], note("RightHand", 60)))).toEqual([
      64, 62,
    ]);
  });

  it("adds the keys of both a trill and the grace notes before it", () => {
    const trill = ornamented("Trill", note("RightHand", 60));
    expect(ornamentKeysOf({ ...trill, graceMidis: [59, 60] })).toEqual([
      61, 62, 59,
    ]);
  });

  it("adds no keys to a plain note", () => {
    expect(ornamentKeysOf(note("RightHand", 60))).toEqual([]);
  });
});

describe("ornamentStartKeysOf", () => {
  it("gives the keys above a trilled note", () => {
    expect(
      ornamentStartKeysOf(ornamented("Trill", note("RightHand", 60))),
    ).toEqual([61, 62]);
  });

  it("gives no keys for grace notes", () => {
    expect(ornamentStartKeysOf(graced([62], note("RightHand", 60)))).toEqual(
      [],
    );
  });
});

describe("isKeyOf", () => {
  it("accepts the note's own key", () => {
    expect(isKeyOf(60, note("RightHand", 60))).toBe(true);
  });

  it("accepts a key its ornament adds", () => {
    expect(isKeyOf(62, ornamented("Trill", note("RightHand", 60)))).toBe(true);
  });

  it("rejects a key on the other side of its ornament", () => {
    expect(isKeyOf(59, ornamented("Trill", note("RightHand", 60)))).toBe(false);
  });
});
