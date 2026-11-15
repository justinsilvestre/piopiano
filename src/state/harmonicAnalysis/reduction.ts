/**
 * The textural reduction of a passage as one interpretation hears it: the texture simplified to the voices it is made of,
 * one sonority for each chord, with the embellishing tones left out (Kostka, Payne & Almén, pp. 115–116).
 * Each sonority has the chord's bass reading in the bass, the melody's chord tone on top, and the chord tones of the accompaniment between.
 */
import {
  type Analysis,
  type AnalysisNote,
  type Hypothesis,
  hypothesisOf,
} from "#state/harmonicAnalysis/analysis.ts";
import {
  type Belief,
  beliefsAt,
  heardUntil,
  spanUntil,
} from "#state/harmonicAnalysis/belief.ts";

/** One chord of the reduction: the stretch it lasts, in whole notes, the note in its bass, and the notes above it from the lowest up. */
export type Sonority = Readonly<{
  start: number;
  end: number;
  bass: AnalysisNote | undefined;
  upper: readonly AnalysisNote[];
}>;

/** The sonorities of the music heard by the event, as the interpretation with the given members hears it, in order. */
export function reductionOf(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
): readonly Sonority[] {
  const until = heardUntil(analysis, eventIndex);
  const notes = (analysis.notes ?? []).filter((note) => note.onset < until);
  const taken = beliefsAt(analysis, eventIndex).filter((belief) =>
    memberIds.has(belief.hypothesis.id),
  );
  const ofLayer = (layer: Hypothesis["layer"]) =>
    taken.filter((belief) => belief.hypothesis.layer === layer);
  const decorations = new Set(
    ofLayer("Melody").flatMap((belief) => belief.hypothesis.noteIds ?? []),
  );
  return withoutOverlaps(
    // Successions share the chords' layer, but only chords name their notes.
    ofLayer("Harmony")
      .filter((belief) => belief.hypothesis.noteIds !== undefined)
      .map((belief) => ({
        belief,
        ...spanUntil(belief.span, until),
      })),
  ).map(({ belief, start, end }) => {
    const members = new Set(belief.hypothesis.noteIds ?? []);
    const tones = notes.filter(
      (note) =>
        members.has(note.id) &&
        !decorations.has(note.id) &&
        note.onset < end &&
        note.end > start,
    );
    const bass =
      bassOf(analysis, notes, belief.hypothesis, memberIds) ?? lowestOf(tones);
    return { start, end, bass, upper: upperOf(tones, bass) };
  });
}

type Placed = Readonly<{ belief: Belief; start: number; end: number }>;

/** The chords in order, leaving out any that begins before the one before it ends, as a rival with another ending does. */
function withoutOverlaps(chords: readonly Placed[]): readonly Placed[] {
  const kept: Placed[] = [];
  for (const chord of [...chords].sort(
    (first, second) => first.start - second.start || second.end - first.end,
  ))
    if (chord.start >= (kept.at(-1)?.end ?? -Infinity)) kept.push(chord);
  return kept;
}

/** The note of the bass reading the chord stands on, preferring one the interpretation takes. */
function bassOf(
  analysis: Analysis,
  notes: readonly AnalysisNote[],
  chord: Hypothesis,
  memberIds: ReadonlySet<string>,
): AnalysisNote | undefined {
  const readings = (chord.dependsOn ?? []).flatMap((id) => {
    const reading = hypothesisOf(analysis, id);
    return reading?.layer === "Voice" ? [reading] : [];
  });
  const reading =
    readings.find((each) => memberIds.has(each.id)) ?? readings[0];
  const id = reading?.noteIds?.[0];
  return notes.find((note) => note.id === id);
}

/**
 * The notes above the bass, one for each pitch, from the lowest up. The melody, the line with the highest note, keeps its first chord tone,
 * since its leaps elaborate a simpler line (Kostka, Payne & Almén, p. 214). The other lines are accompaniment, whose chord tones are inner voices
 * filling in the chord (p. 115), so each chord tone they sound is kept.
 */
function upperOf(
  tones: readonly AnalysisNote[],
  bass: AnalysisNote | undefined,
): readonly AnalysisNote[] {
  const above = [...tones]
    .filter(
      (tone) => tone.id !== bass?.id && tone.midi > (bass?.midi ?? -Infinity),
    )
    .sort((a, b) => a.onset - b.onset);
  const melodyLine = highestOf(above)?.lineId;
  const melody = above.find((tone) => tone.lineId === melodyLine);
  const inner = above.filter((tone) => tone.lineId !== melodyLine);
  const byPitch = new Map<number, AnalysisNote>();
  for (const tone of [...inner, ...(melody === undefined ? [] : [melody])])
    byPitch.set(tone.midi, tone);
  return [...byPitch.values()].sort((a, b) => a.midi - b.midi);
}

function highestOf(notes: readonly AnalysisNote[]): AnalysisNote | undefined {
  return notes.reduce<AnalysisNote | undefined>(
    (highest, note) =>
      highest === undefined || note.midi > highest.midi ? note : highest,
    undefined,
  );
}

function lowestOf(notes: readonly AnalysisNote[]): AnalysisNote | undefined {
  return notes.reduce<AnalysisNote | undefined>(
    (lowest, note) =>
      lowest === undefined || note.midi < lowest.midi ? note : lowest,
    undefined,
  );
}
