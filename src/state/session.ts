/**
 * Everything the pages share: the user's data, the state of the instrument, the clock, and the
 * progress of requests to the assistant. The assistant's password is kept here, outside the data, so
 * that it never enters a bundle. So are the entries of the built-in pieces, their collections, their grades,
 * and, once sight-reading has asked for it, their exercise index, all of which ship with the app.
 * `deviceAnalyses` are the analyses worked out and stored on this device.
 * `shippedAnalysed` lists the built-in pieces that ship analysed by the current analyser.
 *
 * The grades of the pieces are kept rather than worked out when a page asks for them, since a library may hold thousands of analysed pieces.
 * Analyses and shipped grades are therefore changed only through `setShippedGrades`, `setDeviceAnalyses`, `putDeviceAnalysis`, and `removeDeviceAnalysis`,
 * which keep the grades in step.
 */
import { sortBy } from "#core/compare.ts";
import { insert, remove, values } from "#core/dict.ts";
import type { Posix, Zone } from "#core/time.ts";
import type { Status } from "#state/assistant/status.ts";
import type * as Bundle from "#state/bundle.ts";
import * as BuiltIn from "#state/library/builtIn.ts";
import type { Collection } from "#state/library/collection.ts";
import * as Piece from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import type * as Midi from "#state/midi.ts";
import type { Attempt } from "#state/progress/attempt.ts";
import * as PracticeDays from "#state/progress/practiceDays.ts";
import * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import type { PieceGrade } from "#state/sightReading/pieceGrade.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";
import * as Preparation from "#state/sightReading/preparation.ts";
import type { Sources } from "#state/sightReading.ts";
import * as SightReading from "#state/sightReading.ts";

export type Session = Readonly<{
  data: Bundle.Data;
  midi: Midi.State;
  now: Posix;
  zone: Zone;
  heldKeys: readonly number[];
  assistantPassword: string | undefined;
  assistant: ReadonlyMap<string, Status>;
  deviceAnalyses: ReadonlyMap<string, PieceIndex.PieceIndex>;
  builtIns: readonly BuiltIn.Entry[];
  collections: readonly Collection[];
  shippedAnalysed: ReadonlySet<string>;
  builtInIndex: BuiltInIndex;
  builtInGrades: ReadonlyMap<string, PieceGrade>;
  deviceGrades: ReadonlyMap<string, PieceGrade>;
}>;

/**
 * Where the built-in pieces' exercise index stands. It is read only when sight-reading first needs it.
 * When it cannot be read, the built-in pieces are analysed on the device instead.
 */
export type BuiltInIndex =
  | { kind: "NotRead" }
  | { kind: "Reading" }
  | { kind: "Read"; value: ExerciseIndex.ExerciseIndex }
  | { kind: "Unreadable" };

/** The days on which the user practiced, from the recorded attempts. */
export function practiceDays(session: Session): PracticeDays.PracticeDays {
  const { sightReading } = session.data;
  return {
    sightReading:
      sightReading === undefined
        ? new Set()
        : PracticeDays.sightReadingDays(
            session.zone,
            sightReading.dailyGoal,
            session.data.exerciseAttempts,
          ),
    playing: PracticeDays.playingDays(
      session.zone,
      session.data.attempts,
      session.data.scaleAttempts,
    ),
  };
}

/** The grade of every piece whose grade is known, by piece id. */
export function pieceGrades(session: Session): Map<string, PieceGrade> {
  // Adds the few device grades to the many built-in ones, rather than the other way round, since this runs on every view of the library.
  const grades = new Map(session.builtInGrades);
  for (const [id, grade] of session.deviceGrades)
    if (!session.builtInGrades.has(id)) grades.set(id, grade);
  return grades;
}

/** Takes the grades shipped with the built-in pieces, by piece id; a piece listed with no grade has no candidate excerpts. */
export function setShippedGrades(
  shipped: ReadonlyMap<string, PieceGrade | undefined>,
  session: Session,
): Session {
  const builtInGrades = new Map<string, PieceGrade>();
  for (const [id, grade] of shipped)
    if (grade !== undefined) builtInGrades.set(id, grade);
  return {
    ...session,
    shippedAnalysed: new Set(shipped.keys()),
    builtInGrades,
  };
}

/** Replaces the analyses worked out on this device, and keeps their grades. */
export function setDeviceAnalyses(
  onDevice: ReadonlyMap<string, PieceIndex.PieceIndex>,
  session: Session,
): Session {
  const deviceGrades = new Map<string, PieceGrade>();
  for (const [id, pieceIndex] of onDevice)
    if (hasCurrentGrade(pieceIndex) && pieceIndex.grade !== undefined)
      deviceGrades.set(id, pieceIndex.grade);
  return { ...session, deviceAnalyses: onDevice, deviceGrades };
}

