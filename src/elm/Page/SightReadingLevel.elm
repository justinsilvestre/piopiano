module Page.SightReadingLevel exposing (view)

{-| The level's card on the sight-reading home: the level, how its patterns stand, and a chip for each pattern grouped by kind.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.SightReading exposing (Model, Msg(..))
import Page.SightReadingPattern as PatternDetail
import Page.SightReadingSummary as Summary
import Session exposing (Session)
import SightReading exposing (SightReading)
import SightReading.Level as Level
import SightReading.Pattern as Pattern exposing (Kind(..), Pattern)
import SightReading.Standing as Standing exposing (Standing(..))
import Ui.Aria as Aria
import Ui.StandingMark as StandingMark exposing (Mark)
import Ui.StandingTally as StandingTally


{-| `inReach` lists the ids of the patterns that enough excerpts contain.
-}
view : Session -> Model -> List String -> SightReading -> Html Msg
view session model inReach sightReading =
    let
        chips =
            chipsOf session inReach (Pattern.practicedAt sightReading.level)
    in
    Html.section [ Attr.class "training-card" ]
        (Html.div [ Attr.class "training-card-head" ]
            [ Html.h2 [ Attr.class "training-card-title" ] [ Html.text (levelHeading sightReading.level) ]
            , Html.p [ Attr.class "training-card-lead" ] [ Html.text (Level.description sightReading.level) ]
            ]
            :: StandingTally.view "read well" (StandingTally.count (List.map (Tuple.second >> markOf) chips))
            :: List.concatMap (patternGroup session model chips) [ Keys, TimeAndRhythm, Hands, Chords, Range ]
            ++ [ omissions sightReading.level ]
        )


{-| "Initial level" for the first level, and "Level n of 8" for the others.
-}
levelHeading : Int -> String
levelHeading atLevel =
    if atLevel == Level.first then
        "Initial level"

    else
        Level.name atLevel ++ " of " ++ String.fromInt Level.last


{-| Pairs each pattern with what its chip shows.
While exercises are still being prepared, no pattern is shown as not available yet, because the excerpts that contain it may not be known.
-}
chipsOf : Session -> List String -> List Pattern -> List ( Pattern, Summary.Chip )
chipsOf session inReach patterns =
    let
        isPreparing =
            Session.isPreparingExercises session || Session.piecesWaitingForAnalysis session > 0

        chipOf pattern =
            Summary.chipOf (isPreparing || List.member pattern.id inReach) (Standing.standing pattern.id session.data.exercises session.data.exerciseAttempts)
    in
    List.map (\pattern -> ( pattern, chipOf pattern )) patterns


patternGroup : Session -> Model -> List ( Pattern, Summary.Chip ) -> Pattern.Kind -> List (Html Msg)
patternGroup session model chips kind =
    case List.filter (\( pattern, _ ) -> pattern.kind == kind) chips of
        [] ->
            []

        ofKind ->
            [ Html.h3 [ Attr.class "training-group-title" ] [ Html.text (kindLabel kind) ]
            , Html.div [ Attr.class "pattern-grid" ] (List.map (patternChip model) ofKind)
            , ofKind
                |> List.filter (\( pattern, _ ) -> model.openPatternId == Just pattern.id)
                |> List.head
                |> Maybe.map (PatternDetail.view session)
                |> Maybe.withDefault (Html.text "")
            ]


patternChip : Model -> ( Pattern, Summary.Chip ) -> Html Msg
patternChip model ( pattern, chip ) =
    Html.button
        [ Attr.type_ "button"
        , Attr.class "pattern-chip"
        , Aria.expanded (model.openPatternId == Just pattern.id)
        , Events.onClick (PatternToggled pattern.id)
        ]
        [ Html.span [ Attr.class "pattern-chip-name" ] [ Html.text pattern.name ]
        , StandingMark.view (markOf chip) (chipLabel chip)
        ]


kindLabel : Pattern.Kind -> String
kindLabel kind =
    case kind of
        Keys ->
            "Keys"

        TimeAndRhythm ->
            "Time and rhythm"

        Hands ->
            "Hands"

        Chords ->
            "Chords"

        Range ->
            "Range"


markOf : Summary.Chip -> Mark
markOf chip =
    case chip of
        Summary.ShowsStanding ComingUp ->
            StandingMark.ComingUp

        Summary.ShowsStanding BeingWorkedOn ->
            StandingMark.WorkedOn

        Summary.ShowsStanding ReadWell ->
            StandingMark.Well

        Summary.NotAvailableYet ->
            StandingMark.NotAvailable


chipLabel : Summary.Chip -> String
chipLabel chip =
    case chip of
        Summary.ShowsStanding ComingUp ->
            "coming up"

        Summary.ShowsStanding BeingWorkedOn ->
            "working on"

        Summary.ShowsStanding ReadWell ->
            "read well"

        Summary.NotAvailableYet ->
            "not available yet"


{-| The level's patterns that ABRSM's parameters include but exercises leave out, with the reason for each.
-}
omissions : Int -> Html msg
omissions atLevel =
    case Pattern.omittedAt atLevel of
        [] ->
            Html.text ""

        omitted ->
            Html.div [ Attr.class "training-footnote" ]
                [ Html.h3 [ Attr.class "training-group-title" ] [ Html.text "Not practiced" ]
                , Html.p [] [ Html.text ("These are part of ABRSM's " ++ gradeName atLevel ++ " sight-reading, but exercises here leave them out.") ]
                , Html.ul [] (List.map (\( pattern, reason ) -> Html.li [] [ Html.strong [] [ Html.text pattern.name ], Html.text (": " ++ reason ++ ".") ]) omitted)
                ]


{-| The name of the ABRSM grade that a level follows.
-}
gradeName : Int -> String
gradeName atLevel =
    if atLevel == Level.first then
        "Initial Grade"

    else
        "Grade " ++ String.fromInt atLevel
