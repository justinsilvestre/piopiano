/** Events received from the bridges. */
import { z } from "zod";
import type { Result } from "#core/result.ts";
import { float, maybe, nullable, parse } from "#core/schema.ts";
import { actions } from "#state/app/appAction.ts";
import * as Status from "#state/assistant/status.ts";
import type { BridgeAction } from "#state/bridge/bridgeActions.ts";
import * as BuiltIn from "#state/library/builtIn.ts";
import * as Collection from "#state/library/collection.ts";
import * as Declared from "#state/library/declared.ts";
import * as Piece from "#state/library/piece.ts";
import * as Section from "#state/library/section.ts";
import * as Midi from "#state/midi.ts";
import * as Attempt from "#state/progress/attempt.ts";
import * as ScaleAttempt from "#state/scales/attempt.ts";
import * as Scales from "#state/scales.ts";
import * as Measure from "#state/score/measure.ts";
import * as Step from "#state/score/step.ts";
import * as Settings from "#state/settings.ts";
import * as Exercise from "#state/sightReading/exercise.ts";
import * as ExerciseAttempt from "#state/sightReading/exerciseAttempt.ts";
import * as ExerciseIndex from "#state/sightReading/exerciseIndex.ts";
import * as PieceGrade from "#state/sightReading/pieceGrade.ts";
import * as PieceIndex from "#state/sightReading/pieceIndex.ts";
import * as SightReading from "#state/sightReading.ts";

export type PickedScore = Readonly<{
  name: string;
  musicXml: string;
  declared: Declared.Declared;
}>;

/**
 * The grades of the built-in pieces as shipped, by piece id, with the version of the analyser that worked them out.
 * A piece listed with no grade has no candidate excerpts.
 */
export type ShippedGrades = Readonly<{
  analyserVersion: number;
  grades: ReadonlyMap<string, PieceGrade.PieceGrade | undefined>;
}>;

const shippedGradesSchema = z.object({
  analyserVersion: z.int(),
  grades: z
    .record(z.string(), PieceGrade.schema)
    .transform((grades) => new Map(Object.entries(grades))),
}) satisfies z.ZodType<ShippedGrades>;

const pickedScoreSchema = z
  .object({
    name: z.string(),
    musicXml: z.string(),
    declarations: Declared.schema,
  })
  .transform(
    ({ name, musicXml, declarations }): PickedScore => ({
      name,
      musicXml,
      declared: declarations,
    }),
  );

/** Reads a message received from a bridge into the action that reports it. */
export function decode(message: unknown): Result<string, BridgeAction> {
  return parse(schema, message);
}

/** A message with the given tag, whose other fields the payload schema reads. */
function on<const Tag extends string, T>(
  tag: Tag,
  payload: z.ZodType<T>,
  toAction: (payload: T) => BridgeAction,
) {
  // The payload reads a message already known to carry the tag.
  const fields = payload as z.ZodType<T, { tag: Tag }>;
  return z
    .looseObject({ tag: z.literal(tag) })
    .pipe(fields)
    .transform(toAction);
}

const nothing = z.object({});

