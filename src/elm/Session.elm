module Session exposing (BuiltInIndex(..), Session, assistantStatus, attemptsForPiece, exerciseIndex, findPiece, isAnalysed, isPreparingExercises, pieceLevels, pieces, piecesWaitingForAnalysis, sectionsForPiece)

{-| Everything the pages share: the user's data, the state of the instrument, the clock, and the
progress of requests to the assistant. The assistant's password is kept here, outside the data, so
that it never enters a bundle. So are the entries of the built-in pieces, which ship with the app,
with their levels and, once sight-reading has asked for it, their exercise index.
`deviceAnalyses` are the analyses worked out and stored on this device.
`shippedLevels` lists the built-in pieces that ship analysed by the current analyser, with their levels.
-}

import Assistant.Status exposing (Status)
import Bundle
import Dict exposing (Dict)
import Library.BuiltIn as BuiltIn
import Library.Piece as Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import Midi
import Progress.Attempt exposing (Attempt)
import SightReading exposing (Sources(..))
import SightReading.ExerciseIndex as ExerciseIndex exposing (ExerciseIndex)
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)
import SightReading.PieceLevel exposing (PieceLevel)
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
    , deviceAnalyses : Dict String PieceIndex
    , builtIns : List BuiltIn.Entry
    , shippedLevels : Dict String (Maybe PieceLevel)
    , builtInIndex : BuiltInIndex
    }


{-| Where the built-in pieces' exercise index stands. It is read only when sight-reading first needs it.
When it cannot be read, the built-in pieces are analysed on the device instead.
-}
type BuiltInIndex
    = NotRead
    | Reading
    | Read ExerciseIndex
    | Unreadable


{-| Whether a piece's shipped analysis is in use, rather than one worked out on the device.
-}
isShipped : Session -> String -> Bool
isShipped session pieceId =
    case session.builtInIndex of
        Unreadable ->
            False

        _ ->
            Dict.member pieceId session.shippedLevels


{-| Whether a piece has a current analysis, shipped with the app or worked out on this device.
-}
isAnalysed : Session -> String -> Bool
isAnalysed session =
    Preparation.isAnalysed (isShipped session) session.deviceAnalyses


{-| The level of every piece whose level is known, by piece id.
-}
pieceLevels : Session -> Dict String PieceLevel
pieceLevels session =
    let
        insertKnown id level levels =
            Maybe.map (\known -> Dict.insert id known levels) level |> Maybe.withDefault levels

        shipped =
            Dict.foldl insertKnown Dict.empty session.shippedLevels
    in
    Dict.foldl
        (\id pieceIndex levels ->
            if PieceIndex.isCurrent pieceIndex && not (Dict.member id session.shippedLevels) then
                insertKnown id pieceIndex.level levels

            else
                levels
        )
        shipped
        session.deviceAnalyses


{-| The exercise index of every analysed piece: the built-in pieces' shipped index, once read, and that of the pieces analysed on this device.
-}
exerciseIndex : Session -> ExerciseIndex
exerciseIndex session =
    let
        onDevice =
            session.deviceAnalyses
                |> Dict.filter (\id pieceIndex -> PieceIndex.isCurrent pieceIndex && not (isShipped session id))
                |> Dict.values
                |> ExerciseIndex.fromPieces
    in
    case session.builtInIndex of
        Read shipped ->
            ExerciseIndex.union onDevice shipped

        _ ->
            onDevice


{-| Whether exercises cannot be chosen yet because the built-in pieces' index is still to be read.
-}
isPreparingExercises : Session -> Bool
isPreparingExercises session =
    case session.builtInIndex of
        NotRead ->
            sourcesOf session == OwnAndBuiltIn

        Reading ->
            sourcesOf session == OwnAndBuiltIn

        _ ->
            False


sourcesOf : Session -> Sources
sourcesOf session =
    session.data.sightReading |> Maybe.withDefault SightReading.default |> .sources


{-| The user's own pieces followed by the built-in pieces.
-}
pieces : Session -> List Piece
pieces session =
    session.data.pieces ++ List.map (BuiltIn.toPiece session.data.builtInChoices) session.builtIns


{-| How many pieces have yet to be analysed for sight-reading, given the sources the user has chosen.
-}
piecesWaitingForAnalysis : Session -> Int
piecesWaitingForAnalysis session =
    pieces session
        |> List.map (\piece -> { id = piece.id, isBuiltIn = Piece.isBuiltIn piece })
        |> Preparation.waitingCount (sourcesOf session) (isAnalysed session)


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