/** Keeps an analysis worked out on this device, and its grade. */
export function putDeviceAnalysis(
  pieceIndex: PieceIndex.PieceIndex,
  session: Session,
): Session {
  return {
    ...session,
    deviceAnalyses: insert(
      pieceIndex.pieceId,
      pieceIndex,
      session.deviceAnalyses,
    ),
    deviceGrades: insertGrade(
      pieceIndex.pieceId,
      pieceIndex,
      remove(pieceIndex.pieceId, session.deviceGrades),
    ),
  };
}

export function removeDeviceAnalysis(
  pieceId: string,
  session: Session,
): Session {
  return {
    ...session,
    deviceAnalyses: remove(pieceId, session.deviceAnalyses),
    deviceGrades: remove(pieceId, session.deviceGrades),
  };
}

function hasCurrentGrade(pieceIndex: PieceIndex.PieceIndex): boolean {
  return pieceIndex.grade !== undefined && PieceIndex.isCurrent(pieceIndex);
}

function insertGrade(
  id: string,
  pieceIndex: PieceIndex.PieceIndex,
  grades: ReadonlyMap<string, PieceGrade>,
): ReadonlyMap<string, PieceGrade> {
  return pieceIndex.grade !== undefined && PieceIndex.isCurrent(pieceIndex)
    ? insert(id, pieceIndex.grade, grades)
    : grades;
}

/** Whether a piece's shipped analysis is in use, rather than one worked out on the device. */
function isShipped(session: Session, pieceId: string): boolean {
  return (
    session.builtInIndex.kind !== "Unreadable" &&
    session.shippedAnalysed.has(pieceId)
  );
}

/** Whether a piece has a current analysis, shipped with the app or worked out on this device. */
export function isAnalysed(session: Session, pieceId: string): boolean {
  return Preparation.isAnalysed(
    (id) => isShipped(session, id),
    session.deviceAnalyses,
    pieceId,
  );
}

/** The exercise index of every analysed piece: the built-in pieces' shipped index, once read, and that of the pieces analysed on this device. */
export function exerciseIndex(session: Session): ExerciseIndex.ExerciseIndex {
  const onDevice = ExerciseIndex.fromPieces(
    values(session.deviceAnalyses).filter(
      (pieceIndex) =>
        PieceIndex.isCurrent(pieceIndex) &&
        !isShipped(session, pieceIndex.pieceId),
    ),
  );
  return session.builtInIndex.kind === "Read"
    ? ExerciseIndex.union(onDevice, session.builtInIndex.value)
    : onDevice;
}

/** Whether exercises cannot be chosen yet because the built-in pieces' index is still to be read. */
export function isPreparingExercises(session: Session): boolean {
  const { kind } = session.builtInIndex;
  return (
    (kind === "NotRead" || kind === "Reading") &&
    sourcesOf(session) === "OwnAndBuiltIn"
  );
}

function sourcesOf(session: Session): Sources {
  return (session.data.sightReading ?? SightReading.default_).sources;
}

/** The user's own pieces followed by the built-in pieces. */
export function pieces(session: Session): Piece.Piece[] {
  return [...session.data.pieces, ...builtInPieces(session)];
}

/** The built-in pieces, with the user's choices applied. */
export function builtInPieces(session: Session): Piece.Piece[] {
  return BuiltIn.toPieces(session.data.builtInChoices, session.builtIns);
}

/** How many pieces have yet to be analysed for sight-reading, given the sources the user has chosen. */
export function piecesWaitingForAnalysis(session: Session): number {
  return Preparation.waitingCount(
    sourcesOf(session),
    (pieceId) => isAnalysed(session, pieceId),
    pieces(session).map((piece) => ({
      id: piece.id,
      isBuiltIn: Piece.isBuiltIn(piece),
    })),
  );
}

/** The user's own pieces that have no current analysis, in library order. */
export function ownPiecesWaitingForAnalysis(session: Session): Piece.Piece[] {
  return session.data.pieces.filter((piece) => !isAnalysed(session, piece.id));
}

export function findPiece(
  id: string,
  session: Session,
): Piece.Piece | undefined {
  return pieces(session).find((piece) => piece.id === id);
}

export function sectionsForPiece(
  pieceId: string,
  session: Session,
): Section.Section[] {
  return Section.forPiece(pieceId, session.data.sections);
}

/** Attempts for a piece, most recent first. */
export function attemptsForPiece(pieceId: string, session: Session): Attempt[] {
  return sortBy(
    (attempt) => -attempt.startedAt,
    session.data.attempts.filter((attempt) => attempt.pieceId === pieceId),
  );
}

/** Where a request to the assistant about a piece stands, if there is one. */
export function assistantStatus(
  pieceId: string,
  session: Session,
): Status | undefined {
  return session.assistant.get(pieceId);
}
