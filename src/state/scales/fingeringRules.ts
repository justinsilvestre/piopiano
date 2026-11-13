/** How a hand fingers each note of a shape, as the fingering source gives it. Fingers are numbered from 1 for the thumb to 5 for the little finger. */
import { modBy } from "#core/basics.ts";
import { member } from "#core/list.ts";
import * as Source from "#state/scales/fingeringSource.ts";
import type { Inversion, Item, Tonality } from "#state/scales/item.ts";
import * as Ladder from "#state/scales/ladder.ts";
import type { Direction, Pitch } from "#state/scales/pitch.ts";
import type { Hand } from "#state/score/hand.ts";
import type { Letter, Spelling } from "#state/score/key.ts";
import * as Key from "#state/score/key.ts";

/**
 * The finger a hand plays a note with, given the direction the line is moving in when it leaves the note.
 * Shapes the source does not finger, and keys it does not list, have none.
 */
export function fingerOf(
  item: Item,
  hand: Hand,
): ((direction: Direction, pitch: Pitch) => number) | undefined {
  const shape = item.shape;
  switch (shape.kind) {
    case "Scale": {
      const anchors = scaleAnchors(shape.value)(keyName(item.start));
      return anchors === undefined
        ? undefined
        : (direction, pitch) =>
            scaleFinger(item, hand, anchors, direction, pitch);
    }
    case "Arpeggio": {
      const rows = arpeggioRows(shape.tonality)(keyName(item.start));
      const row = rows?.[inversionIndex(shape.inversion)];
      return row === undefined
        ? undefined
        : (direction, pitch) =>
            arpeggioFinger(item, hand, row, direction, pitch);
    }
    case "DominantSeventh": {
      const thumbs = Source.dominantSeventh(keyName(item.start));
      return thumbs === undefined
        ? undefined
        : (direction, pitch) =>
            thumbFinger(item, forHand(hand, thumbs), direction, pitch);
    }
    case "DiminishedSeventh": {
      const thumbs = Source.diminishedSeventh(keyName(item.start));
      return thumbs === undefined
        ? undefined
        : (direction, pitch) =>
            thumbFinger(item, forHand(hand, thumbs), direction, pitch);
    }
    case "Chromatic":
      return (_direction, pitch) => chromaticFinger(hand, pitch);
    default:
      return undefined;
  }
}

function scaleAnchors(
  tonality: Tonality,
): (key: string) => Source.Anchors | undefined {
  if (tonality.kind === "Major") return Source.majorScale;
  switch (tonality.value) {
    case "Harmonic":
      return Source.minorScale.harmonic;
    case "Melodic":
      return Source.minorScale.melodic;
    case "Natural":
      return (key) => {
        const anchors = Source.minorScale.melodic(key);
        return anchors === undefined
          ? undefined
          : {
              right: both(anchors.right.down),
              left: both(anchors.left.down),
            };
      };
  }
}

function both(note: string): Readonly<{ up: string; down: string }> {
  return { up: note, down: note };
}

/** A scale is fingered in groups of three and four notes, the group of four ending on the fourth finger. */
function scaleFinger(
  item: Item,
  hand: Hand,
  anchors: Source.Anchors,
  direction: Direction,
  pitch: Pitch,
): number {
  const [anchor, fromAnchor] =
    hand === "RightHand"
      ? ([anchors.right, [4, 1, 2, 3, 1, 2, 3]] as const)
      : ([anchors.left, [4, 3, 2, 1, 3, 2, 1]] as const);
  const anchorNote = direction === "Up" ? anchor.up : anchor.down;
  return inCycle(
    ladderPitchClasses(item, direction),
    fromAnchor,
    pitchClassOfName(anchorNote),
    pitch,
  );
}

/** An arpeggio is fingered in groups of three, the right hand's ending and the left hand's starting on the source's third or fourth finger. */
function arpeggioFinger(
  item: Item,
  hand: Hand,
  [right, left]: Source.ArpeggioRow,
  direction: Direction,
  pitch: Pitch,
): number {
  const [[note, finger], fromAnchor] =
    hand === "RightHand"
      ? ([right, (k: number) => [k, 1, 2]] as const)
      : ([left, (k: number) => [k, 2, 1]] as const);
  return inCycle(
    ladderPitchClasses(item, direction),
    fromAnchor(finger),
    pitchClassOfName(note),
    pitch,
  );
}

