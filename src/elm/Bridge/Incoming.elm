module Bridge.Incoming exposing (Event(..), PickedScore, decoder)

{-| Events received from the bridges.
-}

import Assistant.Status as Status exposing (Connection)
import Json.Decode as Decode exposing (Decoder)
import Library.Declared as Declared exposing (Declared)
import Library.Piece as Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import Midi
import Progress.Attempt as Attempt exposing (Attempt)
import Settings exposing (Settings)
import SightReading exposing (SightReading)
import SightReading.Exercise as Exercise exposing (Exercise)
import SightReading.ExerciseAttempt as ExerciseAttempt exposing (ExerciseAttempt)
import Time


type Event
    = StorageLoaded { pieces : List Piece, sections : List Section, attempts : List Attempt, exercises : List Exercise, exerciseAttempts : List ExerciseAttempt, sightReading : Maybe SightReading, settings : Maybe Settings, assistantPassword : Maybe String }
    | StorageFailed String
    | MidiChanged Midi.State
    | MidiNoteOn Int Time.Posix
    | MidiNoteOff Int Time.Posix
    | PlaybackStarted Float
    | PlaybackPosition Int
    | PlaybackEnded
    | ScoresPicked (List PickedScore)
    | FileRejected { name : String, reason : String }
    | BundlePicked String
    | DeclarationsRead String Declared
    | ConnectionChecked Connection
    | AssistantReplied String String
    | AssistantFailed String


type alias PickedScore =
    { name : String
    , musicXml : String
    , declared : Declared
    }


decoder : Decoder Event
decoder =
    Decode.field "tag" Decode.string
        |> Decode.andThen byTag


byTag : String -> Decoder Event
byTag tag =
    case tag of
        "storage/loaded" ->
            Decode.map8 (\pieces sections attempts exercises exerciseAttempts sightReading settings password -> StorageLoaded { pieces = pieces, sections = sections, attempts = attempts, exercises = exercises, exerciseAttempts = exerciseAttempts, sightReading = sightReading, settings = settings, assistantPassword = password })
                (Decode.field "pieces" (Decode.list Piece.decoder))
                (Decode.field "sections" (Decode.list Section.decoder))
                (Decode.field "attempts" (Decode.list Attempt.decoder))
                (Decode.field "exercises" (Decode.list Exercise.decoder))
                (Decode.field "exerciseAttempts" (Decode.list ExerciseAttempt.decoder))
                (Decode.field "sightReading" (Decode.nullable SightReading.decoder))
                (Decode.field "settings" (Decode.nullable Settings.decoder))
                (Decode.field "assistantPassword" (Decode.nullable Decode.string))

        "storage/error" ->
            Decode.map StorageFailed (Decode.field "message" Decode.string)

        "midi/state" ->
            Decode.map MidiChanged Midi.decoder

        "midi/noteOn" ->
            Decode.map2 MidiNoteOn
                (Decode.field "midi" Decode.int)
                (Decode.field "at" (Decode.map Time.millisToPosix Decode.int))

        "midi/noteOff" ->
            Decode.map2 MidiNoteOff
                (Decode.field "midi" Decode.int)
                (Decode.field "at" (Decode.map Time.millisToPosix Decode.int))

        "playback/started" ->
            Decode.map PlaybackStarted (Decode.field "originMs" Decode.float)

        "playback/position" ->
            Decode.map PlaybackPosition (Decode.field "index" Decode.int)

        "playback/ended" ->
            Decode.succeed PlaybackEnded

        "files/scores" ->
            Decode.map ScoresPicked (Decode.field "files" (Decode.list pickedScoreDecoder))

        "files/rejected" ->
            Decode.map2 (\name reason -> FileRejected { name = name, reason = reason })
                (Decode.field "name" Decode.string)
                (Decode.field "reason" Decode.string)

        "files/bundle" ->
            Decode.map BundlePicked (Decode.field "text" Decode.string)

        "files/declarations" ->
            Decode.map2 DeclarationsRead
                (Decode.field "pieceId" Decode.string)
                (Decode.field "declarations" Declared.decoder)

        "assistant/connection" ->
            Decode.map ConnectionChecked Status.connectionDecoder

        "assistant/reply" ->
            Decode.map2 AssistantReplied
                (Decode.field "requestId" Decode.string)
                (Decode.field "content" Decode.string)

        "assistant/failed" ->
            Decode.map AssistantFailed (Decode.field "requestId" Decode.string)

        _ ->
            Decode.fail ("Unknown event: " ++ tag)


pickedScoreDecoder : Decoder PickedScore
pickedScoreDecoder =
    Decode.map3 PickedScore
        (Decode.field "name" Decode.string)
        (Decode.field "musicXml" Decode.string)
        (Decode.field "declarations" Declared.decoder)