const schema = z.discriminatedUnion("tag", [
  on(
    "storage/loaded",
    z.object({
      pieces: z.array(Piece.schema),
      builtInChoices: z.array(BuiltIn.choiceSchema),
      sections: z.array(Section.schema),
      attempts: z.array(Attempt.schema),
      exercises: z.array(Exercise.schema),
      exerciseAttempts: z.array(ExerciseAttempt.schema),
      scaleAttempts: z.array(ScaleAttempt.schema),
      analyses: z.array(PieceIndex.schema),
      sightReading: nullable(SightReading.schema),
      scales: nullable(Scales.schema),
      settings: nullable(Settings.schema),
      assistantPassword: nullable(z.string()),
    }),
    actions.bridgeStorageLoaded,
  ),
  on("storage/error", z.object({ message: z.string() }), ({ message }) =>
    actions.bridgeStorageFailed(message),
  ),
  // Shipped grades that cannot be read are left out, so that the built-in pieces are analysed on the device instead.
  on(
    "builtIn/listed",
    z.object({
      entries: BuiltIn.manifestSchema,
      collections: z.array(Collection.schema),
      grades: maybe(shippedGradesSchema),
    }),
    ({ entries, collections, grades }) =>
      actions.bridgeBuiltInsListed(entries, collections, grades),
  ),
  on(
    "builtIn/indexRead",
    z.object({ index: ExerciseIndex.shippedSchema }),
    ({ index }) => actions.bridgeBuiltInIndexRead(index),
  ),
  on("builtIn/indexFailed", nothing, () => actions.bridgeBuiltInIndexFailed()),
  on("builtIn/listFailed", z.object({ reason: z.string() }), ({ reason }) =>
    actions.bridgeBuiltInsListFailed(reason),
  ),
  on(
    "builtIn/loaded",
    z.object({ pieceId: z.string(), musicXml: z.string() }),
    ({ pieceId, musicXml }) => actions.bridgeBuiltInLoaded(pieceId, musicXml),
  ),
  on(
    "builtIn/loadFailed",
    z.object({ pieceId: z.string(), reason: z.string() }),
    ({ pieceId, reason }) => actions.bridgeBuiltInLoadFailed(pieceId, reason),
  ),
  on("midi/state", Midi.schema, actions.bridgeMidiChanged),
  on("midi/noteOn", z.object({ midi: z.int(), at: z.int() }), ({ midi, at }) =>
    actions.bridgeMidiNoteOn(midi, at),
  ),
  on("midi/noteOff", z.object({ midi: z.int(), at: z.int() }), ({ midi, at }) =>
    actions.bridgeMidiNoteOff(midi, at),
  ),
  on("playback/started", z.object({ originMs: float }), ({ originMs }) =>
    actions.bridgePlaybackStarted(originMs),
  ),
  on("playback/position", z.object({ index: z.int() }), ({ index }) =>
    actions.bridgePlaybackPosition(index),
  ),
  on("playback/ended", nothing, () => actions.bridgePlaybackEnded()),
  on(
    "files/scores",
    z.object({ files: z.array(pickedScoreSchema) }),
    ({ files }) => actions.bridgeScoresPicked(files),
  ),
  on(
    "files/rejected",
    z.object({ name: z.string(), reason: z.string() }),
    actions.bridgeFileRejected,
  ),
  on("files/bundle", z.object({ text: z.string() }), ({ text }) =>
    actions.bridgeBundlePicked(text),
  ),
  on(
    "files/declarations",
    z.object({ pieceId: z.string(), declarations: Declared.schema }),
    ({ pieceId, declarations }) =>
      actions.bridgeDeclarationsRead(pieceId, declarations),
  ),
  on(
    "score/extracted",
    z.object({
      pieceId: z.string(),
      steps: Step.listSchema,
      measures: Measure.listSchema,
    }),
    actions.bridgeScoreExtracted,
  ),
  on("score/extractFailed", z.object({ pieceId: z.string() }), ({ pieceId }) =>
    actions.bridgeScoreExtractFailed(pieceId),
  ),
  on(
    "assistant/connection",
    Status.connectionSchema,
    actions.bridgeConnectionChecked,
  ),
  on(
    "assistant/reply",
    z.object({ requestId: z.string(), content: z.string() }),
    ({ requestId, content }) =>
      actions.bridgeAssistantReplied(requestId, content),
  ),
  on("assistant/failed", z.object({ requestId: z.string() }), ({ requestId }) =>
    actions.bridgeAssistantFailed(requestId),
  ),
  on(
    "excerpt/built",
    z.object({ requestId: z.string(), musicXml: z.string() }),
    ({ requestId, musicXml }) =>
      actions.bridgeExcerptBuilt(requestId, musicXml),
  ),
  on("excerpt/failed", z.object({ requestId: z.string() }), ({ requestId }) =>
    actions.bridgeExcerptFailed(requestId),
  ),
]);
