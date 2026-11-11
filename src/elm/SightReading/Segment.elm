module SightReading.Segment exposing (Cutting, Segment, candidates, candidatesAt, decoder, encode, encodeRange, longestLeapOf, prepare, rangeDecoder, rangeOf, starts, stepsOf)

{-| Cuts a piece into candidate excerpts for sight-reading: runs of whole measures that begin where a phrase can begin and end where a phrase can end.
-}

import Array exposing (Array)
import Dict exposing (Dict)
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import List.Extra
import Score.Hand as Hand exposing (Hand(..))
import Score.Key as Key exposing (Key)
import Score.KeyFinding as KeyFinding
import Score.Measure as Measure exposing (Barline(..), Measure)
import Score.Step exposing (Note, Step)
import SightReading.PhraseEdges as PhraseEdges


{-| A run of written measures, identified by their position in the score from 0, inclusive.
`hasPickup` says that the run begins with the piece's pickup measure, which does not count towards its length.
`rightRange` and `leftRange` are the lowest and highest MIDI numbers each hand plays,
`longestLeap` the largest move in semitones between consecutive notes in one hand,
and `notesPerMeasure` the number of notes struck per full measure.
`closure` runs from 0 to 1 and is higher the more self-contained the run sounds.
`crossesSection` tells that the run carries on past a double bar or repeat sign into another section,
which makes it no excerpt for an exercise, though it still helps to grade the piece.
`tiedIn` lists the hands whose first note is held over from the measure before, and `leadsOn` the hands whose part leads on into the music after the run,
so that an excerpt of the run would start or stop where a phrase does not.
-}
type alias Segment =
    { firstMeasure : Int
    , lastMeasure : Int
    , hasPickup : Bool
    , rightRange : Maybe ( Int, Int )
    , leftRange : Maybe ( Int, Int )
    , longestLeap : Int
    , notesPerMeasure : Float
    , closure : Float
    , crossesSection : Bool
    , tiedIn : List Hand
    , leadsOn : List Hand
    }


encode : Segment -> Encode.Value
encode segment =
    Encode.object
        [ ( "firstMeasure", Encode.int segment.firstMeasure )
        , ( "lastMeasure", Encode.int segment.lastMeasure )
        , ( "hasPickup", Encode.bool segment.hasPickup )
        , ( "rightRange", encodeRange segment.rightRange )
        , ( "leftRange", encodeRange segment.leftRange )
        , ( "longestLeap", Encode.int segment.longestLeap )
        , ( "notesPerMeasure", Encode.float segment.notesPerMeasure )
        , ( "closure", Encode.float segment.closure )
        , ( "crossesSection", Encode.bool segment.crossesSection )
        , ( "tiedIn", Encode.list encodeHand segment.tiedIn )
        , ( "leadsOn", Encode.list encodeHand segment.leadsOn )
        ]


encodeHand : Hand -> Encode.Value
encodeHand hand =
    case hand of
        RightHand ->
            Encode.string "right"

        LeftHand ->
            Encode.string "left"


encodeRange : Maybe ( Int, Int ) -> Encode.Value
encodeRange range =
    case range of
        Just ( low, high ) ->
            Encode.list Encode.int [ low, high ]

        Nothing ->
            Encode.null


decoder : Decoder Segment
decoder =
    Decode.map4 (\partial crosses tiedIn leadsOn -> partial crosses tiedIn leadsOn)
        (Decode.map8 Segment
            (Decode.field "firstMeasure" Decode.int)
            (Decode.field "lastMeasure" Decode.int)
            (Decode.field "hasPickup" Decode.bool)
            (Decode.field "rightRange" rangeDecoder)
            (Decode.field "leftRange" rangeDecoder)
            (Decode.field "longestLeap" Decode.int)
            (Decode.field "notesPerMeasure" Decode.float)
            (Decode.field "closure" Decode.float)
        )
        (Decode.maybe (Decode.field "crossesSection" Decode.bool) |> Decode.map (Maybe.withDefault False))
        (handsDecoder "tiedIn")
        (handsDecoder "leadsOn")


