module Session exposing (Session, analyses, assistantStatus, attemptsForPiece, builtInPieces, findPiece, pieceLevels, pieces, piecesWaitingForAnalysis, putDeviceAnalysis, removeDeviceAnalysis, sectionsForPiece, setBuiltInAnalyses, setDeviceAnalyses)

{-| Everything the pages share: the user's data, the state of the instrument, the clock, and the
progress of requests to the assistant. The assistant's password is kept here, outside the data, so
that it never enters a bundle. So are the entries of the built-in pieces, their collections, and their analyses, which ship with the app.
`deviceAnalyses` are those worked out and stored on this device.

The levels of the pieces are worked out when their analyses arrive rather than when a page asks for them, since a library may hold thousands of analysed pieces.
Analyses are therefore changed only through `setBuiltInAnalyses`, `setDeviceAnalyses`, `putDeviceAnalysis`, and `removeDeviceAnalysis`, which keep the levels in step.

-}

import Assistant.Status exposing (Status)
import Bundle
import Dict exposing (Dict)
import Library.BuiltIn as BuiltIn
import Library.Collection exposing (Collection)
import Library.Piece as Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import Midi
import Progress.Attempt exposing (Attempt)
import SightReading
import SightReading.Analysis as Analysis exposing (Analysis)
import SightReading.PieceLevel as PieceLevel exposing (PieceLevel)
import SightReading.Preparation as Preparation
import Time


type alias Session =
    { data : Bundle.Data
    , midi : Midi.State
    , now : Time.Posix
    , zone : Time.Zone
    , heldKeys : List Int
    , assistantPassword : Maybe String
    , assistant : Dict String Status
    , deviceAnalyses : Dict String Analysis
    , builtIns : List BuiltIn.Entry
    , collections : List Collection
    , builtInAnalyses : Dict String Analysis
    , builtInLevels : Dict String PieceLevel
    , deviceLevels : Dict String PieceLevel
    }


{-| The analyses of every piece that has one, whether shipped with the app or worked out on this device.
-}
analyses : Session -> Dict String Analysis
analyses session =
    Preparation.combine session.builtInAnalyses session.deviceAnalyses


{-| The level of every piece whose level is known, by piece id, taken from the same analyses as `analyses`.
-}
pieceLevels : Session -> Dict String PieceLevel
pieceLevels session =
    -- Adds the few device levels to the many built-in ones, rather than the other way round, since this runs on every view of the library.
    Dict.foldl
        (\id level levels ->
            if Dict.member id session.builtInLevels then
                levels

            else
                Dict.insert id level levels
        )
        session.builtInLevels
        session.deviceLevels


{-| Replaces the analyses shipped with the built-in pieces, and works out their levels.
-}
setBuiltInAnalyses : Dict String Analysis -> Session -> Session
setBuiltInAnalyses shipped session =
    { session | builtInAnalyses = shipped, builtInLevels = levelsOf (Dict.filter (\_ analysis -> Analysis.isCurrent analysis) shipped) }


{-| Replaces the analyses worked out on this device, and works out their levels.
-}
setDeviceAnalyses : Dict String Analysis -> Session -> Session
setDeviceAnalyses onDevice session =
    { session | deviceAnalyses = onDevice, deviceLevels = levelsOf onDevice }


{-| Keeps an analysis worked out on this device, and works out its level.
-}
putDeviceAnalysis : Analysis -> Session -> Session
putDeviceAnalysis analysis session =
    { session
        | deviceAnalyses = Dict.insert analysis.pieceId analysis session.deviceAnalyses
        , deviceLevels = Dict.update analysis.pieceId (\_ -> PieceLevel.ofAnalysis analysis) session.deviceLevels
    }


removeDeviceAnalysis : String -> Session -> Session
removeDeviceAnalysis pieceId session =
    { session | deviceAnalyses = Dict.remove pieceId session.deviceAnalyses, deviceLevels = Dict.remove pieceId session.deviceLevels }


levelsOf : Dict String Analysis -> Dict String PieceLevel
levelsOf =
    Dict.foldl
        (\id analysis levels -> PieceLevel.ofAnalysis analysis |> Maybe.map (\level -> Dict.insert id level levels) |> Maybe.withDefault levels)
        Dict.empty


{-| The user's own pieces followed by the built-in pieces.
-}
pieces : Session -> List Piece
pieces session =
    session.data.pieces ++ builtInPieces session


{-| The built-in pieces, with the user's choices applied.
-}
builtInPieces : Session -> List Piece
builtInPieces session =
    BuiltIn.toPieces session.data.builtInChoices session.builtIns


{-| How many pieces have yet to be analysed for sight-reading, given the sources the user has chosen.
-}
piecesWaitingForAnalysis : Session -> Int
piecesWaitingForAnalysis session =
    let
        sources =
            session.data.sightReading |> Maybe.withDefault SightReading.default |> .sources
    in
    pieces session
        |> List.map (\piece -> { id = piece.id, isBuiltIn = Piece.isBuiltIn piece })
        |> Preparation.waitingCount sources (analyses session)


findPiece : String -> Session -> Maybe Piece
findPiece id session =
    List.filter (\piece -> piece.id == id) (pieces session) |> List.head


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
