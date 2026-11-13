/** The score of a scale or arpeggio at a level, which sets its speed and its time signature: 4/4 up to Level 4 and 2/2 from Level 5. */
import type { Piece } from "#state/library/piece.ts";
import * as Fingering from "#state/scales/fingering.ts";
import type { Tonality } from "#state/scales/item.ts";
import * as Item from "#state/scales/item.ts";
import * as MusicXml from "#state/scales/musicXml.ts";
import * as Pitches from "#state/scales/pitches.ts";
import * as Speed from "#state/scales/speed.ts";
import type { Key } from "#state/score/key.ts";

export function musicXml(level: number, item: Item.Item): string {
  const steps = Pitches.steps(item);
  const fingers = Fingering.fingers(item, steps);
  const [beats, beatType] = level >= 5 ? [2, 2] : [4, 4];
  return MusicXml.write({
    title: Item.name(item),
    key: keyOf(item),
    beats,
    beatType,
    beatsPerMinute: Speed.beatsPerMinute(level, item),
    right: steps.right,
    left: steps.left,
    fingers: {
      right: Fingering.printed(steps.right, fingers.right),
      left: Fingering.printed(steps.left, fingers.left),
    },
  });
}

/**
 * The key whose signature the score is written in. A dominant seventh is written in the major key it belongs to;
 * chromatic, whole-tone, and diminished-seventh shapes have no key.
 */
function keyOf(item: Item.Item): Key | undefined {
  const inKey = (tonality: Tonality): Key => ({
    tonic: item.start,
    mode: tonality.kind === "Major" ? "Major" : "Minor",
  });
  const shape = item.shape;
  switch (shape.kind) {
    case "Scale":
      return inKey(shape.value);
    case "Arpeggio":
      return inKey(shape.tonality);
    case "ScaleInThirds":
    case "ScaleInSixths":
    case "DominantSeventh":
      return inKey({ kind: "Major" });
    case "Chromatic":
    case "WholeTone":
    case "DiminishedSeventh":
      return undefined;
  }
}

/** The score as a piece that can be opened with its score but is never stored. Its id is the item's id, and its title the item's name. */
export function piece(level: number, item: Item.Item): Piece {
  return {
    id: Item.id(item),
    title: Item.name(item),
    composer: "",
    arranger: "",
    genre: undefined,
    period: undefined,
    fileName: "",
    musicXml: musicXml(level, item),
    chosenKey: undefined,
    filledByAssistant: [],
    addedAt: 0,
    lastOpenedAt: 0,
    edition: undefined,
  };
}