handsDecoder : String -> Decoder (List Hand)
handsDecoder field =
    Decode.maybe (Decode.field field (Decode.list Hand.decoder)) |> Decode.map (Maybe.withDefault [])


rangeDecoder : Decoder (Maybe ( Int, Int ))
rangeDecoder =
    Decode.nullable (Decode.map2 Tuple.pair (Decode.index 0 Decode.int) (Decode.index 1 Decode.int))


{-| The steps of the segment's measures, taking each written measure once even when a repeat plays it again.
Notes tied in at the first step count as struck there, since an excerpt of the segment starts with them.
-}
stepsOf : Cutting -> Segment -> List Step
stepsOf (Cutting cutting) segment =
    Array.slice (max 0 (segment.firstMeasure - cutting.byIndex.first)) (max 0 (segment.lastMeasure + 1 - cutting.byIndex.first)) cutting.byIndex.steps
        |> Array.toList
        |> List.concat
        |> untieFirst


untieFirst : List Step -> List Step
untieFirst steps =
    case steps of
        first :: rest ->
            { first | notes = List.map (\note -> { note | tiedFromPrevious = False }) first.notes } :: rest

        [] ->
            []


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


tonicBonus : Float
tonicBonus =
    0.4


{-| The candidate excerpts of a piece, each with one of the given lengths in measures, ordered by where they begin and then by length.
-}
candidates : List Int -> List Measure -> List Step -> List Segment
candidates lengths measures steps =
    let
        cutting =
            prepare lengths measures steps
    in
    List.concatMap (candidatesAt cutting) (starts cutting)


{-| A piece made ready to be cut into candidate excerpts of the given lengths, so that the candidates can be listed a few at a time.
-}
type Cutting
    = Cutting
        { piece : Piece
        , lengths : List Int
        , byIndex : ByIndex
        }


{-| The steps of each written measure by its index, from the lowest index that has steps to the highest.
-}
type alias ByIndex =
    { first : Int
    , steps : Array (List Step)
    }


prepare : List Int -> List Measure -> List Step -> Cutting
prepare lengths measures steps =
    let
        byMeasure =
            firstPerformances steps
    in
    Cutting
        { piece = pieceOf measures byMeasure
        , lengths = List.sort (List.Extra.unique lengths)
        , byIndex = byIndexOf byMeasure
        }


byIndexOf : Dict Int (List Step) -> ByIndex
byIndexOf byMeasure =
    let
        indexes =
            Dict.keys byMeasure

        first =
            List.minimum indexes |> Maybe.withDefault 0
    in
    { first = first
    , steps =
        List.range first (List.maximum indexes |> Maybe.withDefault -1)
            |> List.map (\index -> Dict.get index byMeasure |> Maybe.withDefault [])
            |> Array.fromList
    }


{-| The positions of the measures at which candidates may begin, in order.
-}
starts : Cutting -> List Int
starts (Cutting { piece }) =
    List.range piece.firstFull (Array.length piece.measures - 1)
        |> List.filter (isStart piece)


{-| The candidates that begin at the measure in the given position, by length.
-}
candidatesAt : Cutting -> Int -> List Segment
candidatesAt (Cutting cutting) start =
    List.filterMap (segmentAt cutting.piece start) cutting.lengths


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


segmentAt : Piece -> Int -> Int -> Maybe Segment
segmentAt piece start length =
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
                    let
                        steps =
                            List.concatMap .steps covered

                        key =
                            KeyFinding.ofSteps steps
                    in
                    describe covered hasPickup (closureOf key strength steps) (crossesSection piece start last) |> withEdges piece last key steps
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


