module Page.LibraryRows exposing (Rows, row)

{-| Piece rows in the library's list, with the controls and assistant notes of the user's own pieces.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Piece as Piece exposing (Piece)
import Page.LibraryModel exposing (Model, Msg(..))
import Page.LibraryPieceRow as PieceRow
import Page.LibraryRowNote as RowNote exposing (Note(..))
import Page.OwnPieceMenu as OwnPieceMenu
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
The user's own pieces get a ⋯ menu, assistant notes, and a confirmation in place of the row when they are being deleted.
-}
row : Rows -> Bool -> Piece -> Html Msg
row rows withCollection piece =
    if not (Piece.isBuiltIn piece) && rows.model.confirmingDelete == Just piece.id then
        confirmation piece

    else
        PieceRow.view rows.found
            { number = Nothing
            , withComposer = True
            , withCollection = withCollection
            , actions = actions rows.model piece
            , notes = assistantNote rows.session piece
            }
            piece


confirmation : Piece -> Html Msg
confirmation piece =
    Html.li [ Attr.class "piece-row piece-row-confirming" ]
        [ Html.span [ Attr.class "piece-row-confirm-text" ]
            [ Html.strong [] [ Html.text piece.title ]
            , Html.text ": delete this piece? Its sections and progress go with it."
            ]
        , Html.span [ Attr.class "piece-row-confirm-buttons" ]
            [ Html.button [ Attr.type_ "button", Attr.class "button", Events.onClick DeleteCancelled ] [ Html.text "Keep it" ]
            , Html.button [ Attr.type_ "button", Attr.class "button button-danger", Events.onClick (DeleteConfirmed piece.id) ] [ Html.text "Delete" ]
            ]
        ]


actions : Model -> Piece -> List (Html Msg)
actions model piece =
    if Piece.isBuiltIn piece then
        []

    else
        [ OwnPieceMenu.view
            { id = piece.id
            , title = piece.title
            , isOpen = model.openMenu == Just piece.id
            , onToggle = MenuToggled piece.id
            , onEdit = EditPressed piece
            , onDelete = DeletePressed piece.id
            }
        ]


assistantNote : Session -> Piece -> List (Html Msg)
assistantNote session piece =
    if Piece.isBuiltIn piece then
        []

    else
        case noteFor session piece of
            NoNote ->
                []

            Filling ->
                [ note [ Html.text "The assistant is filling in the details…" ] ]

            CouldNotFill { canRetry } ->
                [ note
                    (Html.text "The assistant could not fill in the details."
                        :: (if canRetry then
                                [ noteButton "Try again" (RetryPressed piece.id) ]

                            else
                                []
                           )
                    )
                ]

            NeedsReview ->
                [ note [ Html.text "Some details filled in by the assistant.", noteButton "Review" (EditPressed piece) ] ]


noteFor : Session -> Piece -> Note
noteFor session piece =
    RowNote.which
        { assistantReady = Assistant.isReady session.data.settings.assistant
        , status = Session.assistantStatus piece.id session
        , hasFilledDetails = not (List.isEmpty piece.filledByAssistant)
        }


noteButton : String -> Msg -> Html Msg
noteButton label msg =
    Html.button [ Attr.type_ "button", Attr.class "button button-quiet", Events.onClick msg ] [ Html.text label ]


note : List (Html Msg) -> Html Msg
note =
    Html.p [ Attr.class "assistant-note piece-row-note", Attr.attribute "role" "status" ]
