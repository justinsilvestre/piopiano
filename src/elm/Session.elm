module Session exposing (Session, assistantStatus, attemptsForPiece, sectionsForPiece)

{-| Everything the pages share: the user's data, the state of the instrument, the clock, and the
progress of requests to the assistant. The assistant's password is kept here, outside the data, so
that it never enters a bundle.
-}

import Assistant.Status exposing (Status)
import Bundle
import Dict exposing (Dict)
import Library.Section as Section exposing (Section)
import Midi
import Progress.Attempt exposing (Attempt)
import SightReading.Analysis exposing (Analysis)
import Time


type alias Session =
    { data : Bundle.Data
    , midi : Midi.State
    , now : Time.Posix
    , zone : Time.Zone
    , heldKeys : List Int
    , assistantPassword : Maybe String
    , assistant : Dict String Status
    , analyses : Dict String Analysis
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


{-| Where a request to the assistant about a piece stands, if there is one.
-}
assistantStatus : String -> Session -> Maybe Status
assistantStatus pieceId session =
    Dict.get pieceId session.assistant
