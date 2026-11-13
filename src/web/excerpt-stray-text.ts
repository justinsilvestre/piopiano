import { removeIfNothingLeft } from "#web/excerpt-unplayed-marks.ts";
import { TEMPO_WORDS } from "#web/score-tempo-marks.ts";

/** Words that change loudness gradually, which a player reads like a hairpin. */
const DYNAMIC_WORDS = /^\s*(cresc|decresc|dim)/i;

const DYNAMIC_LETTERS = /^\s*[pmfrszn]+\s*$/;

/** The attributes of `<sound>` that send playback elsewhere in the score, as D.C. and D.S. do. */
const NAVIGATION_SOUNDS = [
  "dacapo",
  "dalsegno",
  "fine",
  "tocoda",
  "coda",
  "segno",
];

/**
 * Removes text written in the score and the marks that send a player elsewhere in it:
 * words other than cresc., dim., and those that change the tempo, such as rit. and a tempo, even when written as a dynamic; rehearsal marks, lyrics, segno and coda signs, and D.C., D.S., and Fine.
 * An excerpt is played once from start to end at the exercise's tempo, so this text no longer applies to it.
 */
export function removeStrayText(measures: Element[]) {
  for (const measure of measures) {
    for (const element of measure.querySelectorAll(
      ":scope > note > lyric, :scope > barline > :is(segno, coda), :scope > direction > direction-type > :is(rehearsal, segno, coda)",
    ))
      element.remove();
    for (const words of measure.querySelectorAll(
      ":scope > direction > direction-type > words",
    ))
      if (!isKept(words.textContent ?? "")) words.remove();
    for (const other of measure.querySelectorAll(
      ":scope > direction > direction-type > dynamics > other-dynamics",
    ))
      removeUnlessDynamicMark(other);
    for (const sound of measure.querySelectorAll(
      ":scope > sound, :scope > direction > sound",
    ))
      removeNavigation(sound);
    for (const direction of measure.querySelectorAll(":scope > direction"))
      removeIfNothingLeft(direction);
  }
}

/** Tells whether words are read as part of the music: a gradual change of loudness or of tempo. */
function isKept(text: string): boolean {
  return DYNAMIC_WORDS.test(text) || TEMPO_WORDS.test(text);
}

/** Removes words written as a dynamic, such as "dolce", keeping marks made of the dynamic letters p, m, f, r, s, z, and n. */
function removeUnlessDynamicMark(other: Element) {
  if (DYNAMIC_LETTERS.test(other.textContent ?? "")) return;
  const dynamics = other.parentElement as Element;
  other.remove();
  if (dynamics.children.length === 0) dynamics.remove();
}

function removeNavigation(sound: Element) {
  for (const name of NAVIGATION_SOUNDS) sound.removeAttribute(name);
  const isMeasureSound = sound.parentElement?.tagName === "measure";
  if (isMeasureSound && sound.attributes.length === 0 && !sound.firstChild)
    sound.remove();
}
