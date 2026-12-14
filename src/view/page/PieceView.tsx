import type { ReactNode } from "react";
import { z } from "zod";
import { maybe, parse } from "#core/schema.ts";
import { actions } from "#state/app/appAction.ts";
import * as Section from "#state/library/section.ts";
import type { Model, Practice, ScoreInfo } from "#state/page/piece.ts";
import * as Piece from "#state/page/piece.ts";
import * as PiecePlay from "#state/page/piecePlay.ts";
import * as PieceReview from "#state/page/pieceReview.ts";
import { activeAttempts } from "#state/page/pieceSections.ts";
import {
  practiceAction,
  type SummaryAction,
  summaryActionLabel,
  summaryActionMessage,
  troubleSpotLabel,
  troubleSpotShortLabel,
} from "#state/page/pieceSummary.ts";
import type { Offer } from "#state/page/pieceTroubleSpot.ts";
import {
  cursorBoxSchema,
  cursorState,
  divisionsAttribute,
  encodeGhosts,
  encodeMarks,
  measureBoxSchema,
  suggestionStartsAttribute,
} from "#state/page/pieceView.ts";
import * as Engine from "#state/practice/engine.ts";
import type { Session } from "#state/session.ts";
import * as Format from "#state/ui/format.ts";
import type { State as BadgeState } from "#state/ui/instrumentBadge.ts";
import * as Note from "#state/ui/note.ts";
import { useAppDispatch } from "#view/app/hooks.ts";
import { ScoreSheet } from "#view/app/ScoreSheet.tsx";
import { PieceDivisionParts } from "#view/page/PieceDivisionParts.tsx";
import { PieceDock } from "#view/page/PieceDock.tsx";
import { PieceHeader } from "#view/page/PieceHeader.tsx";
import { PieceHints } from "#view/page/PieceHints.tsx";
import { PieceSectionOffer } from "#view/page/PieceSectionOffer.tsx";
import { PieceSectionsBar } from "#view/page/PieceSections.tsx";
import { PieceSummary } from "#view/page/PieceSummary.tsx";
import { Keyboard } from "#view/ui/Keyboard.tsx";

/** The score view: the header, the section bar, the notation with what a run shows on it, and the controls docked below. */
export function PieceView({
  session,
  badge,
  model,
}: {
  session: Session;
  badge: BadgeState;
  model: Model;
}) {
  return (
    <main className="page page-piece">
      <PieceHeader session={session} badge={badge} model={model} />
      <div className="piece-bar" data-sticky-header="">
        <PieceSectionsBar session={session} model={model} />
        <RunStatus session={session} model={model} />
        <PieceDivisionParts session={session} model={model} />
      </div>
      <div className="score-area">
        <PieceScoreSheet session={session} model={model} />
        <PieceSectionOffer session={session} model={model} />
        <PieceHints session={session} model={model} />
        <PieceSummary session={session} model={model} />
      </div>
      <div className="piece-dock-area" data-sticky-footer="">
        <KeyboardPanel session={session} model={model} />
        <PieceDock
          model={model}
          attempts={activeAttempts(session, model)}
          noteColors={session.data.settings.noteColors}
          playOtherHand={session.data.settings.playOtherHand}
        />
      </div>
    </main>
  );
}

// STATUS

/**
 * A line under the section bar, shown only when there is something to say: what to tap next while picking measures,
 * the notes awaited while learning and any stumble to practice at once, the count-in, or the trouble spot of the mistakes on the score.
 */
function RunStatus({ session, model }: { session: Session; model: Model }) {
  const content = statusContent(session, model);
  if (content.length === 0) return null;
  return (
    <div className="status-strip" aria-live="polite">
      {content}
    </div>
  );
}

