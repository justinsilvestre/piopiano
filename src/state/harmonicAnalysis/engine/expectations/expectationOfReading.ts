/**
 * The parts shared by expectations about a reading of a stretch of music, such as a phrase, a key, or a progression,
 * which readings of what follows answer.
 */
import type {
  Answer,
  Expectation,
  Ground,
  Outcome,
} from "#state/harmonicAnalysis/engine/expectations/expectation.ts";
import type { Hypotheses } from "#state/harmonicAnalysis/engine/expectations/expectationRaising.ts";
import type { Hypothesis } from "#state/harmonicAnalysis/engine/hypothesis.ts";
import { ofKinds } from "#state/harmonicAnalysis/engine/revision.ts";

/** The expectation the reading raises about itself, from where it begins, named by its ground and the reading. */
export function expectationOfReading(
  raisedBy: Hypothesis,
  ground: Ground,
  label: string,
  answers: readonly Answer[],
): Expectation {
  const groundId =
    ground.kind === "Tendency" ? ground.rule.id : ground.pattern.id;
  return {
    id: `${groundId}:${raisedBy.id}`,
    raisedBy: raisedBy.id,
    presumes: [],
    ground,
    about: { kind: "Reading", hypothesisId: raisedBy.id },
    from: raisedBy.start,
    label,
    projected: [],
    answers,
    droppedAt: undefined,
  };
}

/** The answer a reading gives at the event. */
export function answerBy(
  outcome: Outcome,
  hypothesis: Hypothesis,
  at: number,
): Answer {
  return { outcome, at, by: { kind: "Reading", hypothesisId: hypothesis.id } };
}

/** The hypotheses of a kind, whatever their status. */
export function allOfKind<Kind extends Hypothesis["kind"]>(
  hypotheses: Hypotheses,
  kind: Kind,
): readonly Extract<Hypothesis, { kind: Kind }>[] {
  return ofKinds(hypotheses, [kind]).filter(
    (each): each is Extract<Hypothesis, { kind: Kind }> => each.kind === kind,
  );
}