/** A seventh chord is fingered in groups of four, starting from the thumb: 1 2 3 4 in the right hand and, going up, 4 3 2 1 in the left. */
function thumbFinger(
  item: Item,
  [hand, thumb]: readonly [Hand, string],
  direction: Direction,
  pitch: Pitch,
): number {
  const fromThumb = hand === "RightHand" ? [1, 2, 3, 4] : [1, 4, 3, 2];
  return inCycle(
    ladderPitchClasses(item, direction),
    fromThumb,
    pitchClassOfName(thumb),
    pitch,
  );
}

function forHand(
  hand: Hand,
  thumbs: Readonly<{ right: string; left: string }>,
): readonly [Hand, string] {
  return hand === "RightHand" ? [hand, thumbs.right] : [hand, thumbs.left];
}

/** The third finger on every black key; on white keys the thumb, except the second finger on C and F in the right hand and on E and B in the left. */
function chromaticFinger(hand: Hand, pitch: Pitch): number {
  const pitchClass = Key.pitchClassOf(pitch.spelling);
  if (member(pitchClass, [1, 3, 6, 8, 10])) return 3;
  if (member(pitchClass, secondFingerKeys(hand))) return 2;
  return 1;
}

function secondFingerKeys(hand: Hand): readonly number[] {
  return hand === "RightHand" ? [0, 5] : [4, 11];
}

/** The finger of a note found by how many notes of the shape it lies above the anchor, counting round the octave. */
function inCycle(
  pitchClasses: readonly number[],
  fromAnchor: readonly number[],
  anchor: number,
  pitch: Pitch,
): number {
  const indexOf = (pitchClass: number): number => {
    const index = pitchClasses.indexOf(pitchClass);
    return index === -1 ? 0 : index;
  };
  const distance = modBy(
    pitchClasses.length,
    indexOf(Key.pitchClassOf(pitch.spelling)) - indexOf(anchor),
  );
  return fromAnchor[distance] ?? 1;
}

/** The pitch classes of one octave of the shape, in order, as written going in the given direction. */
function ladderPitchClasses(item: Item, direction: Direction): number[] {
  const ladder = Ladder.forShape(item.shape, item.start, item.start);
  const pitchClasses: number[] = [];
  for (let rung = 0; rung <= ladder.perOctave - 1; rung++)
    pitchClasses.push(Key.pitchClassOf(ladder.at(direction, rung).spelling));
  return pitchClasses;
}

function arpeggioRows(
  tonality: Tonality,
): (key: string) => readonly Source.ArpeggioRow[] | undefined {
  return tonality.kind === "Major"
    ? Source.arpeggio.major
    : Source.arpeggio.minor;
}

function inversionIndex(inversion: Inversion): number {
  switch (inversion) {
    case "RootPosition":
      return 0;
    case "FirstInversion":
      return 1;
    case "SecondInversion":
      return 2;
  }
}

/** A key's name as the source tables write it, such as "F#" or "Bb". */
function keyName(spelling: Spelling): string {
  return (
    letterName(spelling.letter) +
    (spelling.alteration > 0
      ? "#".repeat(spelling.alteration)
      : "b".repeat(-spelling.alteration))
  );
}

function pitchClassOfName(name: string): number {
  const letter = name.slice(0, 1);
  const alteration =
    [...name].filter((char) => char === "#").length -
    [...name.slice(1)].filter((char) => char === "b").length;
  return modBy(12, letterPitchClass(letter) + alteration);
}

function letterPitchClass(letter: string): number {
  switch (letter) {
    case "D":
      return 2;
    case "E":
      return 4;
    case "F":
      return 5;
    case "G":
      return 7;
    case "A":
      return 9;
    case "B":
      return 11;
    default:
      return 0;
  }
}

function letterName(letter: Letter): string {
  return letter;
}