function statusContent(session: Session, model: Model): ReactNode[] {
  const { score, rangePick, activity } = model;
  if (score.kind === "Loading") return ["Rendering score…"];
  if (score.kind === "Failed") return [];
  switch (rangePick.kind) {
    case "PickingStart":
      return [
        "Tap the first measure of the range.",
        <CancelPick key="cancel" />,
      ];
    case "PickingEnd":
      return [
        `Range starts at measure ${rangePick.value}. Tap the last measure.`,
        <CancelPick key="cancel" />,
      ];
    case "Dividing":
      return [
        `Tap the measures where new sections begin · ${
          Section.divide(
            rangePick.range[0],
            rangePick.range[1],
            rangePick.divisions,
          ).length
        } part(s)`,
        <FinishDivision
          key="finish"
          disabled={rangePick.divisions.length === 0}
        />,
        <CancelPick key="cancel" />,
      ];
  }
  if (activity.kind === "Learning")
    return practiceStatus(session, model, activity);
  if (activity.kind === "Performing" && PiecePlay.countingIn(activity))
    return [
      <span key="count-in" className="play-count-in">
        Count-in…
      </span>,
    ];
  const offer =
    activity.kind === "Idle" ? Piece.troubleSpotOffer(model) : undefined;
  return offer === undefined
    ? []
    : [
        <PracticeTroubleSpot
          key="trouble-spot"
          action={practiceAction(offer)}
        />,
      ];
}

/** Offers the trouble spot of the mistakes on the score, once the summary that first offered it is closed. */
function PracticeTroubleSpot({ action }: { action: SummaryAction }) {
  const dispatch = useAppDispatch();
  return (
    <button
      type="button"
      className="button"
      onClick={() => dispatch(summaryActionMessage(action))}
    >
      {summaryActionLabel(action)}
    </button>
  );
}

function FinishDivision({ disabled }: { disabled: boolean }) {
  const dispatch = useAppDispatch();
  return (
    // biome-ignore lint/a11y/useButtonType: the DOM must match the original markup
    <button
      className="button button-primary"
      onClick={() => dispatch(actions.pieceDivisionFinished())}
      disabled={disabled}
    >
      Create sections
    </button>
  );
}

function CancelPick() {
  const dispatch = useAppDispatch();
  return (
    // biome-ignore lint/a11y/useButtonType: the DOM must match the original markup
    <button
      className="button button-quiet"
      onClick={() => dispatch(actions.pieceRangePickCancelled())}
    >
      Cancel
    </button>
  );
}

/**
 * The notes awaited in a Learn run, with the last wrong key and the run's accuracy and time,
 * or, while a stumble is on offer, the offer in their place, so that the line keeps to one row.
 */
function practiceStatus(
  session: Session,
  model: Model,
  practice: Practice,
): ReactNode[] {
  const stumble = practice.stumbles.current;
  const pending = Engine.pendingMidis(practice.engine).map(Note.name).join(" ");
  const wrong =
    model.wrongMidi === undefined
      ? ""
      : ` · ✗ wrong: ${Note.name(model.wrongMidi)}`;
  const pendingSpan = (
    <span key="pending" className="practice-pending">{`Play: ${pending}`}</span>
  );
  if (stumble !== undefined)
    return [
      pendingSpan,
      <PracticeStumble key="stumble" offer={stumble.offer} />,
    ];
  return [
    pendingSpan,
    <span key="wrong" className="practice-wrong">
      {wrong}
    </span>,
    <span key="stats" className="practice-stats">
      {`${Format.percentOrDash(Engine.accuracy(practice.engine))} · ${Format.duration(session.now - practice.startedAt)}`}
    </span>,
  ];
}

/**
 * Offers to stop a Learn run and practice the measures where it stumbled.
 * On narrow screens it shows a shorter label, so that the line keeps to one row.
 */