{-| Marks the hands whose part opens on a note held over from before, and those whose part leads on into the measure after the last.
-}
withEdges : Piece -> Int -> Maybe Key -> List Step -> Segment -> Segment
withEdges piece last key steps segment =
    let
        following =
            Array.get (last + 1) piece.measures |> Maybe.map .steps |> Maybe.withDefault []
    in
    { segment
        | tiedIn = List.filter (\hand -> PhraseEdges.opensTiedIn hand steps) [ RightHand, LeftHand ]
        , leadsOn = List.filter (\hand -> PhraseEdges.leadsOn key hand steps following) [ RightHand, LeftHand ]
    }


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


closureOf : Maybe Key -> Float -> List Step -> Float
closureOf key strength steps =
    if endsOnTonic key steps then
        min 1 (strength + tonicBonus)

    else
        strength


{-| Whether the lowest note of the last chord in the lower hand is the tonic of the key worked out for the steps.
The lower hand is the left hand, or the right hand when the left hand does not play.
-}
endsOnTonic : Maybe Key -> List Step -> Bool
endsOnTonic key steps =
    let
        lowerHand =
            if List.any (.hand >> (==) LeftHand) (List.concatMap .notes steps) then
                LeftHand

            else
                RightHand

        lastBass =
            List.filterMap (notesOf lowerHand >> List.map .midi >> List.minimum) steps
                |> List.Extra.last
    in
    Maybe.map2 (\found midi -> modBy 12 midi == Key.pitchClassOf found.tonic) key lastBass
        |> Maybe.withDefault False


describe : List Written -> Bool -> Float -> Bool -> Segment
describe covered hasPickup closure crosses =
    let
        steps =
            List.concatMap .steps covered

        indexes =
            List.map (.measure >> .index) covered
    in
    { firstMeasure = List.minimum indexes |> Maybe.withDefault 0
    , lastMeasure = List.maximum indexes |> Maybe.withDefault 0
    , hasPickup = hasPickup
    , rightRange = rangeOf RightHand steps
    , leftRange = rangeOf LeftHand steps
    , longestLeap = max (longestLeapOf RightHand steps) (longestLeapOf LeftHand steps)
    , notesPerMeasure = toFloat (List.length (List.concatMap struckNotes steps)) / fullMeasures covered
    , closure = closure
    , crossesSection = crosses
    , tiedIn = []
    , leadsOn = []
    }


{-| The lowest and highest MIDI numbers a hand plays in some steps, or nothing when it plays none.
-}
rangeOf : Hand -> List Step -> Maybe ( Int, Int )
rangeOf hand steps =
    let
        midis =
            List.concatMap (notesOf hand >> List.map .midi) steps
    in
    Maybe.map2 Tuple.pair (List.minimum midis) (List.maximum midis)


{-| The largest move between consecutive chords in a hand, measured on whichever of the top or bottom notes moves further.
-}
longestLeapOf : Hand -> List Step -> Int
longestLeapOf hand steps =
    let
        outerNotes =
            List.filterMap (struckNotes >> List.filter (.hand >> (==) hand) >> List.map .midi >> outer) steps
    in
    List.map2 (\( lowA, highA ) ( lowB, highB ) -> max (abs (lowB - lowA)) (abs (highB - highA))) outerNotes (List.drop 1 outerNotes)
        |> List.maximum
        |> Maybe.withDefault 0


outer : List Int -> Maybe ( Int, Int )
outer midis =
    Maybe.map2 Tuple.pair (List.minimum midis) (List.maximum midis)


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
            List.concatMap (\step -> List.map (\note -> ( step.timestamp - step.measureStart + note.durationWholeNotes, note.durationWholeNotes )) (notesOf hand step)) written.steps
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


notesOf : Hand -> Step -> List Note
notesOf hand step =
    List.filter (.hand >> (==) hand) step.notes


struckNotes : Step -> List Note
struckNotes step =
    List.filter (not << .tiedFromPrevious) step.notes
