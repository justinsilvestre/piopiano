/**
 * What choosing sight-reading exercises needs to know from the session, shared by the pages that choose or show them.
 */
import { fromList } from "#core/dict.ts";
import * as Piece from "#state/library/piece.ts";
import * as Session from "#state/session.ts";
import type * as Select from "#state/sightReading/select.ts";
import * as SightReading from "#state/sightReading.ts";

export function selectionContext(session: Session.Session): Select.Context {
  return {
    sightReading: session.data.sightReading ?? SightReading.default_,
    index: Session.exerciseIndex(session),
    pieces: fromList(
      Session.pieces(session).map(
        (piece) =>
          [
            piece.id,
            {
              pieceId: piece.id,
              composer: piece.composer,
              isBuiltIn: Piece.isBuiltIn(piece),
            },
          ] as const,
      ),
    ),
    exercises: session.data.exercises,
    attempts: session.data.exerciseAttempts,
    now: session.now,
    zone: session.zone,
  };
}
