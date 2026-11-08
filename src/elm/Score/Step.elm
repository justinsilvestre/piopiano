module Score.Step exposing (Note, Step, inMeasures, listDecoder, notesFor, requiredMidis)

{-| The step model of a score: the sequence of moments at which notes begin, in performance order.
Step `n` corresponds to the renderer's cursor after `n` advances, so the two never disagree.
-}

import Json.Decode as Decode exposing (Decoder)
import Score.Hand as Hand exposing (Hand, Hands)
import Score.KeySignature as KeySignature exposing (KeySignature)


{-| A moment in the score. `measureIndex` is the position of its measure in the score as written, from 0,
and `measureNumber` the number printed for that measure.
Positions and lengths are in whole notes: `timestamp` is where the step
begins, `measureStart` where its measure begins, and `beatLength` the length of one beat in that
measure's time signature. `keySignature` is the key signature in effect at the step.
-}
type alias Step =
    { index : Int
    , measureIndex : Int
    , measureNumber : Int
    , timestamp : Float
    , measureStart : Float
    , beatLength : Float
    , bpm : Float
    , keySignature : KeySignature
    , notes : List Note
    }


type alias Note =
    { midi : Int
    , hand : Hand
    , durationWholeNotes : Float
    , tiedFromPrevious : Bool
    }


{-| The notes of a step that the chosen hands play.
-}
notesFor : Hands -> Step -> List Note
notesFor hands step =
    List.filter (\note -> Hand.includes hands note.hand) step.notes


{-| The keys the user must press at a step: notes of the chosen hands that are struck here
rather than held over from an earlier step.
-}
requiredMidis : Hands -> Step -> List Int
requiredMidis hands step =
    notesFor hands step
        |> List.filter (not << .tiedFromPrevious)
        |> List.map .midi


{-| The steps that fall within an inclusive range of measure numbers.
-}
inMeasures : Int -> Int -> List Step -> List Step
inMeasures first last =
    List.filter (\step -> step.measureNumber >= first && step.measureNumber <= last)


listDecoder : Decoder (List Step)
listDecoder =
    Decode.list decoder


decoder : Decoder Step
decoder =
    Decode.map8 Step
        (Decode.field "index" Decode.int)
        (Decode.field "measureIndex" Decode.int)
        (Decode.field "measureNumber" Decode.int)
        (Decode.field "timestamp" Decode.float)
        (Decode.field "measureStart" Decode.float)
        (Decode.field "beatLength" Decode.float)
        (Decode.field "bpm" Decode.float)
        (Decode.field "keySignature" KeySignature.decoder)
        |> Decode.map2 (|>) (Decode.field "notes" (Decode.list noteDecoder))


noteDecoder : Decoder Note
noteDecoder =
    Decode.map4 Note
        (Decode.field "midi" Decode.int)
        (Decode.field "hand" Hand.decoder)
        (Decode.field "duration" Decode.float)
        (Decode.field "tiedFromPrevious" Decode.bool)
