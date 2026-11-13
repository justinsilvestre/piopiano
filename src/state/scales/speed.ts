/**
 * The speed ABRSM recommends for an item at a level.
 */
import { equals } from "#core/equals.ts";
import type { Hands, Item } from "#state/scales/item.ts";

/**
 * ABRSM's recommended beats per minute for one grade, by kind of item.
 * A kind the grade does not ask for has no speed of its own.
 */
type Beats = Readonly<{
  scales: number;
  arpeggios: number;
  apart: number | undefined;
  inThirds: number | undefined;
  inSixths: number | undefined;
}>;

/** How many eighth notes per second the item is played at, at the level. */
export function notesPerSecond(level: number, item: Item): number {
  return (beatsPerMinute(level, item) * eighthNotesPerBeat(level)) / 60;
}

/**
 * The click's beats per minute at the level, as ABRSM gives it: quarter-note beats up to Level 4 and half-note beats from Level 5.
 * This is the tempo of the score's tempo mark and the one recorded with an attempt.
 */
export function beatsPerMinute(level: number, item: Item): number {
  const beats = beatsAt(level);
  const orScales = (value: number | undefined) => value ?? beats.scales;
  switch (item.shape.kind) {
    case "ScaleInThirds":
      return orScales(beats.inThirds);
    case "ScaleInSixths":
      return orScales(beats.inSixths);
    case "Arpeggio":
      return beats.arpeggios;
    case "DominantSeventh":
      return beats.arpeggios;
    case "DiminishedSeventh":
      return beats.arpeggios;
    default:
      return isApart(item.hands) ? orScales(beats.apart) : beats.scales;
  }
}

function eighthNotesPerBeat(level: number): number {
  return level <= 4 ? 2 : 4;
}

/** Tells whether the hands play in similar motion, starting on different notes, as in a scale a third or a sixth apart. */
function isApart(hands: Hands): boolean {
  return (
    hands.kind === "Together" &&
    hands.motion === "Similar" &&
    !equals(hands.left, hands.right)
  );
}

/**
 * The speeds of ABRSM's page 14: in quarter-note beats up to Grade 4 and half-note beats from Grade 5.
 * Scales in thirds use the legato speed, and scales in sixths the staccato speed, the only one given.
 */
function beatsAt(level: number): Beats {
  const plain = (scales: number, arpeggios: number): Beats => ({
    scales,
    arpeggios,
    apart: undefined,
    inThirds: undefined,
    inSixths: undefined,
  });
  switch (level) {
    case 0:
      return plain(54, 52);
    case 1:
      return plain(60, 58);
    case 2:
      return plain(66, 63);
    case 3:
      return plain(80, 72);
    case 4:
      return plain(100, 80);
    case 5:
      return plain(60, 44);
    case 6:
      return plain(72, 50);
    case 7:
      return {
        scales: 80,
        arpeggios: 56,
        apart: 60,
        inThirds: 46,
        inSixths: undefined,
      };
    default:
      return {
        scales: 88,
        arpeggios: 66,
        apart: 60,
        inThirds: 52,
        inSixths: 54,
      };
  }
}
