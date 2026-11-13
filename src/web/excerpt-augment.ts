import { divisionsIn } from "#web/excerpt-top-voice.ts";
import { beamVoicesByBeat, beatOf } from "#web/excerpt-top-voice-beats.ts";

const DOUBLED_TYPES: Record<string, string> = {
  "64th": "32nd",
  "32nd": "16th",
  "16th": "eighth",
  eighth: "quarter",
  quarter: "half",
  half: "whole",
};

const BEAM_COUNTS: Record<string, number> = {
  eighth: 1,
  "16th": 2,
  "32nd": 3,
  "64th": 4,
};

/**
 * Doubles every note value: durations, offsets, written types, and the types tuplets count in,
 * and rewrites each time signature so that the barlines stay where they were: an eighth-note meter counts quarters (3/8 becomes 3/4),
 * and any other has twice the beats (2/4 becomes 4/4). Eighth notes and shorter values are beamed again by the beat of the new meter,
 * and a rest that fills its measure keeps its written type.
 */
export function augmentMeasures(measures: Element[]) {
  let divisions = 1;
  let beat = 1;
  for (const measure of measures) {
    for (const amount of measure.querySelectorAll("duration, offset"))
      amount.textContent = String(Number(amount.textContent) * 2);
    for (const note of measure.querySelectorAll(":scope > note"))
      augmentNote(note);
    for (const time of measure.querySelectorAll(":scope > attributes > time"))
      augmentTime(time);
    divisions = divisionsIn(measure) ?? divisions;
    beat = beatOf(measure) ?? beat;
    beamVoicesByBeat(measure, beat * divisions);
  }
}

function augmentNote(note: Element) {
  const type = note.querySelector(":scope > type");
  const isMeasureRest =
    note.querySelector(":scope > rest")?.getAttribute("measure") === "yes";
  if (type && !isMeasureRest) type.textContent = doubled(type.textContent);
  for (const normal of note.querySelectorAll("time-modification > normal-type"))
    normal.textContent = doubled(normal.textContent);
  const beams = BEAM_COUNTS[type?.textContent ?? ""] ?? 0;
  const written = note.querySelectorAll(":scope > beam");
  for (const beam of written)
    if (Number(beam.getAttribute("number") ?? 1) > beams) beam.remove();
  if (written.length > 0 && beams === 0) freeStem(note);
}

/** Lets the renderer choose the stem's direction, which was chosen for a beam the note no longer has. */
function freeStem(note: Element) {
  const stem = note.querySelector(":scope > stem");
  if (stem && stem.textContent !== "none") stem.remove();
}

function doubled(type: string | null): string {
  const written = type?.trim() ?? "";
  return DOUBLED_TYPES[written] ?? written;
}

function augmentTime(time: Element) {
  time.removeAttribute("symbol");
  const beats = time.querySelector(":scope > beats");
  const beatType = time.querySelector(":scope > beat-type");
  if (!beats || !beatType) return;
  if (Number(beatType.textContent) >= 8)
    beatType.textContent = String(Number(beatType.textContent) / 2);
  else beats.textContent = String(Number(beats.textContent) * 2);
}
