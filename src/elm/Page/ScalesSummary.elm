module Page.ScalesSummary exposing (Progress, groupBy, groupByFirstKind, levelHeading, progress, progressOf, startLabel)

{-| The figures and groupings shown on the scales home and in its panel on the sight-reading home.
-}

import Scales exposing (Scales)
import Scales.Attempt exposing (Attempt)
import Scales.DailySet as DailySet
import Scales.Item as Item exposing (Item)
import Scales.Kind exposing (Kind)
import Scales.Level as Level
import Time


{-| How many exercises of today's scales set are done, out of how many.
-}
type alias Progress =
    { done : Int
    , total : Int
    }


{-| "Initial level" for the first level, and "Level n of 8" for the others.
-}
levelHeading : Int -> String
levelHeading level =
    if level == 0 then
        "Initial level"

    else
        Level.name level ++ " of " ++ String.fromInt Level.highest


progress : Time.Zone -> Time.Posix -> Scales -> List Attempt -> Progress
progress zone now scales attempts =
    progressOf (DailySet.forToday zone now scales attempts) (DailySet.remaining zone now scales attempts)


{-| Progress through a set, given the set and the exercises of it not yet done.
-}
progressOf : List Item -> List Item -> Progress
progressOf set remaining =
    { done = List.length set - List.length remaining, total = List.length set }


{-| "Start" before any exercise of the set is done, and "Continue" after.
-}
startLabel : Progress -> String
startLabel { done } =
    if done == 0 then
        "Start"

    else
        "Continue"


{-| Items grouped under the first of their kinds, in the order the kinds first appear.
-}
groupByFirstKind : List Item -> List ( Kind, List Item )
groupByFirstKind items =
    items
        |> List.filterMap (\item -> Maybe.map (\kind -> ( kind, item )) (List.head (Item.kinds item)))
        |> groupBy Tuple.first
        |> List.map (\( kind, pairs ) -> ( kind, List.map Tuple.second pairs ))


{-| Groups elements by key, in the order the keys first appear, keeping the elements' order within each group.
-}
groupBy : (a -> key) -> List a -> List ( key, List a )
groupBy keyOf elements =
    List.foldl (insertGrouped keyOf) [] elements


insertGrouped : (a -> key) -> a -> List ( key, List a ) -> List ( key, List a )
insertGrouped keyOf element groups =
    let
        key =
            keyOf element
    in
    if List.any (\( existing, _ ) -> existing == key) groups then
        List.map (appendIfKey key element) groups

    else
        groups ++ [ ( key, [ element ] ) ]


appendIfKey : key -> a -> ( key, List a ) -> ( key, List a )
appendIfKey key element ( existing, members ) =
    if existing == key then
        ( existing, members ++ [ element ] )

    else
        ( existing, members )
