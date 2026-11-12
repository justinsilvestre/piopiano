module Page.PieceHeader exposing (view)

{-| The top of the score view: the way back, the piece's title, collection, composer, key and grade, its scores, and the instrument's status.
A scale's or arpeggio's score has a button to play it from memory in place of the scores.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Piece exposing (Edition)
import Page.Piece as Piece exposing (Menu(..), Model, Msg(..), Origin(..), ScoreState(..))
import Page.PieceGradeLine as PieceGradeLine
import Page.PieceKeys as PieceKeys
import Page.PieceSections as PieceSections
import Route exposing (Route(..))
import Scales.Request exposing (Request(..))
import Score.Measure exposing (Measure)
import Session exposing (Session)
import Ui.Aria as Aria
import Ui.InstrumentBadge as InstrumentBadge
import Ui.KeyLabel as KeyLabel
import Ui.KeyPicker as KeyPicker
import Ui.Pointer as Pointer


view : Session -> InstrumentBadge.State -> Model -> Html Msg
view session badge model =
    Html.header [ Attr.class "piece-header" ]
        [ backLink model.origin
        , Html.div [ Attr.class "piece-header-info" ]
            [ Html.div [ Attr.class "piece-title-line" ]
                (Html.h1 [ Attr.class "piece-header-title" ] [ Html.text model.piece.title ]
                    :: collectionLink session model
                )
            , case model.origin of
                FromLibrary ->
                    byline session model

                Generated ->
                    Html.text ""
            ]
        , case model.origin of
            FromLibrary ->
                PieceSections.earnedMedals session model model.piece.id

            Generated ->
                fromMemoryLink model.piece.id
        , InstrumentBadge.view BadgeMsg session.midi badge
        ]


backLink : Origin -> Html Msg
backLink origin =
    case origin of
        FromLibrary ->
            Html.a [ Attr.class "button button-quiet piece-header-back", Attr.href "/" ] [ Html.text "‹ Home" ]

        Generated ->
            Html.a [ Attr.class "button button-quiet piece-header-back", Attr.href "/scales" ] [ Html.text "‹ Scales" ]


{-| Starts a practice sitting of a scale or arpeggio from memory, given its id, which is also the id of its generated score.
-}
fromMemoryLink : String -> Html Msg
fromMemoryLink itemId =
    Html.a [ Attr.class "button piece-header-from-memory", Attr.href (Route.toPath (ScalesExerciseRoute (Practice itemId))) ] [ Html.text "Play from memory" ]


{-| The composer, and the collection a built-in piece belongs to, linking to it.
-}
collectionLink : Session -> Model -> List (Html Msg)
collectionLink session model =
    let
        collection =
            List.filter (\candidate -> List.member model.piece.id candidate.pieces) session.collections
                |> List.head
                |> Maybe.map (\found -> Html.a [ Attr.href ("/collection/" ++ found.id) ] [ Html.text found.title ])

        composer =
            if String.isEmpty model.piece.composer then
                Nothing

            else
                Just (Html.span [ Attr.class "piece-composer" ] [ Html.text model.piece.composer ])
    in
    case List.filterMap identity [ composer, collection ] of
        [] ->
            []

        parts ->
            [ Html.span [ Attr.class "piece-collection" ] (List.intersperse (Html.text " · ") parts) ]


{-| The key and grade. Hovering over or tapping the key, the grade or the info mark opens one popover about both, which also says where a built-in piece's edition comes from.
-}
byline : Session -> Model -> Html Msg
byline session model =
    Html.div
        [ Attr.class "piece-byline"
        , Attr.id (Piece.menuElementId FactsMenu)
        , Pointer.onMouseEnter (MenuOpened FactsMenu)
        , Pointer.onMouseLeave (MenuLeft FactsMenu)
        ]
        (List.filterMap identity
            [ KeyLabel.keyName model.piece.chosenKey (PieceKeys.ofPiece model.keys)
                |> Maybe.map (\name -> Html.span [ Attr.class "piece-byline-item" ] [ factButton model "piece-fact piece-key" (name ++ chosenMark model) ])
            , PieceGradeLine.label session model.piece.id
                |> Maybe.map (\grade -> Html.span [ Attr.class "piece-byline-item piece-fact piece-grade" ] [ factButton model "piece-fact-value" grade ])
            ]
            ++ [ Html.button
                    [ Attr.class "piece-facts-info"
                    , Attr.attribute "aria-label" "About this piece"
                    , Aria.expanded (model.openMenu == FactsMenu)
                    , Events.onClick (MenuOpened FactsMenu)
                    ]
                    [ Html.text "i" ]
               , factsPopover session model
               ]
        )


chosenMark : Model -> String
chosenMark model =
    case model.piece.chosenKey of
        Just _ ->
            " (your choice)"

        Nothing ->
            ""


factButton : Model -> String -> String -> Html Msg
factButton model className label =
    Html.button
        [ Attr.class ("piece-fact-button " ++ className)
        , Aria.expanded (model.openMenu == FactsMenu)
        , Events.onClick (MenuOpened FactsMenu)
        ]
        [ Html.text label ]


{-| The piece's key, with the means to choose another once the score has loaded.
-}
keyLine : Model -> Html Msg
keyLine model =
    Html.div [ Attr.class "piece-key-line" ]
        (Html.b [] [ Html.text (KeyLabel.keyName model.piece.chosenKey (PieceKeys.ofPiece model.keys) |> Maybe.withDefault "No key") ]
            :: (if not (isLoaded model.score) then
                    []

                else if model.keyPickerOpen then
                    [ KeyPicker.view "Key of the piece" (PieceKeys.ofPiece model.keys) model.piece.chosenKey PieceKeyChosen ]

                else
                    [ Html.button [ Attr.class "button button-small", Events.onClick KeyPickerOpened ] [ Html.text "Assign different key" ] ]
               )
        )


factsPopover : Session -> Model -> Html Msg
factsPopover session model =
    if model.openMenu == FactsMenu then
        Html.div [ Attr.class "popover piece-facts-popover", Attr.attribute "role" "dialog", Attr.attribute "aria-label" "About this piece" ]
            [ keyLine model
            , PieceGradeLine.label session model.piece.id
                |> Maybe.map
                    (\grade ->
                        Html.p [ Attr.class "piece-grade-sentence" ]
                            [ Html.b [] [ Html.text grade ]
                            , Html.text (PieceGradeLine.harderPassage session (loadedMeasures model.score) model.piece.id |> Maybe.map (\passage -> ", but " ++ passage) |> Maybe.withDefault ".")
                            ]
                    )
                |> Maybe.withDefault (Html.text "")
            , Html.p [ Attr.class "piece-facts-note" ] [ Html.text explanation ]
            , editionLine model.piece.edition
            ]

    else
        Html.text ""


explanation : String
explanation =
    "piopiano works out the key and grade by reading the notes, so they're a good guess, not a final word. If the key looks wrong, you can change it. The grade looks at things like rhythms, chords and leaps, but it can't tell how a piece feels under your hands or how fast you'll really play it."


{-| Where a built-in piece's edition comes from, and under what license.
-}
editionLine : Maybe Edition -> Html Msg
editionLine edition =
    case edition of
        Just { license, source } ->
            Html.p [ Attr.class "piece-edition" ]
                [ Html.a [ Attr.href source, Attr.target "_blank", Attr.rel "noopener" ] [ Html.text "Source of this edition" ]
                , Html.text (" · " ++ license)
                ]

        Nothing ->
            Html.text ""


isLoaded : ScoreState -> Bool
isLoaded score =
    case score of
        Loaded _ ->
            True

        _ ->
            False


loadedMeasures : ScoreState -> List Measure
loadedMeasures score =
    case score of
        Loaded info ->
            info.measures

        _ ->
            []
