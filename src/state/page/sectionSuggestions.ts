/** Section suggestions as the sections panel shows them: with printed measure numbers, a name, and reasons in words. */

import type { Section } from "#state/library/section.ts";
import * as Key from "#state/score/key.ts";
import * as KeyFinding from "#state/score/keyFinding.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import type { Reason, Suggestion } from "#state/score/suggestions.ts";
import * as Suggestions from "#state/score/suggestions.ts";

/**
 * A suggested section. `position` is where it begins in the score, counting measures from 0;
 * `startMeasure` and `endMeasure` are the printed numbers of its first and last measures.
 * `label` names its material with a letter, such as "A′", and `name` adds its key.
 */
export type Suggested = Readonly<{
  position: number;
  startMeasure: number;
  endMeasure: number;
  label: string;
  name: string;
  reasons: readonly string[];
}>;

/** Works out the suggested sections of a piece, or none when the score shows nothing to divide it by. */
export function workOut(
  measures: readonly Measure[],
  steps: readonly Step[],
): Suggested[] {
  const numbers = measures.map((measure) => measure.number);
  return Suggestions.suggest(measures, steps).map((suggestion) =>
    describeSuggestion(numbers, steps, suggestion),
  );
}

function describeSuggestion(
  numbers: readonly number[],
  steps: readonly Step[],
  suggestion: Suggestion,
): Suggested {
  const number = (position: number) => numbers[position] ?? position + 1;
  const key = KeyFinding.ofSteps(
    steps.filter(
      (step) =>
        step.measureIndex >= suggestion.first &&
        step.measureIndex <= suggestion.last,
    ),
  );
  const label = Suggestions.formLabel(suggestion);
  return {
    position: suggestion.first,
    startMeasure: number(suggestion.first),
    endMeasure: number(suggestion.last),
    label,
    name: label + (key === undefined ? "" : ` in ${Key.name(key)}`),
    reasons: suggestion.reasons.map((reason) =>
      reasonText(number, key, reason),
    ),
  };
}

function reasonText(
  number: (position: number) => number,
  key: Key.Key | undefined,
  reason: Reason,
): string {
  switch (reason.kind) {
    case "AfterDoubleBar":
      return "Begins after the double bar";
    case "AfterRepeatSign":
      return "Begins after a repeat sign";
    case "AfterEndings":
      return "Begins after the repeat's endings";
    case "AtRepeatSign":
      return "Begins at a repeat sign";
    case "KeySignatureChanges":
      return "The key signature changes here";
    case "TimeSignatureChanges":
      return "The time signature changes here";
    case "Returns": {
      const { first, last, shift } = reason;
      return `${measuresText(number, first, last)} return here${returnKey(shift, key)}`;
    }
    case "AfterCadence":
      return `Begins after a cadence in ${Key.name(reason.value)}`;
    case "FollowsReturn":
      return `Follows the return of ${measuresText(number, reason.first, reason.last).toLowerCase()}`;
  }
}

function returnKey(shift: number, key: Key.Key | undefined): string {
  if (shift === 0) return "";
  return key === undefined ? ", in another key" : `, in ${Key.name(key)}`;
}

function measuresText(
  number: (position: number) => number,
  first: number,
  last: number,
): string {
  return `Measures ${number(first)}–${number(last)}`;
}

/** How a suggestion lines up with the user's own sections: the name of a section it matches exactly, starts with, or ends with. */
export function match(
  sections: readonly Section[],
  suggested: Suggested,
): string | undefined {
  const find = (test: (section: Section) => boolean) => {
    const found = sections.find(test);
    return found === undefined ? undefined : `“${found.name}”`;
  };
  const same = find(
    (section) =>
      section.startMeasure === suggested.startMeasure &&
      section.endMeasure === suggested.endMeasure,
  );
  if (same !== undefined) return `Same as your section ${same}`;
  const starting = find(
    (section) => section.startMeasure === suggested.startMeasure,
  );
  if (starting !== undefined)
    return `Starts where your section ${starting} does`;
  const ending = find((section) => section.endMeasure === suggested.endMeasure);
  return ending === undefined
    ? undefined
    : `Ends where your section ${ending} does`;
}
