module Page.OwnPieceRow exposing (Rows, actions, confirmation, isConfirming, notes, row)

{-| Piece rows with the controls and assistant notes of the user's own pieces, and the confirmation that takes a row's place while its piece is being deleted.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Piece as Piece exposing (Piece)
import Page.LibraryPieceRow as PieceRow
import Page.LibraryRowNote as RowNote exposing (Note(..))
import Page.OwnPieceMenu as OwnPieceMenu
import Page.OwnPieces exposing (Model, Msg(..))
import Session exposing (Session)
import Settings.Assistant as Assistant


{-| What every row needs, gathered once for each view.
-}
type alias Rows =
    { session : Session
    , found : PieceRow.Context
    , own : Model
    }


{-| A library row naming the piece's collection, or "Added by you", when `withCollection` is set.
-}
row : Rows -> Bool -> Piece -> Html Msg
row rows withCollection piece =
    if isConfirming rows.own piece then
        confirmation "piece-row" piece

    else
        PieceRow.view rows.found
            { number = Nothing
            , withComposer = True
            , withCollection = withCollection
            , actions = actions rows.own piece
            , notes = notes rows.session piece
            }
            piece


isConfirming : Model -> Piece -> Bool
isConfirming own piece =
    not (Piece.isBuiltIn piece) && own.confirmingDelete == Just piece.id


{-| The question whether to delete the piece, as a list item with the given class.
-}
confirmation : String -> Piece -> Html Msg
confirmation class piece =
    Html.li [ Attr.class (class ++ " piece-row-confirming") ]
        [ Html.span [ Attr.class "piece-row-confirm-text" ]
            [ Html.text "Delete "
            , Html.strong [] [ Html.text piece.title ]
            , Html.text "? Its sections and progress will be deleted too."
            ]
        , Html.span [ Attr.class "piece-row-confirm-buttons" ]
            [ Html.button [ Attr.type_ "button", Attr.class "button", Events.onClick DeleteCancelled ] [ Html.text "Keep it" ]
            , Html.button [ Attr.type_ "button", Attr.class "button button-danger", Events.onClick (DeleteConfirmed piece.id) ] [ Html.text "Delete" ]
            ]
        ]


{-| The ⋯ menu of one of the user's own pieces; nothing for a built-in piece.
-}
actions : Model -> Piece -> List (Html Msg)
actions own piece =
    if Piece.isBuiltIn piece then
        []

    else
        [ OwnPieceMenu.view
            { id = piece.id
            , title = piece.title
            , isOpen = own.openMenu == Just piece.id
            , onToggle = MenuToggled piece.id
            , onEdit = EditPressed piece
            , onDelete = DeletePressed piece.id
            }
        ]


{-| The note about the assistant that one of the user's own pieces shows, if any.
-}
notes : Session -> Piece -> List (Html Msg)
notes session piece =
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
