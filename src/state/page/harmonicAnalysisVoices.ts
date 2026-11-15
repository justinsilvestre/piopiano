/** Which voice each note heard belongs to, as the way of hearing the passage that is followed hears it, for coloring the notes on the score. */
import type { Analysis, Hypothesis } from "#state/harmonicAnalysis/analysis.ts";
import { beliefsAt, heardUntil } from "#state/harmonicAnalysis/belief.ts";
import { analysisOf, type Model } from "#state/page/harmonicAnalysis.ts";
import { interpretationFollowed } from "#state/page/harmonicAnalysisInterpretations.ts";

export type Voice = "Melody" | "Inner" | "Bass";

/** A note on the score, by the event it begins at and its key, and the voice it belongs to. */
export type NoteVoice = Readonly<{
  eventIndex: number;
  midi: number;
  voice: Voice;
}>;

/** The voice of each note heard up to the cursor, as the highlighted way of hearing the passage hears it, or the most likely one when every reading is shown. */
export function noteVoicesShown(model: Model): readonly NoteVoice[] {
  const analysis = analysisOf(model);
  const interpretation = interpretationFollowed(
    analysis,
    model.eventIndex,
    model.heardAs,
  );
  return interpretation === undefined
    ? []
    : noteVoicesAt(analysis, model.eventIndex, interpretation.memberIds);
}

/** The voice of each note heard by the event that the interpretation with the given members places in a voice. A note in the bass is in the bass, whatever line it belongs to. */
export function noteVoicesAt(
  analysis: Analysis,
  eventIndex: number,
  memberIds: ReadonlySet<string>,
): readonly NoteVoice[] {
  const until = heardUntil(analysis, eventIndex);
  const voices = new Map<number, Voice>();
  for (const { hypothesis } of beliefsAt(analysis, eventIndex))
    if (memberIds.has(hypothesis.id)) {
      const voice = voiceOf(hypothesis);
      for (const id of hypothesis.noteIds ?? [])
        if (voice !== undefined && voices.get(id) !== "Bass")
          voices.set(id, voice);
    }
  return (analysis.notes ?? []).flatMap((note) => {
    const voice = voices.get(note.id);
    return voice === undefined || note.onset >= until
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
