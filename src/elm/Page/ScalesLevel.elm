module Page.ScalesLevel exposing (view)

{-| The level's card on the scales home: the level, how its scales and arpeggios stand, and a chip for each one grouped by kind.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Page.ScalesSummary as Summary
import Route exposing (Route(..))
import Scales exposing (Scales)
import Scales.Item as Item exposing (Item)
import Scales.Kind as Kind exposing (Kind)
import Scales.Level as Level
import Scales.Requirements as Requirements
import Scales.Standing as Standing exposing (Standing(..))
import Session exposing (Session)
import Ui.StandingMark as StandingMark exposing (Mark)
import Ui.StandingTally as StandingTally


view : Session -> Scales -> Html msg
view session scales =
    let
        items =
            Requirements.forLevel scales.level

        standingOf item =
            Standing.standing session.zone (Item.id item) session.data.scaleAttempts
    in
    Html.section [ Attr.class "training-card" ]
        (Html.div [ Attr.class "training-card-head" ]
            [ Html.h2 [ Attr.class "training-card-title" ] [ Html.text (Summary.levelHeading scales.level) ]
            , Html.p [ Attr.class "training-card-lead" ] [ Html.text (Level.description scales.level) ]
            ]
            :: StandingTally.view "played well" (StandingTally.count (List.map (standingOf >> markOf) items))
            :: List.concatMap (kindGroup standingOf) (Summary.groupByFirstKind items)
        )


kindGroup : (Item -> Standing) -> ( Kind, List Item ) -> List (Html msg)
kindGroup standingOf ( kind, items ) =
    [ Html.h3 [ Attr.class "training-group-title" ] [ Html.text (Kind.name kind) ]
    , Html.div [ Attr.class "pattern-grid" ] (List.map (\item -> itemChip item (standingOf item)) items)
    ]


{-| The chip shows the item's name on two lines, split after its first part, as in "G major scale" above "right hand, two octaves".
Its label for screen readers is the name in full, followed by the standing.
-}
itemChip : Item -> Standing -> Html msg
itemChip item itemStanding =
    let
        ( title, detail ) =
            case String.split ", " (Item.name item) of
                first :: rest ->
                    ( first, String.join ", " rest )

                [] ->
                    ( "", "" )
    in
    Html.a
        [ Attr.class "pattern-chip"
        , Attr.href (Route.toPath (ScaleItemRoute (Item.id item)))
        , Attr.attribute "aria-label" (Item.name item ++ " " ++ standingLabel itemStanding)
        ]
        [ Html.span [ Attr.class "pattern-chip-name" ] [ Html.text title ]
        , Html.span [ Attr.class "pattern-chip-detail" ] [ Html.text detail ]
        , StandingMark.view (markOf itemStanding) (standingLabel itemStanding)
        ]


markOf : Standing -> Mark
markOf itemStanding =
    case itemStanding of
        ComingUp ->
            StandingMark.ComingUp

        BeingWorkedOn ->
            StandingMark.WorkedOn

        PlayedWell ->
            StandingMark.Well


standingLabel : Standing -> String
standingLabel itemStanding =
    case itemStanding of
        ComingUp ->
            "coming up"

        BeingWorkedOn ->
            "working on"

        PlayedWell ->
            "played well"
