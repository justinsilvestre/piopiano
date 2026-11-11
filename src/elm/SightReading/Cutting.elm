module SightReading.Cutting exposing (Cutting, Frame, framesAt, measureSteps, prepare, starts)

{-| Cuts a piece into candidate excerpts for sight-reading: runs of whole measures that begin where a phrase can begin and end where a phrase can end.
-}

import Array exposing (Array)
import Dict exposing (Dict)
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Measure as Measure exposing (Barline(..), Measure)
import Score.Step exposing (Step)


{-| Where a candidate lies in the score and how it is cut. `first` and `last` are the positions of its first and last measures, from 0, inclusive.
`hasPickup` says that it begins with the piece's pickup measure, which does not count towards its length.
`strength`, from 0 to 1, is how strongly its last measure closes a phrase, before its notes are looked at,
`crossesSection` tells that it carries on past a double bar or repeat sign into another section,
and `fullMeasures` is its length in measures of its time signature.
-}
type alias Frame =
    { first : Int
    , last : Int
    , hasPickup : Bool
    , strength : Float
    , crossesSection : Bool
    , fullMeasures : Float
    }


{-| A piece made ready to be cut into candidate excerpts of the given lengths, so that the candidates can be listed a few at a time.
-}
type Cutting
    = Cutting
        { piece : Piece
        , lengths : List Int
        }


{-| A written measure with the steps of its first performance.
-}
type alias Written =
    { measure : Measure
    , steps : List Step
    }


type alias Piece =
    { measures : Array Written
    , firstFull : Int
    }


{-| A note at least this long, in whole notes, closes a phrase.
-}
longNote : Float
longNote =
    0.5


gridSize : Int
gridSize =
    4


prepare : List Int -> List Measure -> List Step -> Cutting
prepare lengths measures steps =
    Cutting
        { piece = pieceOf measures (firstPerformances steps)
        , lengths = List.sort (List.Extra.unique lengths)
        }


{-| The steps of the first performance of each measure, by its position in the score.
-}
measureSteps : Cutting -> Array (List Step)
measureSteps (Cutting { piece }) =
    Array.map .steps piece.measures


{-| The positions of the measures at which candidates may begin, in order.
-}
starts : Cutting -> List Int
starts (Cutting { piece }) =
    List.range piece.firstFull (Array.length piece.measures - 1)
        |> List.filter (isStart piece)


{-| The candidates that begin at the measure in the given position, by length.
-}
framesAt : Cutting -> Int -> List Frame
framesAt (Cutting cutting) start =
    List.filterMap (frameAt cutting.piece start) cutting.lengths


pieceOf : List Measure -> Dict Int (List Step) -> Piece
pieceOf measures byMeasure =
    { measures = Array.fromList (List.map (\measure -> { measure = measure, steps = Dict.get measure.index byMeasure |> Maybe.withDefault [] }) measures)
    , firstFull = List.Extra.findIndex (not << Measure.isPickup) measures |> Maybe.withDefault 0
    }


{-| The steps of each written measure, taken from the first time it is played, since repeats play some measures more than once.
-}
firstPerformances : List Step -> Dict Int (List Step)
firstPerformances steps =
    List.Extra.groupWhile (\a b -> a.measureIndex == b.measureIndex) steps
        |> List.foldl (\( first, rest ) -> Dict.update first.measureIndex (Maybe.withDefault (first :: rest) >> Just)) Dict.empty


isStart : Piece -> Int -> Bool
isStart piece position =
    case ( Array.get (position - 1) piece.measures, Array.get position piece.measures ) of
        ( Just previous, Just current ) ->
            position == piece.firstFull || isSectionBoundary previous current || endsLong previous || changesSignature previous current || isOnGrid piece position

        _ ->
            True


