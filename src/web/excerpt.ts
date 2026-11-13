import { removeRedundantAccidentals } from "#web/excerpt-accidentals.ts";
import {
  removeCutTimeSymbols,
  writeAttributesInEffect,
} from "#web/excerpt-attributes.ts";
import { augmentMeasures } from "#web/excerpt-augment.ts";
import { removeColors } from "#web/excerpt-colors.ts";
import { simplifyDynamics } from "#web/excerpt-dynamics.ts";
import { endWithFinalBarline } from "#web/excerpt-final-barline.ts";
import { keepOneHand, shiftOctaves } from "#web/excerpt-hands.ts";
import { removeOrnaments } from "#web/excerpt-ornaments.ts";
import { dropRestOnlyPickup, markPickup } from "#web/excerpt-pickup.ts";
import { removeRepeats } from "#web/excerpt-repeats.ts";
import { mergeSplitPiano } from "#web/excerpt-split-piano.ts";
import { removeStrayText } from "#web/excerpt-stray-text.ts";
import { replaceTempos } from "#web/excerpt-tempo.ts";
import { thinChords } from "#web/excerpt-thin-chords.ts";
import { cutTiesAtEdges } from "#web/excerpt-ties.ts";
import { keepTopVoice } from "#web/excerpt-top-voice.ts";
import { transposeMeasures } from "#web/excerpt-transpose.ts";
import { removeUnreadMarks } from "#web/excerpt-unplayed-marks.ts";
import { tidyVoices } from "#web/excerpt-voices.ts";

/**
 * A change made to an excerpt so that it suits a learner's level. Notes are never added or moved:
 * the most a change does is leave notes out, as `topVoice` does with all but the right hand's highest note at each moment,
 * or double every note value, as `augment` does, rewriting the meter so that the barlines stay in place.
 */
export type Adaptation =
  | { kind: "transpose"; semitones: number; targetFifths: number }
  | { kind: "oneHand"; hand: "right" | "left" }
  | { kind: "octaveShift"; hand: "right" | "left"; octaves: number }
  | { kind: "thinChords" }
  | { kind: "removeOrnaments" }
  | { kind: "augment" }
  | { kind: "topVoice" };

/**
 * Measures by written position in the part (0-based, inclusive), the adaptations to apply to them,
 * and the exercise's tempo in quarter notes per minute.
 */
export type ExcerptRequest = {
  firstMeasure: number;
  lastMeasure: number;
  adaptations: Adaptation[];
  tempoBpm: number;
};

/** Starts the document, since OpenSheetMusicDisplay takes a string without it for a URL. */
const XML_DECLARATION = '<?xml version="1.0" encoding="UTF-8"?>\n';

const SCORE_HEADER_SELECTORS = [
  ":scope > work",
  ":scope > movement-number",
  ":scope > movement-title",
  ":scope > identification > creator",
  ":scope > identification > rights",
  ":scope > credit",
  ":scope > defaults > page-layout",
  ":scope > defaults > system-layout",
];

/**
 * Builds a `score-partwise` document holding only the piano part and only the requested measures, written as a piece of its own:
 * renumbered from 1 (or from 0 after a pickup), with the clefs, key, and time in effect stated at its start,
 * the exercise's tempo as its only tempo, time signatures printed as numbers rather than as cut time, notes printed in black,
 * one dynamic for each moment, stems left to the renderer on a staff written in one voice, no accidental that cancels nothing, and a final barline at its end;
 * and with no title, credits, printed part name, words, lyrics, repeats, string or bowing marks,
 * hairpins that cross a barline or lead out of the excerpt, or pickup holding only rests.
 * Throws a `RangeError` when the measures are not in the score.
 */
