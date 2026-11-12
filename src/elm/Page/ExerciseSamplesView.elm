module Page.ExerciseSamplesView exposing (view)

{-| The view of the development-only page of example exercises.
-}

import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Encode as Encode
import Page.ExerciseSamples exposing (Excerpt(..), Model, Msg(..), PatternSamples, samplesAt)
import Page.SightReadingSummary as Summary
import Session exposing (Session)
import SightReading.ExerciseIndex exposing (Entry)
import SightReading.Level as Level
import SightReading.Pattern as Pattern
import SightReading.PatternSet as PatternSet


view : Session -> Model -> Html Msg
view session model =
    Html.main_ [ Attr.class "page exercise-samples" ]
        (Html.h1 [] [ Html.text "Example exercises" ]
            :: controls model
            :: Html.p [] [ Html.text (Level.description model.level) ]
            :: indexNote session
            :: List.map (patternSection session model) (samplesAt session model)
        )


controls : Model -> Html Msg
controls model =
    Html.div [ Attr.class "button-row" ]
        (List.map (levelButton model.level) Level.all
            ++ [ Html.button [ Attr.class "button", Events.onClick ShufflePressed ] [ Html.text "Shuffle" ] ]
        )


levelButton : Int -> Int -> Html Msg
levelButton current level =
    Html.button
        [ Attr.classList [ ( "button", True ), ( "button-primary", level == current ) ]
        , Events.onClick (LevelChosen level)
        ]
        [ Html.text (Level.name level) ]


indexNote : Session -> Html msg
indexNote session =
    case session.builtInIndex of
        Session.Read _ ->
            Html.text ""

        Session.Unreadable ->
            Html.p [ Attr.class "notice" ] [ Html.text "The shipped exercise index was not used, perhaps because it was made by another analyser version. Only pieces analysed on this device are shown." ]

        _ ->
            Html.p [ Attr.class "loading" ] [ Html.text "Reading the exercise index…" ]


patternSection : Session -> Model -> PatternSamples -> Html msg
patternSection session model samples =
    Html.section []
        [ Html.h2 [] [ Html.text (samples.pattern.name ++ " (" ++ samples.pattern.id ++ ")") ]
        , Html.p [] [ Html.text (String.fromInt samples.total ++ " excerpts at this level contain it.") ]
        , Html.div [ Attr.class "exercise-samples-row" ] (List.map (sample session model) samples.picks)
        ]


sample : Session -> Model -> ( String, Entry ) -> Html msg
sample session model ( key, entry ) =
    Html.figure []
        [ case Dict.get key model.excerpts of
            Just (Built musicXml) ->
                Html.node "score-sheet" [ Attr.property "xml" (Encode.string musicXml), Attr.attribute "zoom" "60" ] []

            Just Failed ->
                Html.p [] [ Html.text "The excerpt could not be built." ]

            _ ->
                Html.p [ Attr.class "loading" ] [ Html.text "Building…" ]
        , Html.figcaption [] (List.map (\line -> Html.div [] [ Html.text line ]) (caption session entry))
        ]


caption : Session -> Entry -> List String
caption session entry =
    let
        source =
            Session.findPiece entry.pieceId session |> Maybe.map (\piece -> piece.composer ++ ", " ++ piece.title) |> Maybe.withDefault entry.pieceId

        patternNames =
            PatternSet.toIds entry.patterns |> List.filterMap Pattern.byId |> List.map .name
    in
    [ source ++ ", measures " ++ String.fromInt (entry.firstMeasure + 1) ++ "–" ++ String.fromInt (entry.lastMeasure + 1) ++ ", ♩ = " ++ String.fromInt entry.tempoBpm
    , if List.isEmpty entry.adaptations then
        "As written"

      else
        String.join ", " (List.map (Summary.adaptationText (PatternSet.toIds entry.patterns)) entry.adaptations)
            ++ (if entry.isAlternative then
                    " (alternative fit)"

                else
                    ""
               )
    , "Patterns: " ++ String.join ", " patternNames
    ]
