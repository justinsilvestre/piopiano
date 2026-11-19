/** Which voice each note heard belongs to, as the way of hearing the passage that is followed hears it, for coloring the notes on the score. */
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { beliefsOver, heardUntil } from "#state/harmonicAnalysis/belief.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";
import {
  type Stretch,
  stretchInView,
} from "#state/page/harmonicAnalysisStretch.ts";

export type Voice = "Melody" | "Inner" | "Bass";

/** A note on the score, by the event it begins at and its key, and the voice it belongs to. */
export type NoteVoice = Readonly<{
  eventIndex: number;
  midi: number;
  voice: Voice;
}>;

/** The voice of each note heard up to the cursor, as the way of hearing the passage that is followed hears it. */
export function noteVoicesShown(model: Model): readonly NoteVoice[] {
  const analysis = analysisOf(model);
  const interpretation = interpretationFollowed(
    analysis,
    model.eventIndex,
    model.chosenId,
  );
  return interpretation === undefined
    ? []
    : noteVoicesAt(
        analysis,
        model.eventIndex,
        interpretation.memberIds,
        stretchInView(model),
      );
}

/**
 * The voice of each note heard by the event, within the stretch where one is given, that the interpretation with the given members places in a voice.
 * A note in the bass is in the bass, whatever line it belongs to, unless the interpretation also hears it in a voice above the bass,
 * where it only fills in the chord above the real bass (Kostka, Payne & Almén, p. 115).
 */
export function noteVoicesAt(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
  stretch?: Stretch,
): readonly NoteVoice[] {
  const until = Math.min(
    heardUntil(analysis, eventIndex),
    stretch?.end ?? Number.POSITIVE_INFINITY,
  );
  const from = stretch?.start ?? Number.NEGATIVE_INFINITY;
  const voices = new Map<number, Voice>();
  for (const { hypothesis } of beliefsOver(analysis, eventIndex, stretch))
    if (memberIds.has(hypothesis.id)) {
      const voice = voiceOf(hypothesis);
      for (const id of hypothesis.noteIds ?? [])
        if (voice !== undefined && (voice !== "Bass" || !voices.has(id)))
          voices.set(id, voice);
    }
  return (analysis.notes ?? []).flatMap((note) => {
    const voice = voices.get(note.id);
    return voice === undefined || note.onset >= until || note.onset < from
      ? []
      : [{ eventIndex: note.eventIndex, midi: note.midi, voice }];
  });
}

/** The voice a hypothesis places its notes in, if it is about voices. */
export function voiceOf(hypothesis: Hypothesis): Voice | undefined {
  if (hypothesis.layer !== "Voice") return undefined;
  return VOICES_BY_PATTERN[hypothesis.pattern?.id ?? ""];
}

const VOICES_BY_PATTERN: Readonly<Record<string, Voice>> = {
  bass: "Bass",
  melody: "Melody",
  "inner-voice": "Inner",
};
