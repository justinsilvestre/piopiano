module Page.SelectionContext exposing (selectionContext)

{-| What choosing sight-reading exercises needs to know from the session, shared by the pages that choose or show them.
-}

import Dict
import Library.Piece as Piece
import Session exposing (Session)
import SightReading
import SightReading.Select as Select


selectionContext : Session -> Select.Context
selectionContext session =
    { sightReading = Maybe.withDefault SightReading.default session.data.sightReading
    , index = Session.exerciseIndex session
    , pieces =
        Session.pieces session
            |> List.map (\piece -> ( piece.id, { pieceId = piece.id, composer = piece.composer, isBuiltIn = Piece.isBuiltIn piece } ))
            |> Dict.fromList
    , exercises = session.data.exercises
    , attempts = session.data.exerciseAttempts
    , now = session.now
    , zone = session.zone
    }
