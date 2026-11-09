module Page.SectionSuggestions exposing (Suggested, match, workOut)

{-| Section suggestions as the sections panel shows them: with printed measure numbers, a name, and reasons in words.
-}

import Array exposing (Array)
import Library.Section exposing (Section)
import List.Extra
import Score.Key as Key exposing (Key)
import Score.KeyFinding as KeyFinding
import Score.Measure exposing (Measure)
import Score.Step exposing (Step)
import Score.Suggestions as Suggestions exposing (Reason(..), Suggestion)


{-| A suggested section. `position` is where it begins in the score, counting measures from 0;
`startMeasure` and `endMeasure` are the printed numbers of its first and last measures.
`label` names its material with a letter, such as "A′", and `name` adds its key.
-}
type alias Suggested =
    { position : Int
    , startMeasure : Int
    , endMeasure : Int
    , label : String
    , name : String
    , reasons : List String
    }


{-| Works out the suggested sections of a piece, or none when the score shows nothing to divide it by.
-}
workOut : List Measure -> List Step -> List Suggested
workOut measures steps =
    let
        numbers =
            Array.fromList (List.map .number measures)
    in
    Suggestions.suggest measures steps
        |> List.map (describe numbers steps)


describe : Array Int -> List Step -> Suggestion -> Suggested
describe numbers steps suggestion =
    let
        number position =
            Array.get position numbers |> Maybe.withDefault (position + 1)

        key =
            KeyFinding.ofSteps (List.filter (\step -> step.measureIndex >= suggestion.first && step.measureIndex <= suggestion.last) steps)
    in
    { position = suggestion.first
    , startMeasure = number suggestion.first
    , endMeasure = number suggestion.last
    , label = Suggestions.formLabel suggestion
    , name = Suggestions.formLabel suggestion ++ (key |> Maybe.map (\found -> " in " ++ Key.name found) |> Maybe.withDefault "")
    , reasons = List.map (reasonText number key) suggestion.reasons
    }


reasonText : (Int -> Int) -> Maybe Key -> Reason -> String
reasonText number key reason =
    case reason of
        AfterDoubleBar ->
            "Begins after the double bar"

        AfterRepeatSign ->
            "Begins after a repeat sign"

        AfterEndings ->
            "Begins after the repeat's endings"

        AtRepeatSign ->
            "Begins at a repeat sign"

        KeySignatureChanges ->
            "The key signature changes here"

        TimeSignatureChanges ->
            "The time signature changes here"

        Returns { first, last, shift } ->
            measuresText number first last
                ++ " return here"
                ++ (case ( shift, key ) of
                        ( 0, _ ) ->
                            ""

                        ( _, Just found ) ->
                            ", in " ++ Key.name found

                        ( _, Nothing ) ->
                            ", in another key"
                   )

        AfterCadence closing ->
            "Begins after a cadence in " ++ Key.name closing

        FollowsReturn { first, last } ->
            "Follows the return of " ++ String.toLower (measuresText number first last)


measuresText : (Int -> Int) -> Int -> Int -> String
measuresText number first last =
    "Measures " ++ String.fromInt (number first) ++ "–" ++ String.fromInt (number last)


{-| How a suggestion lines up with the user's own sections: the name of a section it matches exactly, starts with, or ends with.
-}
match : List Section -> Suggested -> Maybe String
match sections suggested =
    let
        find test =
            List.Extra.find test sections |> Maybe.map (\section -> "“" ++ section.name ++ "”")
    in
    case find (\section -> section.startMeasure == suggested.startMeasure && section.endMeasure == suggested.endMeasure) of
        Just name ->
            Just ("Same as your section " ++ name)

        Nothing ->
            case ( find (\section -> section.startMeasure == suggested.startMeasure), find (\section -> section.endMeasure == suggested.endMeasure) ) of
                ( Just name, _ ) ->
                    Just ("Starts where your section " ++ name ++ " does")

                ( Nothing, Just name ) ->
                    Just ("Ends where your section " ++ name ++ " does")

                ( Nothing, Nothing ) ->
                    Nothing
