module Bridge.Incoming exposing (Event(..), PickedScore, ShippedGrades, decoder)

{-| Events received from the bridges.
-}

import Assistant.Status as Status exposing (Connection)
import Dict exposing (Dict)
import Json.Decode as Decode exposing (Decoder)
import Library.BuiltIn as BuiltIn
import Library.Collection as Collection exposing (Collection)
import Library.Declared as Declared exposing (Declared)
import Library.Piece as Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import Midi
import Progress.Attempt as Attempt exposing (Attempt)
import Scales exposing (Scales)
import Scales.Attempt as ScaleAttempt
import Score.Measure as Measure exposing (Measure)
import Score.Step as Step exposing (Step)
import Settings exposing (Settings)
import SightReading exposing (SightReading)
import SightReading.Exercise as Exercise exposing (Exercise)
import SightReading.ExerciseAttempt as ExerciseAttempt exposing (ExerciseAttempt)
import SightReading.ExerciseIndex as ExerciseIndex
import SightReading.PieceGrade as PieceGrade exposing (PieceGrade)
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)
import Time


type Event
    = StorageLoaded { pieces : List Piece, builtInChoices : List BuiltIn.Choice, sections : List Section, attempts : List Attempt, exercises : List Exercise, exerciseAttempts : List ExerciseAttempt, scaleAttempts : List ScaleAttempt.Attempt, analyses : List PieceIndex, sightReading : Maybe SightReading, scales : Maybe Scales, settings : Maybe Settings, assistantPassword : Maybe String }
    | StorageFailed String
    | BuiltInsListed (List BuiltIn.Entry) (List Collection) (Maybe ShippedGrades)
    | BuiltInIndexRead ExerciseIndex.Shipped
    | BuiltInIndexFailed
    | BuiltInsListFailed String
    | BuiltInLoaded String String
    | BuiltInLoadFailed String String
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
    | ScoreExtracted { pieceId : String, steps : List Step, measures : List Measure }
    | ScoreExtractFailed String
    | ConnectionChecked Connection
    | AssistantReplied String String
    | AssistantFailed String
    | ExcerptBuilt String String
    | ExcerptFailed String


type alias PickedScore =
    { name : String
    , musicXml : String
    , declared : Declared
    }


{-| The grades of the built-in pieces as shipped, by piece id, with the version of the analyser that worked them out.
A piece listed with no grade has no candidate excerpts.
-}
type alias ShippedGrades =
    { analyserVersion : Int
    , grades : Dict String (Maybe PieceGrade)
    }


shippedGradesDecoder : Decoder ShippedGrades
shippedGradesDecoder =
    Decode.map2 ShippedGrades
        (Decode.field "analyserVersion" Decode.int)
        (Decode.field "grades" (Decode.dict PieceGrade.decoder))


decoder : Decoder Event
decoder =
    Decode.field "tag" Decode.string
        |> Decode.andThen byTag


byTag : String -> Decoder Event
byTag tag =
    case tag of
        "storage/loaded" ->
            Decode.map8 (\( pieces, builtInChoices ) sections attempts ( exercises, exerciseAttempts, analyses ) ( scaleAttempts, scales ) sightReading settings password -> StorageLoaded { pieces = pieces, builtInChoices = builtInChoices, sections = sections, attempts = attempts, exercises = exercises, exerciseAttempts = exerciseAttempts, scaleAttempts = scaleAttempts, analyses = analyses, sightReading = sightReading, scales = scales, settings = settings, assistantPassword = password })
                (Decode.map2 Tuple.pair
                    (Decode.field "pieces" (Decode.list Piece.decoder))
                    (Decode.field "builtInChoices" (Decode.list BuiltIn.choiceDecoder))
                )
                (Decode.field "sections" (Decode.list Section.decoder))
                (Decode.field "attempts" (Decode.list Attempt.decoder))
                (Decode.map3 (\exercises exerciseAttempts analyses -> ( exercises, exerciseAttempts, analyses ))
                    (Decode.field "exercises" (Decode.list Exercise.decoder))
                    (Decode.field "exerciseAttempts" (Decode.list ExerciseAttempt.decoder))
                    (Decode.field "analyses" (Decode.list PieceIndex.decoder))
                )
                (Decode.map2 Tuple.pair
                    (Decode.field "scaleAttempts" (Decode.list ScaleAttempt.decoder))
                    (Decode.field "scales" (Decode.nullable Scales.decoder))
                )
                (Decode.field "sightReading" (Decode.nullable SightReading.decoder))
                (Decode.field "settings" (Decode.nullable Settings.decoder))
                (Decode.field "assistantPassword" (Decode.nullable Decode.string))

        "storage/error" ->
            Decode.map StorageFailed (Decode.field "message" Decode.string)

        "builtIn/listed" ->
            -- Shipped grades that cannot be read are left out, so that the built-in pieces are analysed on the device instead.
            Decode.map3 BuiltInsListed
                (Decode.field "entries" BuiltIn.manifestDecoder)
                (Decode.field "collections" (Decode.list Collection.decoder))
                (Decode.oneOf [ Decode.field "grades" (Decode.map Just shippedGradesDecoder), Decode.succeed Nothing ])

        "builtIn/indexRead" ->
            Decode.map BuiltInIndexRead (Decode.field "index" ExerciseIndex.shippedDecoder)

        "builtIn/indexFailed" ->
            Decode.succeed BuiltInIndexFailed

        "builtIn/listFailed" ->
            Decode.map BuiltInsListFailed (Decode.field "reason" Decode.string)

        "builtIn/loaded" ->
            Decode.map2 BuiltInLoaded
                (Decode.field "pieceId" Decode.string)
                (Decode.field "musicXml" Decode.string)

        "builtIn/loadFailed" ->
            Decode.map2 BuiltInLoadFailed
                (Decode.field "pieceId" Decode.string)
                (Decode.field "reason" Decode.string)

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

        "score/extracted" ->
            Decode.map3 (\id steps measures -> ScoreExtracted { pieceId = id, steps = steps, measures = measures })
                (Decode.field "pieceId" Decode.string)
                (Decode.field "steps" Step.listDecoder)
                (Decode.field "measures" Measure.listDecoder)

        "score/extractFailed" ->
            Decode.map ScoreExtractFailed (Decode.field "pieceId" Decode.string)

        "assistant/connection" ->
            Decode.map ConnectionChecked Status.connectionDecoder

        "assistant/reply" ->
            Decode.map2 AssistantReplied
                (Decode.field "requestId" Decode.string)
                (Decode.field "content" Decode.string)

        "assistant/failed" ->
            Decode.map AssistantFailed (Decode.field "requestId" Decode.string)

        "excerpt/built" ->
            Decode.map2 ExcerptBuilt
                (Decode.field "requestId" Decode.string)
                (Decode.field "musicXml" Decode.string)

        "excerpt/failed" ->
            Decode.map ExcerptFailed (Decode.field "requestId" Decode.string)

        _ ->
            Decode.fail ("Unknown event: " ++ tag)


pickedScoreDecoder : Decoder PickedScore
pickedScoreDecoder =
    Decode.map3 PickedScore
        (Decode.field "name" Decode.string)
        (Decode.field "musicXml" Decode.string)
        (Decode.field "declarations" Declared.decoder)
