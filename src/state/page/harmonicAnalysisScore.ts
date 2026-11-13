/**
 * How the harmonic analysis page gets a piece's music: its notes, read once when the piece is opened,
 * and the notation of one stretch of measures at a time, asked for as the cursor moves through the piece.
 */
import { equals } from "#core/equals.ts";
import type { Effect } from "#state/app/effect.ts";
import { type Update, updated } from "#state/app/updated.ts";
import * as ScoreEffect from "#state/effects/scoreEffects.ts";
import { measureIndexAt } from "#state/harmonicAnalysis/position.ts";
import {
  analysisOfScore,
  writtenSteps,
} from "#state/harmonicAnalysis/scoreAnalysis.ts";
import type { Piece } from "#state/library/piece.ts";
import type { Model, Open } from "#state/page/harmonicAnalysis.ts";
import { notesStruckAt } from "#state/page/harmonicAnalysisSound.ts";
import {
  type Stretch,
  stretchAround,
} from "#state/page/harmonicAnalysisStretch.ts";
import { findPiece, type Session } from "#state/session.ts";

/** The page for a piece: as it is if it already shows the piece, and otherwise waiting for the piece's notes to be read. */
export function opened(piece: Piece, model: Model): Update<Model> {
  if (model.subject.pieceId === piece.id && model.kind !== "Unreadable")
    return updated(model);
  const subject = {
    pieceId: piece.id,
    title: piece.title,
    composer: piece.composer,
    passage: undefined,
  };
  return updated({ kind: "Loading", subject }, ScoreEffect.extractScore(piece));
}

/** Opens the analysis of the piece the page is waiting for, at its first note, and asks for the notation of its first measures. */
export function onScoreExtracted(
  session: Session,
  pieceId: string,
  score: ScoreEffect.ExtractedScore,
  model: Model,
): Update<Model> {
  if (model.kind !== "Loading" || model.subject.pieceId !== pieceId)
    return updated(model);
  const analysis = analysisOfScore(score);
  const page: Open = {
    kind: "Open",
    subject: model.subject,
    analysis,
    notesStruck: notesStruckAt(writtenSteps(score.steps)),
    eventIndex: 0,
    chosenId: undefined,
    heardAs: { kind: "Everything" },
    playsNotes: true,
    explanation: undefined,
    sheet: undefined,
    awaited: undefined,
    sheetFailed: false,
  };
  return analysis.events.length === 0
    ? updated({ kind: "Unreadable", subject: model.subject })
    : withStretchInView(session, page);
}

export function onScoreExtractFailed(pieceId: string, model: Model): Model {
  return model.kind === "Loading" && model.subject.pieceId === pieceId
    ? { kind: "Unreadable", subject: model.subject }
    : model;
}

/** The page with the stretch around its cursor asked for, unless that stretch is the one drawn or already on its way. */
export function withStretchInView(session: Session, page: Open): Update<Model> {
  const wanted = stretchAt(page);
  if (equals(wanted, page.sheet?.stretch))
    return updated({ ...page, awaited: undefined });
  if (equals(wanted, page.awaited)) return updated(page);
  return updated(
    { ...page, awaited: wanted, sheetFailed: false },
    ...excerptRequest(session, page, wanted),
  );
}

/** Draws the notation that has arrived, if it is that of the stretch the page is waiting for. */
export function onExcerptBuilt(
  requestId: string,
  musicXml: string,
  model: Model,
): Model {
  if (!awaits(model, requestId)) return model;
  return {
    ...model,
    sheet: {
      stretch: model.awaited,
      musicXml,
      drawn: undefined,
    },
    awaited: undefined,
  };
}

export function onExcerptFailed(requestId: string, model: Model): Model {
  return awaits(model, requestId)
    ? { ...model, awaited: undefined, sheetFailed: true }
    : model;
}

function awaits(
  model: Model,
  requestId: string,
): model is Open & { awaited: Stretch } {
  return (
    model.kind === "Open" &&
    model.awaited !== undefined &&
    requestIdOf(model.subject.pieceId, model.awaited) === requestId
  );
}

/** The stretch that should be in view with the cursor where it is. */
function stretchAt({ analysis, eventIndex }: Open): Stretch {
  const onset = analysis.events[eventIndex]?.onset ?? 0;
  return stretchAround(
    measureIndexAt(analysis.measures, onset),
    analysis.measures.length,
  );
}

function excerptRequest(
  session: Session,
  page: Open,
  stretch: Stretch,
): readonly Effect[] {
  const { pieceId } = page.subject;
  const piece = pieceId === undefined ? undefined : findPiece(pieceId, session);
  if (piece === undefined) return [];
  return [
    ScoreEffect.buildExcerpt(requestIdOf(pieceId, stretch), piece, {
      ...stretch,
      adaptations: [],
      tempoBpm: 0,
      layout: "InPlace",
    }),
  ];
}

function requestIdOf(pieceId: string | undefined, stretch: Stretch): string {
  return `analysis ${pieceId} ${stretch.firstMeasure}-${stretch.lastMeasure}`;
}