frameAt : Piece -> Int -> Int -> Maybe Frame
frameAt piece start length =
    let
        last =
            start + length - 1

        hasPickup =
            start == piece.firstFull && start > 0

        first =
            if hasPickup then
                0

            else
                start

        covered =
            Array.slice first (last + 1) piece.measures |> Array.toList
    in
    if length < 1 || last >= Array.length piece.measures || not (isPlayable covered) then
        Nothing

    else
        endStrength piece last
            |> Maybe.map
                (\strength ->
                    { first = first
                    , last = last
                    , hasPickup = hasPickup
                    , strength = strength
                    , crossesSection = crossesSection piece start last
                    , fullMeasures = fullMeasures covered
                    }
                )


{-| Whether every measure has notes and the time and key signatures stay the same throughout.
A change of key would make a transposed excerpt's later key signatures wrong.
-}
isPlayable : List Written -> Bool
isPlayable covered =
    List.all hasNotes covered
        && isAllSame Measure.isSameTimeSignature (List.map (.measure >> .timeSignature) covered)
        && isAllSame (==) (List.map (.measure >> .keySignature >> .fifths) covered)


{-| Whether a list has at least one item and every item is the same as the first, by the given test.
-}
isAllSame : (a -> a -> Bool) -> List a -> Bool
isAllSame isSame items =
    case items of
        first :: rest ->
            List.all (isSame first) rest

        [] ->
            False


{-| Whether a double bar or repeat sign falls between two of the measures from the given start to the last, so that the run would carry on into another section.
A pickup measure before the start is left out, since a repeat sign often follows it.
-}
crossesSection : Piece -> Int -> Int -> Bool
crossesSection piece start last =
    List.range start (last - 1)
        |> List.any
            (\position ->
                Maybe.map2 isSectionBoundary (Array.get position piece.measures) (Array.get (position + 1) piece.measures)
                    |> Maybe.withDefault False
            )


{-| How strongly the measure at a position closes a phrase, from the strongest reason that applies, or nothing when none does.
-}
endStrength : Piece -> Int -> Maybe Float
endStrength piece position =
    case ( Array.get position piece.measures, Array.get (position + 1) piece.measures ) of
        ( Just _, Nothing ) ->
            Just 0.6

        ( Just current, Just next ) ->
            [ ( current.measure.barline == Final, 0.6 )
            , ( isSectionBoundary current next, 0.5 )
            , ( endsLong current, 0.4 )
            , ( changesSignature current next, 0.3 )
            , ( isOnGrid piece (position + 1), 0.1 )
            ]
                |> List.filter Tuple.first
                |> List.map Tuple.second
                |> List.maximum

        _ ->
            Nothing


fullMeasures : List Written -> Float
fullMeasures covered =
    List.map (\written -> written.measure.length / Measure.nominalLength written.measure) covered
        |> List.sum
        |> max 1.0e-6


isSectionBoundary : Written -> Written -> Bool
isSectionBoundary previous next =
    previous.measure.barline /= Single || previous.measure.endsRepeat || next.measure.startsRepeat


changesSignature : Written -> Written -> Bool
changesSignature previous next =
    previous.measure.keySignature /= next.measure.keySignature || previous.measure.timeSignature /= next.measure.timeSignature


isOnGrid : Piece -> Int -> Bool
isOnGrid piece position =
    modBy gridSize (position - piece.firstFull) == 0


hasNotes : Written -> Bool
hasNotes written =
    List.any (.notes >> List.isEmpty >> not) written.steps


{-| Whether both hands end the measure with a rest or with a note of at least a half note's length.
-}
endsLong : Written -> Bool
endsLong written =
    handEndsLong RightHand written && handEndsLong LeftHand written


handEndsLong : Hand -> Written -> Bool
handEndsLong hand written =
    let
        endings =
            List.concatMap (\step -> List.map (\note -> ( step.timestamp - step.measureStart + note.durationWholeNotes, note.durationWholeNotes )) (List.filter (.hand >> (==) hand) step.notes)) written.steps
    in
    case List.maximum (List.map Tuple.first endings) of
        Nothing ->
            True

        Just latest ->
            let
                measureEnd =
                    written.measure.length - 1.0e-6
            in
            latest < measureEnd || List.any (\( ending, duration ) -> ending >= measureEnd && duration >= longNote - 1.0e-6) endings
