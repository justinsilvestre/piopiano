module Page.ScalesSamplesView exposing (view)

{-| The view of the development-only page of every scale and arpeggio of a level.
Each score's figure carries what a test needs to compare the score reader's steps with the item's:
`data-item-id`, `data-expected-steps`, `data-found-steps` (empty until the score is read, or "error"),
and `data-expected-notes` and `data-found-notes`, which list each step's sounding MIDI notes.
-}

import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Json.Encode as Encode
import Page.ScalesSamples exposing (Model, Msg(..), Reading(..), soundingSteps)
import Scales.Item as Item exposing (Item)
import Scales.Kind as Kind
import Scales.Level as Level
import Scales.Notation as Notation
import Scales.Requirements as Requirements
import Scales.Speed as Speed
import Score.Step as Step


view : Model -> Html Msg
view model =
    Html.main_ [ Attr.class "page exercise-samples" ]
        (Html.h1 [] [ Html.text "Example scales" ]
            :: levelSelect model.level
            :: Html.p [] [ Html.text (Level.description model.level) ]
            :: List.map (itemSection model) (Requirements.forLevel model.level)
        )


levelSelect : Int -> Html Msg
levelSelect current =
    Html.label []
        [ Html.text "Level "
        , Html.select [ Events.onInput (String.toInt >> Maybe.withDefault current >> LevelChosen) ]
            (List.map
                (\n -> Html.option [ Attr.value (String.fromInt n), Attr.selected (n == current) ] [ Html.text (Level.name n) ])
                Level.all
            )
        ]


itemSection : Model -> Item -> Html Msg
itemSection model item =
    let
        itemId =
            Item.id item

        expected =
            soundingSteps item

        reading =
            Dict.get itemId model.readings
    in
    Html.section []
        [ Html.h2 [] [ Html.text (Item.name item) ]
        , Html.figure
            [ Attr.class "scale-sample"
            , Attr.attribute "data-item-id" itemId
            , Attr.attribute "data-expected-steps" (String.fromInt (List.length expected))
            , Attr.attribute "data-found-steps" (foundSteps reading)
            , Attr.attribute "data-expected-notes" (notesText expected)
            , Attr.attribute "data-found-notes" (foundNotes reading)
            ]
            [ Html.node "score-sheet"
                [ Attr.property "xml" (Encode.string (Notation.musicXml model.level item))
                , Attr.attribute "zoom" "60"
                , Events.on "score-loaded" (Decode.map (ScoreLoaded itemId) (Decode.at [ "detail", "steps" ] Step.listDecoder))
                , Events.on "score-error" (Decode.map (ScoreFailed itemId) (Decode.at [ "detail", "message" ] Decode.string))
                ]
                []
            , Html.figcaption [] (List.map (\line -> Html.div [] [ Html.text line ]) (caption model.level item expected reading))
            ]
        ]


caption : Int -> Item -> List (List Int) -> Maybe Reading -> List String
caption level item expected reading =
    [ "Id: " ++ Item.id item
    , "Kinds: " ++ String.join ", " (List.map Kind.name (Item.kinds item))
    , "Speed: " ++ String.fromInt (Speed.beatsPerMinute level item) ++ " beats per minute, " ++ String.fromFloat (toFloat (round (Speed.notesPerSecond level item * 10)) / 10) ++ " notes per second"
    , "Steps: " ++ foundSteps reading ++ " found, " ++ String.fromInt (List.length expected) ++ " expected"
    , case reading of
        Just (Read found) ->
            if found == expected then
                "Notes: as expected"

            else
                "Notes: different from those expected"

        Just (Unreadable message) ->
            "The score could not be read: " ++ message

        Nothing ->
            "Reading the score…"
    ]


foundSteps : Maybe Reading -> String
foundSteps reading =
    case reading of
        Just (Read found) ->
            String.fromInt (List.length found)

        Just (Unreadable _) ->
            "error"

        Nothing ->
            ""


foundNotes : Maybe Reading -> String
foundNotes reading =
    case reading of
        Just (Read found) ->
            notesText found

        _ ->
            ""


notesText : List (List Int) -> String
notesText steps =
    String.join " " (List.map (List.map String.fromInt >> String.join "+") steps)
