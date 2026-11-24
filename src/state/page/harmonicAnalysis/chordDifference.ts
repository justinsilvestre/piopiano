/** The line that says how a reading in a group of rival chords differs from the chords heard over the same stretch. */
import * as Position from "#state/harmonicAnalysis/position.ts";
import {
  overlaps,
  pitchClassesDifferingIn,
  type Sonority,
} from "#state/page/harmonicAnalysis/chordGroups.ts";

/** How the reading differs from the chords heard, as said to a learner, such as "Without the G, from beat 3 of m. 30". */
export function differenceOf(
  reading: Sonority,
  heard: readonly Sonority[],
  meter: Position.Meter,
): string {
  const under = heard
    .filter((each) => overlaps(each, reading))
    .sort((one, other) => one.start - other.start);
  if (reading.parts.length > 0) return successionDifference(reading, under);
  const closest = closestTo(reading, under);
  if (closest === undefined) return `${reading.label}, heard on its own`;
  if (reading.label === closest.label)
    return sameChordDifference(reading, closest, under, meter);
  return `${notesDifference(reading, closest)}${stretchDifference(reading, closest, meter)}`;
}

/** The chord heard whose notes come nearest the reading's, and of those the one it shares the most time with. */
function closestTo(
  reading: Sonority,
  under: readonly Sonority[],
): Sonority | undefined {
  const shared = (other: Sonority) =>
    Math.min(reading.end, other.end) - Math.max(reading.start, other.start);
  return [...under].sort(
    (one, other) =>
      pitchClassesDifferingIn(reading, one).length -
        pitchClassesDifferingIn(reading, other).length ||
      shared(other) - shared(one),
  )[0];
}

function sameChordDifference(
  reading: Sonority,
  closest: Sonority,
  under: readonly Sonority[],
  meter: Position.Meter,
): string {
  if (
    Math.abs(reading.start - closest.start) > TOLERANCE ||
    reading.end < closest.end - TOLERANCE
  )
    return `The same chord${stretchDifference(reading, closest, meter)}`;
  const later = under.filter((each) => each.start >= closest.end - TOLERANCE);
  const lastEnd = Math.max(closest.end, ...later.map((each) => each.end));
  if (later.length > 0 && reading.end >= lastEnd - TOLERANCE)
    return `${reading.label} held through ${listOf(later.map((each) => each.label))}`;
  return `${reading.label} held until ${placeOf(meter, reading.end)}`;
}

function notesDifference(reading: Sonority, closest: Sonority): string {
  const differing = pitchClassesDifferingIn(reading, closest);
  const [pitchClass] = differing;
  if (differing.length === 1 && pitchClass !== undefined) {
    const added = reading.pitchNames.get(pitchClass);
    if (added !== undefined) return `With ${withArticle(added)} added`;
    return `Without the ${closest.pitchNames.get(pitchClass) ?? ""}`;
  }
  if (differing.length > 1)
    return `${reading.label}, where ${closest.label} is heard`;
  const root = rootOf(reading.label);
  return root === rootOf(closest.label)
    ? `The same notes heard as ${reading.label}`
    : `The same notes heard with ${root} as the root`;
}

/** Where the reading begins or ends, where that is not where the chord heard does. */
function stretchDifference(
  reading: Sonority,
  closest: Sonority,
  meter: Position.Meter,
): string {
  const startsElsewhere = Math.abs(reading.start - closest.start) > TOLERANCE;
  const endsSooner = reading.end < closest.end - TOLERANCE;
  if (startsElsewhere && endsSooner) {
    const from = beginningOf(meter, reading.start);
    const until = placeOf(meter, reading.end);
    const measure = ` of m. ${Position.measureNameOf(meter, reading.start)}`;
    return from.endsWith(measure) && until.endsWith(measure)
      ? `, from ${from.slice(0, -measure.length)} until ${until}`
      : `, from ${from} until ${until}`;
  }
  if (startsElsewhere) return `, from ${beginningOf(meter, reading.start)}`;
  return endsSooner ? `, until ${placeOf(meter, reading.end)}` : "";
}

function successionDifference(
  reading: Sonority,
  under: readonly Sonority[],
): string {
  const labels = reading.parts.map((part) => part.label);
  const heardLabels = under.map((each) => each.label);
  if (labels.every((label) => heardLabels.includes(label)))
    return `The ${listOf(labels)} heard here, taken as a pair`;
  const replaced = [
    ...new Set(heardLabels.filter((label) => !labels.includes(label))),
  ];
  const sequence = labels.join(", then ");
  return replaced.length > 0
    ? `${sequence}, in place of ${listOf(replaced)}`
    : `${sequence}, where ${listOf(heardLabels)} alone is heard`;
}

/** A time as a learner would say it: "m. 31" on a barline, and "beat 3 of m. 31" elsewhere. */
function placeOf(meter: Position.Meter, time: number): string {
  const measure = Position.measureOf(meter, time);
  const name = Position.measureNameOf(meter, time);
  const beat =
    1 + (time - Position.timeOf(meter, measure, 1)) / meter.beatLength;
  if (Math.abs(beat - 1) < TOLERANCE) return `m. ${name}`;
  const whole = Math.floor(beat + TOLERANCE);
  const half = Math.abs(beat - whole - 0.5) < TOLERANCE ? "½" : "";
  return `beat ${whole}${half} of m. ${name}`;
}

/** A time where a reading begins, as a learner would say it: "beat 1 of m. 31" on a barline, so that "from" names a beat, and as `placeOf` elsewhere. */
function beginningOf(meter: Position.Meter, time: number): string {
  const place = placeOf(meter, time);
  return place.startsWith("m. ") ? `beat 1 of ${place}` : place;
}

/** The root of a chord symbol such as "F♯ø7/A". */
function rootOf(label: string): string {
  return /^[A-G][♯♭𝄪𝄫]?/u.exec(label)?.[0] ?? label;
}

/** A note's name with its article, as it is said: "an E", "a G". */
function withArticle(name: string): string {
  return /^[AEF]/.test(name) ? `an ${name}` : `a ${name}`;
}

function listOf(items: readonly string[]): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

const TOLERANCE = 1 / 1024;
