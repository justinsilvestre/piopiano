module Page.ScalesSummary exposing (groupBy, groupByFirstKind, levelHeading)

{-| The level heading and groupings shown on the scales home and in its panel on the sight-reading home.
-}

import Scales.Item as Item exposing (Item)
import Scales.Kind exposing (Kind)
import Scales.Level as Level


{-| "Initial level" for the first level, and "Level n of 8" for the others.
-}
levelHeading : Int -> String
levelHeading level =
    if level == 0 then
        "Initial level"

    else
        Level.name level ++ " of " ++ String.fromInt Level.highest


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
