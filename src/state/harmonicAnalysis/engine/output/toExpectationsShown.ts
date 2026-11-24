/**
 * Turns the expectations a way of hearing holds into those the screen shows. Readings that expect the same thing of the same note
 * or chord, such as a leading tone heard both in its key and as a neighbor tone, are shown as one, under the strongest of them,
 * and a note's weaker expectations are shown with its strongest.
 */
import { sortBy } from "#core/compare.ts";
import type { Layer } from "#state/harmonicAnalysis/analysis.ts";
import type { Expectation } from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { HeardExpectation } from "#state/harmonicAnalysis/engine/expectations/expectationsHeard.ts";
import { answerSentence } from "#state/harmonicAnalysis/engine/expectations/expectationWords.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import {
  expectedNoteOf,
  labelOf,
  type Showing,
} from "#state/harmonicAnalysis/engine/output/expectedNoteShown.ts";
import {
  heardAsOf,
  readingNameOf,
} from "#state/harmonicAnalysis/engine/output/readingWords.ts";
import type {
  ExpectationReason,
  ExpectationShown,
  Outcome,
  ShownIn,
} from "#state/harmonicAnalysis/hearing.ts";
import { chordId } from "#state/harmonicAnalysis/patterns/chord.ts";
import type { Citation } from "#state/harmonicAnalysis/patterns/pattern.ts";

type Hypotheses = ReadonlyMap<string, Hypothesis>;

/** The order of strength, from the strongest: a condition of a definition, by which a reading stands or falls, and then the rules by their wording. */
const STRENGTH_ORDER = [undefined, "AlmostAlways", "Usually", "Often"] as const;

/**
 * The expectations as the screen shows them, in the order they were raised. A note's expectations are shown as its strongest,
 * with the weaker ones among its reasons; where several equally strong ones expect different notes, each is shown.
 * Expectations of chords, phrases, and keys are shown each on its own, except that readings expecting the same thing are one.
 */
export function expectationsShown(
  showing: Showing,
  held: readonly HeardExpectation[],
): readonly ExpectationShown[] {
  const groups = new Map<string, HeardExpectation[]>();
  for (const each of held) {
    const key = raisingKeyOf(each.expectation);
    groups.set(key, [...(groups.get(key) ?? []), each]);
  }
  return [...groups.values()].flatMap((group) =>
    strongestOf(strongestFirst(group)).map((shown) => shownOf(showing, shown)),
  );
}

/**
 * The expectations of one raising note or reading, each as the readings that expect the same thing, the strongest first.
 * Of a note's, only the strongest are kept apart; the weaker ones follow the first of them.
 */
function strongestOf(
  group: readonly HeardExpectation[],
): readonly (readonly HeardExpectation[])[] {
  const byGoal = new Map<string, HeardExpectation[]>();
  for (const each of group) {
    const key = goalKeyOf(each.expectation);
    byGoal.set(key, [...(byGoal.get(key) ?? []), each]);
  }
  const shown = [...byGoal.values()];
  const first = group[0]?.expectation;
  if (first?.about.kind !== "Note") return shown;
  const strongest = STRENGTH_ORDER.indexOf(strengthOf(first));
  const isStrongest = (each: readonly HeardExpectation[]) =>
    STRENGTH_ORDER.indexOf(
      strengthOf((each[0] as HeardExpectation).expectation),
    ) === strongest;
  const [lead, ...others] = shown.filter(isStrongest);
  const weaker = shown.filter((each) => !isStrongest(each)).flat();
  return lead === undefined ? [] : [[...lead, ...weaker], ...others];
}

function shownOf(
  showing: Showing,
  group: readonly HeardExpectation[],
): ExpectationShown {
  const { expectation, answer } = group[0] as HeardExpectation;
  return {
    id: expectation.id,
    label: labelOf(expectation, showing),
    shownIn: rowOf(expectation, showing.hypotheses),
    from: expectation.from,
    answeredAt: answer?.at,
    outcome: answer?.outcome ?? "Open",
    expectedNote: expectedNoteOf(expectation, showing),
    reasons: group.map((each) => reasonOf(showing, each)),
  };
}

function reasonOf(showing: Showing, held: HeardExpectation): ExpectationReason {
  const { heard, hypotheses } = showing;
  const { expectation, answer } = held;
  const { ground } = expectation;
  const outcome: Outcome = answer?.outcome ?? "Open";
  const isTendency = ground.kind === "Tendency";
  const label = labelOf(expectation, showing);
  return {
    readingId: expectation.raisedBy,
    label,
    reading: readingNameOf(hypotheses.get(expectation.raisedBy)),
    heardAs: heardAsOf(hypotheses.get(expectation.raisedBy)),
    rule: isTendency ? ground.rule.statement : ground.condition,
    strength: isTendency ? ground.rule.strength : undefined,
    citation: citationText(
      isTendency ? ground.rule.citation : ground.pattern.citation,
    ),
    outcome,
    answer:
      answer &&
      answerSentence(heard, {
        expectation,
        answer,
        label,
      }),
  };
}

export function citationText(citation: Citation): string {
  return `${citation.source}, p. ${citation.page}`;
}

function strongestFirst(
  group: readonly HeardExpectation[],
): readonly HeardExpectation[] {
  return sortBy(
    ({ expectation }) => [
      STRENGTH_ORDER.indexOf(strengthOf(expectation)),
      expectation.from,
    ],
    group,
  );
}

function strengthOf(expectation: Expectation) {
  return expectation.ground.kind === "Tendency"
    ? (expectation.ground.rule.strength ?? "Often")
    : undefined;
}

/** What raises the expectation: the note, or the reading, and the event it does so at. */
function raisingKeyOf(expectation: Expectation): string {
  const { about } = expectation;
  const subject =
    about.kind === "Note" ? `note ${about.noteId}` : about.hypothesisId;
  return JSON.stringify([expectation.from, subject]);
}

/** What is expected: the most expected note or chord, or what the expectation names where it names none. */
function goalKeyOf(expectation: Expectation): string {
  const goal = expectation.projected[0];
  if (goal === undefined) return expectation.label;
  return goal.kind === "Note"
    ? `note ${goal.midi}`
    : `chord ${chordId(goal.chord)}`;
}

/** The rules whose expectations are drawn on a row other than the numerals', by what they expect. */
const ROWS_OF_RULES: Readonly<Record<string, Layer>> = {
  "dominant-resolves": "Harmony",
  "unstable-ending-answered-by-stronger": "Cadence",
  "new-key-confirmed-by-cadence": "Cadence",
  "return-to-main-key": "Key",
};

/**
 * The row the expectation is drawn on: the note-to-note row for a note's, and otherwise the row of what it expects.
 * A phrase expects its end; a dominant, the chord it goes to; a key, a cadence in it or a return home; anything else, the next step of a progression.
 */
function rowOf(expectation: Expectation, hypotheses: Hypotheses): ShownIn {
  const { about, ground } = expectation;
  if (about.kind === "Note") return "NoteMotion";
  if (ground.kind === "Tendency")
    return ROWS_OF_RULES[ground.rule.id] ?? "Function";
  return hypotheses.get(about.hypothesisId)?.kind === "Phrase"
    ? "Phrase"
    : "Function";
}
