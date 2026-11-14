/** Finds what each note outside its chord is doing: passing, neighboring, still to be explained, or unexplained. */
import type { Context } from "#state/harmonicAnalysis/engine/context.ts";
import { nameOf } from "#state/harmonicAnalysis/observations/pitch.ts";
import { noteAt } from "#state/harmonicAnalysis/observations/place.ts";
import {
  embellishmentOf,
  neighborTone,
  passingTone,
} from "#state/harmonicAnalysis/patterns/embellishment.ts";
import type { Sink } from "#state/harmonicAnalysis/patterns/pattern.ts";
import { weights } from "#state/harmonicAnalysis/patterns/weights.ts";

export function detectEmbellishments(context: Context, sink: Sink): void {
  const events = context.heard.events;
  for (const note of context.nonChordTones) {
    const embellishment = embellishmentOf(context, note);
    const key = `role:${note.id}`;
    const name = noteAt(note, events);
    switch (embellishment.kind) {
      case "Passing":
      case "Neighbor": {
        const isPassing = embellishment.kind === "Passing";
        const accent = embellishment.isAccented
          ? weights.embellishment.accented
          : 0;
        sink.add(
          {
            key,
            pattern: isPassing ? passingTone : neighborTone,
            rule: isPassing ? "StepwiseMotion" : "NeighborMotion",
            amount:
              (isPassing
                ? weights.embellishment.passingTone
                : weights.embellishment.neighborTone) + accent,
          },
          () =>
            `${capitalized(name)} moves by step from ${nameOf(embellishment.before.spelling)} to ${nameOf(embellishment.after.spelling)}, ${isPassing ? "passing between them" : "and back"}.`,
        );
        break;
      }
      case "Open":
        sink.add(
          {
            key,
            pattern: passingTone,
            rule: "StepwiseMotion",
            amount: weights.embellishment.open,
            expects: "to move on by step",
          },
          () =>
            `${capitalized(name)} is reached by step from ${nameOf(embellishment.before.spelling)}, and may yet move on by step.`,
        );
        break;
      case "Unexplained":
        sink.add(
          {
            key,
            pattern: passingTone,
            rule: "UnexplainedNotes",
            amount: weights.complexity.unexplainedNote,
          },
          () =>
            `${capitalized(name)} is not in the chord, and does not move by step as a passing or neighbor tone would.`,
        );
    }
  }
}

function capitalized(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
