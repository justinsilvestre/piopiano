/** Reading scores without showing them: their steps and measures, and excerpts of them. */
import type * as Piece from "#state/library/piece.ts";
import type { Measure } from "#state/score/measure.ts";
import type { Step } from "#state/score/step.ts";
import type { Adaptation } from "#state/sightReading/exercise.ts";

export type ScoreEffects = {
  /** Works out the steps and written measures of a score. */
  extractScore(score: ScoreSource): Promise<ExtractedScore>;
  /** Builds the MusicXML of an excerpt of a score. */
  buildExcerpt(score: ScoreSource, excerpt: ExcerptRequest): Promise<string>;
};

/**
 * A piece's score: the MusicXML of a piece the user added, or the file name of a built-in piece,
 * which is read only when it is needed.
 */
export type ScoreSource =
  | Readonly<{ kind: "Text"; musicXml: string }>
  | Readonly<{ kind: "BuiltInFile"; file: string }>;

export type ExtractedScore = Readonly<{
  steps: readonly Step[];
  measures: readonly Measure[];
}>;

/**
 * The measures at the given written positions, counted from 0 and inclusive, with the adaptations applied.
 * `OnItsOwn` writes them as a short piece: numbered from 1, with the given tempo, in quarter notes per minute, as its only tempo,
 * and a final barline. `InPlace` leaves them as part of their piece: with their own numbers, tempo marks, and last barline,
 * and with every measure asked for, so that a measure's position in the excerpt tells its position in the piece.
 */
export type ExcerptRequest = Readonly<{
  firstMeasure: number;
  lastMeasure: number;
  adaptations: readonly Adaptation[];
  tempoBpm: number;
  layout: ExcerptLayout;
}>;

export type ExcerptLayout = "OnItsOwn" | "InPlace";

export type ScoreEffect =
  | Readonly<{ type: "extractScore"; pieceId: string; score: ScoreSource }>
  | Readonly<{
      type: "buildExcerpt";
      requestId: string;
      score: ScoreSource;
      excerpt: ExcerptRequest;
    }>;

/** Works out the steps and measures of a piece's score without showing it. */
export const extractScore = (piece: Piece.Piece) =>
  ({
    type: "extractScore",
    pieceId: piece.id,
    score: scoreOf(piece),
  }) as const satisfies ScoreEffect;

/** Builds the MusicXML of an excerpt of a piece. The answer comes back with the same request id. */
export const buildExcerpt = (
  requestId: string,
  piece: Piece.Piece,
  excerpt: ExcerptRequest,
) =>
  ({
    type: "buildExcerpt",
    requestId,
    score: scoreOf(piece),
    excerpt,
  }) as const satisfies ScoreEffect;

/** The stored MusicXML of a piece of the user's own, or the file of a built-in one. */
function scoreOf(piece: Piece.Piece): ScoreSource {
  return piece.edition !== undefined
    ? { kind: "BuiltInFile", file: piece.edition.file }
    : { kind: "Text", musicXml: piece.musicXml };
}
