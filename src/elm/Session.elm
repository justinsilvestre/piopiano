module Session exposing (Session, attemptsForPiece, sectionsForPiece)

{-| Everything the pages share: the user's data, the state of the instrument, and the clock.
-}

import Bundle
import Library.Section as Section exposing (Section)
import Midi
import Progress.Attempt exposing (Attempt)
import Time
import Ui.InstrumentBadge as InstrumentBadge


type alias Session =
    { data : Bundle.Data
    , midi : Midi.State
    , now : Time.Posix
    , zone : Time.Zone
    , heldKeys : List Int
    , instrumentBadge : InstrumentBadge.State
    }


sectionsForPiece : String -> Session -> List Section
sectionsForPiece pieceId session =
    Section.forPiece pieceId session.data.sections


{-| Attempts for a piece, most recent first.
-}
attemptsForPiece : String -> Session -> List Attempt
attemptsForPiece pieceId session =
    List.filter (\attempt -> attempt.pieceId == pieceId) session.data.attempts
        |> List.sortBy (.startedAt >> Time.posixToMillis >> negate)
