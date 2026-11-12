module Page.LibraryRows exposing (Rows, row)

{-| Piece rows in the library's list, with the controls and assistant notes of the user's own pieces.
-}

import Html exposing (Html)
import Library.Piece exposing (Piece)
import Page.LibraryModel exposing (Model, Msg(..))
import Page.LibraryPieceRow as PieceRow
import Page.OwnPieceRow as OwnPieceRow
import Session exposing (Session)


{-| What every row needs, gathered once for each view.
-}
type alias Rows =
    { session : Session
    , found : PieceRow.Context
    , model : Model
    }


{-| A row naming the piece's collection, or "Added by you", when `withCollection` is set.
-}
row : Rows -> Bool -> Piece -> Html Msg
row rows withCollection piece =
    OwnPieceRow.row { session = rows.session, found = rows.found, own = rows.model.own } withCollection piece
        |> Html.map OwnMsg