function PracticeStumble({ offer }: { offer: Offer }) {
  const dispatch = useAppDispatch();
  const label = `Stuck? ${troubleSpotLabel(offer.range, offer.switchesTo)}`;
  return (
    <button
      type="button"
      className="button practice-stumble"
      aria-label={label}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => dispatch(actions.pieceStumbleChosen())}
    >
      <span className="practice-stumble-wide">{label}</span>
      <span className="practice-stumble-narrow">
        {`Stuck? ${troubleSpotShortLabel(offer.range, offer.switchesTo)}`}
      </span>
    </button>
  );
}

// SCORE

function PieceScoreSheet({
  session,
  model,
}: {
  session: Session;
  model: Model;
}) {
  const dispatch = useAppDispatch();
  if (model.score.kind === "Failed")
    return (
      <div className="score-error">
        <h2>This piece could not be displayed</h2>
        <p>{model.score.value}</p>
        <a className="button" href="/">
          Back to Home
        </a>
      </div>
    );
  const range = Piece.shownRange(session, model);
  return (
    <ScoreSheet
      properties={{
        xml: model.piece.musicXml,
        marks: encodeMarks(model),
        ghosts: encodeGhosts(model),
        noteColoring: Piece.noteColoring(
          session.data.settings.noteColors,
          model,
        ),
      }}
      attributes={{
        "cursor-index": String(model.cursor),
        zoom: String(model.zoomPercent),
        "range-start": range === undefined ? "" : String(range[0]),
        "range-end": range === undefined ? "" : String(range[1]),
        divisions: divisionsAttribute(model.rangePick),
        "suggestion-starts": suggestionStartsAttribute(model.rangePick),
        "cursor-state": cursorState(model),
        "mistake-measures": PieceReview.mistakeMeasuresAttribute(model.review),
        "reveal-measure":
          model.reveal === undefined
            ? ""
            : `${model.reveal.measure}@${model.reveal.serial}`,
        "tapped-measure":
          model.sectionOffer === undefined
            ? ""
            : String(model.sectionOffer.measure),
      }}
      events={{
        "score-loaded": (event) => {
          dispatch(actions.pieceScoreLoaded(event.detail as ScoreInfo));
        },
        "score-error": (event) => {
          const message = parse(
            z.object({ message: z.string() }),
            event.detail,
          );
          if (message.ok)
            dispatch(actions.pieceScoreFailed(message.value.message));
        },
        "measure-selected": (event) => {
          const tapped = parse(measureTappedSchema, event.detail);
          if (tapped.ok)
            dispatch(
              actions.pieceMeasureTapped(
                tapped.value.measure,
                tapped.value.box,
              ),
            );
        },
        "measure-drag-started": () => {
          dispatch(actions.pieceMeasureDragStarted());
        },
        "measures-dragged": (event) => {
          const dragged = parse(measuresDraggedSchema, event.detail);
          if (dragged.ok)
            dispatch(
              actions.pieceMeasuresDragged(
                dragged.value.firstMeasureNumber,
                dragged.value.lastMeasureNumber,
              ),
            );
        },
        "cursor-placed": (event) => {
          const box = parse(cursorBoxSchema, event.detail);
          if (box.ok) dispatch(actions.pieceCursorPlaced(box.value));
        },
      }}
    />
  );
}

const measureTappedSchema = z
  .object({
    measureNumber: z.int(),
    box: maybe(measureBoxSchema),
  })
  .transform(({ measureNumber, box }) => ({ measure: measureNumber, box }));

const measuresDraggedSchema = z.object({
  firstMeasureNumber: z.int(),
  lastMeasureNumber: z.int(),
});

// KEYBOARD

function KeyboardPanel({ session, model }: { session: Session; model: Model }) {
  const dispatch = useAppDispatch();
  if (!model.keyboardShown) return null;
  return (
    <Keyboard
      config={{
        onNoteOn: (midi) => dispatch(actions.pieceScreenKeyPressed(midi)),
        onNoteOff: (midi) => dispatch(actions.pieceScreenKeyReleased(midi)),
        lowest: 36,
        highest: 96,
        highlighted: session.heldKeys,
      }}
    />
  );
}
