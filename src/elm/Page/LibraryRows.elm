module Page.LibraryRows exposing (Rows, row)

{-| Piece rows in the library's list, with the controls and assistant notes of the user's own pieces.
-}

import Assistant.Status exposing (Purpose(..), Status(..))
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Detail as Detail
import Library.Piece as Piece exposing (Piece)
import Page.LibraryDetails as LibraryDetails
import Page.LibraryModel exposing (Model, Msg(..))
import Page.LibraryPieceRow as PieceRow
import Session exposing (Session)
import Settings.Assistant as Assistant


{-| What every row needs, gathered once for each view.
-}
type alias Rows =
    { session : Session
    , found : PieceRow.Context
    , model : Model
    }


{-| A row naming the piece's collection, or "Yours", when `withCollection` is set.
-}
row : Rows -> Bool -> Piece -> Html Msg
row rows withCollection piece =
    case rows.model.editing of
        Just form ->
            if form.id == piece.id then
                Html.li [ Attr.class "piece-row piece-row-editing" ]
                    [ Html.map DetailsMsg (LibraryDetails.view rows.session piece form) ]

            else
                summary rows withCollection piece

        Nothing ->
            summary rows withCollection piece


summary : Rows -> Bool -> Piece -> Html Msg
summary rows withCollection piece =
    PieceRow.view rows.found
        { number = Nothing
        , withComposer = True
        , withCollection = withCollection
        , actions = actions rows.model piece
        , notes = [ assistantNote rows.session piece ]
        }
        piece


actions : Model -> Piece -> List (Html Msg)
actions model piece =
    if Piece.isBuiltIn piece then
        []

    else if model.confirmingDelete == Just piece.id then
        [ Html.span [ Attr.class "piece-row-confirm" ]
            [ Html.span [] [ Html.text "Delete this piece and its progress?" ]
            , Html.button [ Attr.type_ "button", Attr.class "button button-danger", Events.onClick (DeleteConfirmed piece.id) ] [ Html.text "Delete" ]
            , Html.button [ Attr.type_ "button", Attr.class "button", Events.onClick DeleteCancelled ] [ Html.text "Keep" ]
            ]
        ]

    else
        [ Html.button [ Attr.type_ "button", Attr.class "button button-quiet", Events.onClick (EditPressed piece) ] [ Html.text "Edit details" ]
        , Html.button [ Attr.type_ "button", Attr.class "button button-quiet", Events.onClick (DeletePressed piece.id) ] [ Html.text "Delete" ]
        ]


{-| What the assistant is doing about the piece, or which details it filled in that the user has not yet reviewed.
-}
assistantNote : Session -> Piece -> Html Msg
assistantNote session piece =
    case Session.assistantStatus piece.id session of
        Just (Reading FillIn) ->
            note [ Html.text "The assistant is filling in the details…" ]

        Just (Asking FillIn _) ->
            note [ Html.text "The assistant is filling in the details…" ]

        Just (Failed FillIn) ->
            note
                (Html.text "The assistant could not fill in the details. The details from the file are kept."
                    :: (if Assistant.isReady session.data.settings.assistant then
                            [ Html.button [ Attr.type_ "button", Attr.class "button button-quiet", Events.onClick (RetryPressed piece.id) ] [ Html.text "Try again" ] ]

                        else
                            []
                       )
                )

        _ ->
            if List.isEmpty piece.filledByAssistant then
                Html.text ""

            else
                note [ Html.text ("Filled in by the assistant: " ++ Detail.describeFilled piece.filledByAssistant ++ ". Edit the details to review them.") ]


note : List (Html Msg) -> Html Msg
note =
    Html.p [ Attr.class "assistant-note piece-row-note", Attr.attribute "role" "status" ]
