module Bridge.Incoming exposing (Event(..), PickedScore, decoder)

{-| Events received from the bridges.
-}

import Json.Decode as Decode exposing (Decoder)
import Library.Piece as Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import Midi
import Progress.Attempt as Attempt exposing (Attempt)
import Settings exposing (Settings)
import Time


type Event
    = StorageLoaded { pieces : List Piece, sections : List Section, attempts : List Attempt, settings : Maybe Settings }
    | StorageFailed String
    | MidiChanged Midi.State
    | MidiNoteOn Int Time.Posix
    | MidiNoteOff Int Time.Posix
    | PlaybackPosition Int
    | PlaybackEnded
    | ScoresPicked (List PickedScore)
    | FileRejected { name : String, reason : String }
    | BundlePicked String


type alias PickedScore =
    { name : String
    , musicXml : String
    , title : String
    , composer : String
    }


decoder : Decoder Event
decoder =
    Decode.field "tag" Decode.string
        |> Decode.andThen byTag


byTag : String -> Decoder Event
byTag tag =
    case tag of
        "storage/loaded" ->
            Decode.map4 (\pieces sections attempts settings -> StorageLoaded { pieces = pieces, sections = sections, attempts = attempts, settings = settings })
                (Decode.field "pieces" (Decode.list Piece.decoder))
                (Decode.field "sections" (Decode.list Section.decoder))
                (Decode.field "attempts" (Decode.list Attempt.decoder))
                (Decode.field "settings" (Decode.nullable Settings.decoder))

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

        _ ->
            Decode.fail ("Unknown event: " ++ tag)


pickedScoreDecoder : Decoder PickedScore
pickedScoreDecoder =
    Decode.map4 PickedScore
        (Decode.field "name" Decode.string)
        (Decode.field "musicXml" Decode.string)
        (Decode.field "title" Decode.string)
        (Decode.field "composer" Decode.string)
