import type { FormEvent } from "react";
import { actions } from "#state/app/appAction.ts";
import type { Section } from "#state/library/section.ts";
import type { Model, SectionForm } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import {
  bestOf,
  formRangeKey,
  hasMistakes,
  target,
} from "#state/page/pieceSectionDetails.ts";
import type { Attempt, Mode } from "#state/progress/attempt.ts";
import * as Attempt_ from "#state/progress/attempt.ts";
import * as Score from "#state/progress/score.ts";
import type { Hands } from "#state/score/hand.ts";
import * as Hand from "#state/score/hand.ts";
import * as Session from "#state/session.ts";
import * as Format from "#state/ui/format.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { KeyLabel } from "#view/ui/KeyLabel.tsx";
import { KeyPicker } from "#view/ui/KeyPicker.tsx";
import { Medal } from "#view/ui/Medal.tsx";

/** A section's details, shown in the section menu in place of the list: its scores for each hand in each mode, the score needed for the next medal, its attempts, and the means to change it. */
export function PieceSectionDetails({
  session,
  model,
  section,
}: {
  session: Session.Session;
  model: Model;
  section: Section;
}) {
  const dispatch = useAppDispatch();
  const attempts = Attempt_.forSection(
    section.id,
    Session.attemptsForPiece(model.piece.id, session),
  );
  const isWhole = section.id === model.piece.id;
  const [chosen, workedOut] = Piece.sectionKeySources(model, section);
  return (
    <section
      className="section-details"
      aria-label={`Details of ${section.name}`}
    >
      {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
      <button
        className="button button-quiet section-details-back"
        onClick={() => dispatch(actions.pieceSectionDetailsClosed())}
      >
        ‹ Sections
      </button>
      <h3>{section.name}</h3>
      <p className="section-details-range">
        {`Measures ${section.startMeasure}–${section.endMeasure} · `}
        <KeyLabel chosen={chosen} workedOut={workedOut} />
      </p>
      <div className="section-details-modes">
        {(["LearnMode", "PerformMode"] as const).map((mode) => (
          <ModeScores
            key={mode}
            session={session}
            attempts={attempts}
            mode={mode}
          />
        ))}
      </div>
      <HistoryTable session={session} attempts={attempts} />
      <div className="button-row">
        {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
        <button
          className="button"
          onClick={() => dispatch(actions.pieceDividePressed(section))}
          disabled={section.startMeasure === section.endMeasure}
        >
          Divide
        </button>
        {isWhole ? null : (
          <>
            {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
            <button
              className="button"
              onClick={() => dispatch(actions.pieceEditSectionPressed(section))}
            >
              Edit
            </button>
            {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
            <button
              className="button button-danger-quiet"
              onClick={() =>
                dispatch(actions.pieceDeleteSectionPressed(section.id))
              }
            >
              Delete
            </button>
          </>
        )}
      </div>
      {model.confirmingDelete === section.id ? (
        <div className="confirm" role="alertdialog" aria-label="Delete section">
          <p>{`Delete ${section.name} and its history? This can't be undone.`}</p>
          {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
          <button
            className="button button-danger"
            onClick={() =>
              dispatch(actions.pieceDeleteSectionConfirmed(section.id))
            }
          >
            Delete section
          </button>
          {/* biome-ignore lint/a11y/useButtonType: the DOM must match the original markup */}
          <button
            className="button"
            onClick={() => dispatch(actions.pieceDeleteSectionCancelled())}
          >
            Cancel
          </button>
        </div>
      ) : null}
    </section>
  );
}

/** One mode's medal, its score for each hand with when it was last played, and the score needed for the next medal. */
function ModeScores({
  session,
  attempts,
  mode,
}: {
  session: Session.Session;
  attempts: readonly Attempt[];
  mode: Mode;
}) {
  const best = bestOf(mode, "Both", attempts);
  return (
    <div className="section-details-mode">
      <h4>{Attempt_.modeLabel(mode)}</h4>
      <Medal mode={mode} score={best} />
      <ul className="hands-scores">
        {(["LeftOnly", "Both", "RightOnly"] as const).map((hands) => (
          <HandsScore
            key={hands}
            session={session}
            attempts={attempts}
            mode={mode}
            hands={hands}
          />
        ))}
      </ul>
      <p className="medal-target">{target(best)}</p>
    </div>
  );
}

function HandsScore({
  session,
  attempts,
  mode,
  hands,
}: {
  session: Session.Session;
  attempts: readonly Attempt[];
  mode: Mode;
  hands: Hands;
}) {
  const latest = attempts.find(
    (attempt) =>
      (attempt.mode === mode || mode === "LearnMode") &&
      attempt.hands === hands,
  );
  const score = bestOf(mode, hands, attempts);
  return (
    <li>
      <span className="hands-name">{Hand.handsLabel(hands)}</span>
      {score !== undefined && latest !== undefined
        ? ` ${Score.percentLabel(score.percent)} · ${Format.date(session.zone, latest.startedAt)}`
        : " —"}
    </li>
  );
}

function HistoryTable({
  session,
  attempts,
}: {
  session: Session.Session;
  attempts: readonly Attempt[];
}) {
  if (attempts.length === 0)
    return <p className="history-empty">Not practiced yet.</p>;
  return (
    <section className="history-scroll" aria-label="History">
      <table className="history">
        <thead>
          <tr>
            {["Date", "Mode", "Hands", "Tempo", "Score", "Time"].map(
              (label) => (
                <th key={label}>{label}</th>
              ),
            )}
            <th>
              <span className="visually-hidden">Mistakes</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {attempts.map((attempt) => (
            <HistoryRow key={attempt.id} session={session} attempt={attempt} />
          ))}
        </tbody>
      </table>
    </section>
  );
}

function HistoryRow({
  session,
  attempt,
}: {
  session: Session.Session;
  attempt: Attempt;
}) {
  const values = [
    ["date", Format.dateAndTime(session.zone, attempt.startedAt)],
    ["mode", Attempt_.modeLabel(attempt.mode)],
    ["hands", Hand.handsLabel(attempt.hands)],
    ["tempo", `${attempt.tempoPercent}%`],
    ["score", Score.percentLabel(Score.ofAttempt(attempt).percent)],
    ["time", Format.duration(attempt.durationMs)],
  ] as const;
  return (
    <tr>
      {values.map(([name, value]) => (
        <td key={name}>{value}</td>
      ))}
      <td>
        {hasMistakes(attempt) ? (
          <ShowMistakes session={session} attempt={attempt} />
        ) : null}
      </td>
    </tr>
  );
}

/** Shows an attempt's mistakes on the score. Its accessible name carries the attempt's date and time, since every row has the same button. */
function ShowMistakes({
  session,
  attempt,
}: {
  session: Session.Session;
  attempt: Attempt;
}) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="button-small-quiet"
      aria-label={`Show mistakes from ${Format.dateAndTime(session.zone, attempt.startedAt)}`}
      onClick={() => dispatch(actions.pieceShowMistakesPressed(attempt))}
    >
      Show mistakes
    </button>
  );
}

/** The form for naming a new section or changing an existing one. */
export function PieceSectionDetailsForm({
  model,
  sectionForm,
}: {
  model: Model;
  sectionForm: SectionForm;
}) {
  const dispatch = useAppDispatch();
  const change = (changes: Partial<SectionForm>) =>
    dispatch(actions.pieceSectionFormChanged({ ...sectionForm, ...changes }));
  return (
    <form
      className="section-form"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        dispatch(actions.pieceSectionFormSubmitted());
      }}
    >
      <label>
        Name
        <input
          value={sectionForm.name}
          placeholder="Optional, e.g. Second phrase"
          onChange={(event) => change({ name: event.currentTarget.value })}
        />
      </label>
      <label>
        From measure
        <input
          type="number"
          value={sectionForm.start}
          onChange={(event) => change({ start: event.currentTarget.value })}
        />
      </label>
      <label>
        To measure
        <input
          type="number"
          value={sectionForm.end}
          onChange={(event) => change({ end: event.currentTarget.value })}
        />
      </label>
      <KeyPicker
        label="Key"
        workedOut={formRangeKey(model, sectionForm)}
        chosen={sectionForm.chosenKey}
        onChoose={(chosenKey) => change({ chosenKey })}
      />
      <button className="button button-primary" type="submit">
        Save
      </button>
      <button
        className="button"
        type="button"
        onClick={() => dispatch(actions.pieceSectionFormCancelled())}
      >
        Cancel
      </button>
      {sectionForm.error === undefined ? null : (
        <p className="form-error" role="alert">
          {sectionForm.error}
        </p>
      )}
    </form>
  );
}