export function buildExcerpt(
  musicXml: string,
  excerpt: ExcerptRequest,
): string {
  const doc = new DOMParser().parseFromString(musicXml, "application/xml");
  const part = keepPianoPartOnly(doc.documentElement);
  removeAll(doc.documentElement, SCORE_HEADER_SELECTORS);
  hidePartNames(doc.documentElement);
  const cut = cutMeasures(part, excerpt);
  removeCutTimeSymbols(cut);
  removeColors(cut);
  removeUnreadMarks(cut);
  removeStrayText(cut);
  removeRepeats(cut);
  adaptMeasures(cut, excerpt.adaptations);
  tidyVoices(cut);
  const measures = dropRestOnlyPickup(cut);
  numberMeasures(measures);
  replaceTempos(measures, excerpt.tempoBpm);
  simplifyDynamics(measures);
  removeRedundantAccidentals(measures);
  endWithFinalBarline(measures);
  return withDeclaration(new XMLSerializer().serializeToString(doc));
}

/** Starts a serialized document with the XML declaration, which some serializers keep and others leave out. */
export function withDeclaration(serialized: string): string {
  return serialized.startsWith("<?xml")
    ? serialized
    : XML_DECLARATION + serialized;
}

function cutMeasures(
  part: Element,
  { firstMeasure, lastMeasure }: ExcerptRequest,
) {
  const all = [...part.querySelectorAll(":scope > measure")];
  const first = all[firstMeasure];
  const last = all[lastMeasure];
  if (!first || !last || lastMeasure < firstMeasure)
    throw new RangeError(
      `No measures ${firstMeasure}..${lastMeasure} in a part of ${all.length}`,
    );
  const earlier = all.slice(0, firstMeasure);
  const kept = all.slice(firstMeasure, lastMeasure + 1);
  const state = writeAttributesInEffect(earlier, first);
  for (const measure of all) if (!kept.includes(measure)) measure.remove();
  for (const measure of kept) removeAll(measure, [":scope > print"]);
  cutTiesAtEdges(first, last);
  markPickup(first, state);
  return kept;
}

function numberMeasures(measures: Element[]) {
  const hasPickup = measures[0]?.getAttribute("implicit") === "yes";
  measures.forEach((measure, position) => {
    measure.setAttribute("number", String(hasPickup ? position : position + 1));
  });
}

/** Applies the adaptations in a fixed order, so that those that look at staff numbers run before one hand is removed. */
function adaptMeasures(measures: Element[], adaptations: Adaptation[]) {
  for (const adaptation of adaptations)
    if (adaptation.kind === "removeOrnaments") removeOrnaments(measures);
  for (const adaptation of adaptations)
    if (adaptation.kind === "thinChords") thinChords(measures);
  for (const adaptation of adaptations)
    if (adaptation.kind === "topVoice") keepTopVoice(measures);
  for (const adaptation of adaptations)
    if (adaptation.kind === "augment") augmentMeasures(measures);
  for (const adaptation of adaptations) {
    if (adaptation.kind === "octaveShift")
      shiftOctaves(measures, adaptation.hand, adaptation.octaves);
    if (adaptation.kind === "transpose")
      transposeMeasures(
        measures,
        adaptation.semitones,
        adaptation.targetFifths,
      );
  }
  for (const adaptation of adaptations)
    if (adaptation.kind === "oneHand") keepOneHand(measures, adaptation.hand);
}

/**
 * Removes every part but the first, which the app treats as the piano, and returns it.
 * A piano written as two single-staff parts is first merged into one part with two staves.
 */
function keepPianoPartOnly(root: Element): Element {
  mergeSplitPiano(root);
  const part = root.querySelector(":scope > part");
  if (!part) throw new RangeError("The score has no parts");
  const id = part.getAttribute("id");
  for (const other of root.querySelectorAll(":scope > part"))
    if (other !== part) other.remove();
  for (const entry of root.querySelectorAll(":scope > part-list > *"))
    if (entry.getAttribute("id") !== id) entry.remove();
  return part;
}

/** Keeps the part's name in the document but marks it not to be printed beside the first system. */
function hidePartNames(root: Element) {
  const names = root.querySelectorAll(
    ":scope > part-list > score-part > :is(part-name, part-abbreviation)",
  );
  for (const name of names) name.setAttribute("print-object", "no");
}

function removeAll(root: Element, selectors: string[]) {
  for (const element of root.querySelectorAll(selectors.join(", ")))
    element.remove();
}
