module Score.Suggestions exposing (Reason(..), Suggestion, formLabel, suggest)

{-| Proposes a division of a piece into sections, from what the score shows.

A section may begin after a double bar or an end-repeat sign, at a start-repeat sign,
at a change of key or time signature, after a strong cadence (see `Score.Cadences`),
where a passage returns from earlier in the piece (see `Score.Returns`), and right after such a return ends.
A place that falls inside a first, second, or later ending moves to the measure after the endings,
since the endings belong to the repeated passage they close.
Places that would leave a section of a single measure are dropped.
The places that remain divide the whole piece into consecutive sections.

Each section is named with a letter after its material. A section that begins inside a returning passage
takes the letter of the section where that music first appeared, with a prime mark when it returns transposed,
changed, or only in part. Every other section takes the next unused letter.

Measures are identified by their position in the score, from 0.

-}

import Dict exposing (Dict)
import List.Extra
import Score.Cadences as Cadences
import Score.Key exposing (Key)
import Score.Measure exposing (Barline(..), Measure)
import Score.Outline as Outline exposing (Outline)
import Score.Returns as Returns exposing (Return)
import Score.Step exposing (Step)
import Set exposing (Set)


type alias Suggestion =
    { first : Int
    , last : Int
    , letter : String
    , isVariant : Bool
    , reasons : List Reason
    }


{-| Why a section begins where it does. Measure ranges are inclusive positions.
-}
type Reason
    = AfterDoubleBar
    | AfterRepeatSign
    | AfterEndings
    | AtRepeatSign
    | KeySignatureChanges
    | TimeSignatureChanges
    | Returns { first : Int, last : Int, shift : Int }
    | FollowsReturn { first : Int, last : Int }
    | AfterCadence Key


{-| The suggested sections of a piece, in order, or none when the score shows nothing to divide it by.
-}
suggest : List Measure -> List Step -> List Suggestion
suggest measures steps =
    let
        outline =
            Outline.build measures steps

        returns =
            Returns.find outline

        starts =
            kept (Outline.lastIndex outline) (candidates measures returns outline)
    in
    if List.isEmpty starts then
        []

    else
        sections (Outline.lastIndex outline) starts
            |> named returns


candidates : List Measure -> List Return -> Outline -> Dict Int (List Reason)
candidates measures returns outline =
    List.concat
        [ List.concatMap marked measures
        , signatureChanges measures
        , List.concatMap returnReasons returns
        , List.map (\cadence -> ( cadence.measure + 1, AfterCadence cadence.key )) (Cadences.find outline)
        ]
        |> List.map (movedPastEndings (endingMeasures measures))
        |> List.sortBy (\( start, reason ) -> ( start, rank reason ))
        |> List.foldl (\( start, reason ) -> Dict.update start (Maybe.withDefault [] >> (\reasons -> reasons ++ [ reason ]) >> Just)) Dict.empty


{-| The positions of the measures that lie inside a first, second, or later ending.
-}
endingMeasures : List Measure -> Set Int
endingMeasures measures =
    measures
        |> List.filter (\measure -> measure.ending /= Nothing)
        |> List.map .index
        |> Set.fromList


{-| Moves a start that falls inside an ending past the endings. A start that was placed right after an end-repeat sign
then begins after the endings instead, and its reason says so.
-}
movedPastEndings : Set Int -> ( Int, Reason ) -> ( Int, Reason )
movedPastEndings inEndings ( start, reason ) =
    let
        moved =
            pastEndings inEndings start
    in
    if moved /= start && reason == AfterRepeatSign then
        ( moved, AfterEndings )

    else
        ( moved, reason )


{-| The first measure at or after a start that lies outside the endings that follow one another there.
-}
pastEndings : Set Int -> Int -> Int
pastEndings inEndings start =
    if Set.member start inEndings then
        pastEndings inEndings (start + 1)

    else
        start


{-| Orders the reasons for one place, the return of earlier music first, since it also names the section.
-}
rank : Reason -> Int
rank reason =
    case reason of
        Returns _ ->
            0

        FollowsReturn _ ->
            2

        _ ->
            1


