/** Events received from the bridges. */
import * as D from "#core/decode.ts";
import type { Result } from "#core/result.ts";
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

const shippedGradesDecoder: D.Decoder<ShippedGrades> = D.combine<ShippedGrades>(
  {
    analyserVersion: D.field("analyserVersion", D.int),
    grades: D.field("grades", D.dict(PieceGrade.decoder)),
  },
);

export const decoder: D.Decoder<BridgeAction> = D.andThen(
  byTag,
  D.field("tag", D.string),
);

/** Decodes a message received from a bridge into the action that reports it. */
export function decode(message: unknown): Result<string, BridgeAction> {
  return D.decodeValue(decoder, message);
}

const millisToPosix = D.map((millis: number) => millis, D.int);

function byTag(tag: string): D.Decoder<BridgeAction> {
  switch (tag) {
    case "storage/loaded":
      return D.map(
        actions.bridgeStorageLoaded,
        D.combine({
          pieces: D.field("pieces", D.list(Piece.decoder)),
          builtInChoices: D.field(
            "builtInChoices",
            D.list(BuiltIn.choiceDecoder),
          ),
          sections: D.field("sections", D.list(Section.decoder)),
          attempts: D.field("attempts", D.list(Attempt.decoder)),
          exercises: D.field("exercises", D.list(Exercise.decoder)),
          exerciseAttempts: D.field(
            "exerciseAttempts",
            D.list(ExerciseAttempt.decoder),
          ),
          scaleAttempts: D.field("scaleAttempts", D.list(ScaleAttempt.decoder)),
          analyses: D.field("analyses", D.list(PieceIndex.decoder)),
          sightReading: D.field(
            "sightReading",
            D.nullable(SightReading.decoder),
          ),
          scales: D.field("scales", D.nullable(Scales.decoder)),
          settings: D.field("settings", D.nullable(Settings.decoder)),
          assistantPassword: D.field("assistantPassword", D.nullable(D.string)),
        }),
      );

    case "storage/error":
      return D.map(actions.bridgeStorageFailed, D.field("message", D.string));

    case "builtIn/listed":
      // Shipped grades that cannot be read are left out, so that the built-in pieces are analysed on the device instead.
      return D.map(
        ({ entries, collections, grades }) =>
          actions.bridgeBuiltInsListed(entries, collections, grades),
        D.combine<{
          entries: readonly BuiltIn.Entry[];
          collections: readonly Collection.Collection[];
          grades: ShippedGrades | undefined;
        }>({
          entries: D.field("entries", BuiltIn.manifestDecoder),
          collections: D.field("collections", D.list(Collection.decoder)),
          grades: D.oneOf<ShippedGrades | undefined>([
            D.field("grades", shippedGradesDecoder),
            D.succeed(undefined),
          ]),
        }),
      );

    case "builtIn/indexRead":
      return D.map(
        actions.bridgeBuiltInIndexRead,
        D.field("index", ExerciseIndex.shippedDecoder),
      );

    case "builtIn/indexFailed":
      return D.succeed(actions.bridgeBuiltInIndexFailed());

    case "builtIn/listFailed":
      return D.map(
        actions.bridgeBuiltInsListFailed,
        D.field("reason", D.string),
      );

    case "builtIn/loaded":
      return D.map(
        ({ pieceId, musicXml }) =>
          actions.bridgeBuiltInLoaded(pieceId, musicXml),
        D.combine<{ pieceId: string; musicXml: string }>({
          pieceId: D.field("pieceId", D.string),
          musicXml: D.field("musicXml", D.string),
        }),
      );

    case "builtIn/loadFailed":
      return D.map(
        ({ pieceId, reason }) =>
          actions.bridgeBuiltInLoadFailed(pieceId, reason),
        D.combine<{ pieceId: string; reason: string }>({
          pieceId: D.field("pieceId", D.string),
          reason: D.field("reason", D.string),
        }),
      );

    case "midi/state":
      return D.map(actions.bridgeMidiChanged, Midi.decoder);

    case "midi/noteOn":
      return D.map(
        ({ midi, at }) => actions.bridgeMidiNoteOn(midi, at),
        D.combine<{ midi: number; at: number }>({
          midi: D.field("midi", D.int),
          at: D.field("at", millisToPosix),
        }),
      );

    case "midi/noteOff":
      return D.map(
        ({ midi, at }) => actions.bridgeMidiNoteOff(midi, at),
        D.combine<{ midi: number; at: number }>({
          midi: D.field("midi", D.int),
          at: D.field("at", millisToPosix),
        }),
      );

    case "playback/started":
      return D.map(actions.bridgePlaybackStarted, D.field("originMs", D.float));

    case "playback/position":
      return D.map(actions.bridgePlaybackPosition, D.field("index", D.int));

    case "playback/ended":
      return D.succeed(actions.bridgePlaybackEnded());

    case "files/scores":
      return D.map(
        actions.bridgeScoresPicked,
        D.field("files", D.list(pickedScoreDecoder)),
      );

    case "files/rejected":
      return D.map(
        actions.bridgeFileRejected,
        D.combine({
          name: D.field("name", D.string),
          reason: D.field("reason", D.string),
        }),
      );

    case "files/bundle":
      return D.map(actions.bridgeBundlePicked, D.field("text", D.string));

    case "files/declarations":
      return D.map(
        ({ pieceId, declarations }) =>
          actions.bridgeDeclarationsRead(pieceId, declarations),
        D.combine<{ pieceId: string; declarations: Declared.Declared }>({
          pieceId: D.field("pieceId", D.string),
          declarations: D.field("declarations", Declared.decoder),
        }),
      );

    case "score/extracted":
      return D.map(
        actions.bridgeScoreExtracted,
        D.combine({
          pieceId: D.field("pieceId", D.string),
          steps: D.field("steps", Step.listDecoder),
          measures: D.field("measures", Measure.listDecoder),
        }),
      );

    case "score/extractFailed":
      return D.map(
        actions.bridgeScoreExtractFailed,
        D.field("pieceId", D.string),
      );

    case "assistant/connection":
      return D.map(actions.bridgeConnectionChecked, Status.connectionDecoder);

    case "assistant/reply":
      return D.map(
        ({ requestId, content }) =>
          actions.bridgeAssistantReplied(requestId, content),
        D.combine<{ requestId: string; content: string }>({
          requestId: D.field("requestId", D.string),
          content: D.field("content", D.string),
        }),
      );

    case "assistant/failed":
      return D.map(
        actions.bridgeAssistantFailed,
        D.field("requestId", D.string),
      );

    case "excerpt/built":
      return D.map(
        ({ requestId, musicXml }) =>
          actions.bridgeExcerptBuilt(requestId, musicXml),
        D.combine<{ requestId: string; musicXml: string }>({
          requestId: D.field("requestId", D.string),
          musicXml: D.field("musicXml", D.string),
        }),
      );

    case "excerpt/failed":
      return D.map(actions.bridgeExcerptFailed, D.field("requestId", D.string));

    default:
      return D.fail(`Unknown event: ${tag}`);
  }
}

const pickedScoreDecoder: D.Decoder<PickedScore> = D.combine<PickedScore>({
  name: D.field("name", D.string),
  musicXml: D.field("musicXml", D.string),
  declared: D.field("declarations", Declared.decoder),
});