marked : Measure -> List ( Int, Reason )
marked measure =
    List.concat
        [ if measure.barline /= Single && not measure.endsRepeat then
            [ ( measure.index + 1, AfterDoubleBar ) ]

          else
            []
        , if measure.endsRepeat then
            [ ( measure.index + 1, AfterRepeatSign ) ]

          else
            []
        , if measure.startsRepeat then
            [ ( measure.index, AtRepeatSign ) ]

          else
            []
        ]


signatureChanges : List Measure -> List ( Int, Reason )
signatureChanges measures =
    List.map2
        (\previous measure ->
            (if previous.keySignature.fifths /= measure.keySignature.fifths then
                [ ( measure.index, KeySignatureChanges ) ]

             else
                []
            )
                ++ (if previous.timeSignature /= measure.timeSignature then
                        [ ( measure.index, TimeSignatureChanges ) ]

                    else
                        []
                   )
        )
        measures
        (List.drop 1 measures)
        |> List.concat


returnReasons : Return -> List ( Int, Reason )
returnReasons return =
    let
        original =
            { first = return.original, last = return.original + return.length - 1 }
    in
    [ ( return.start, Returns { first = original.first, last = original.last, shift = return.shift } )
    , ( return.start + return.length, FollowsReturn original )
    ]


{-| The candidate starts, in order, that leave every section at least two measures long.
-}
kept : Int -> Dict Int (List Reason) -> List ( Int, List Reason )
kept lastIndex found =
    found
        |> Dict.foldl
            (\start reasons ( previous, starts ) ->
                if start - previous >= 2 && lastIndex - start >= 1 then
                    ( start, ( start, reasons ) :: starts )

                else
                    ( previous, starts )
            )
            ( 0, [] )
        |> Tuple.second
        |> List.reverse


sections : Int -> List ( Int, List Reason ) -> List Suggestion
sections lastIndex starts =
    let
        all =
            ( 0, [] ) :: starts

        ends =
            List.map (\( start, _ ) -> start - 1) starts ++ [ lastIndex ]
    in
    List.map2 (\( first, reasons ) last -> { first = first, last = last, letter = "", isVariant = False, reasons = reasons }) all ends


named : List Return -> List Suggestion -> List Suggestion
named returns suggestions =
    List.foldl (nameNext returns) [] suggestions |> List.reverse


{-| Names a section given the sections before it, latest first.
-}
nameNext : List Return -> Suggestion -> List Suggestion -> List Suggestion
nameNext returns suggestion earlier =
    case List.Extra.find (\return -> return.start <= suggestion.first && suggestion.first < return.start + return.length) returns of
        Just return ->
            let
                origin =
                    return.original + suggestion.first - return.start
            in
            case List.Extra.find (\section -> section.first <= origin && origin <= section.last) earlier of
                Just source ->
                    { suggestion | letter = source.letter, isVariant = isChangedReturn return origin source suggestion } :: earlier

                Nothing ->
                    withNewLetter suggestion earlier

        Nothing ->
            withNewLetter suggestion earlier


isChangedReturn : Return -> Int -> Suggestion -> Suggestion -> Bool
isChangedReturn return origin source suggestion =
    return.shift /= 0 || not return.exact || origin /= source.first || source.last - source.first /= suggestion.last - suggestion.first


withNewLetter : Suggestion -> List Suggestion -> List Suggestion
withNewLetter suggestion earlier =
    let
        used =
            List.map .letter earlier |> List.Extra.unique |> List.length
    in
    { suggestion | letter = letterAt used } :: earlier


letterAt : Int -> String
letterAt position =
    if position < 26 then
        String.fromChar (Char.fromCode (Char.toCode 'A' + position))

    else
        letterAt (position // 26 - 1) ++ letterAt (modBy 26 position)


{-| The section's name as a form letter, such as "A" or "A′" for a changed return of A.
-}
formLabel : Suggestion -> String
formLabel suggestion =
    if suggestion.isVariant then
        suggestion.letter ++ "′"

    else
        suggestion.letter
