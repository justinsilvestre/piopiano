module Session exposing (BuiltInIndex(..), Session, assistantStatus, attemptsForPiece, builtInPieces, exerciseIndex, findPiece, isAnalysed, isPreparingExercises, ownPiecesWaitingForAnalysis, pieceGrades, pieces, piecesWaitingForAnalysis, practiceDays, putDeviceAnalysis, removeDeviceAnalysis, sectionsForPiece, setDeviceAnalyses, setShippedGrades)

{-| Everything the pages share: the user's data, the state of the instrument, the clock, and the
progress of requests to the assistant. The assistant's password is kept here, outside the data, so
that it never enters a bundle. So are the entries of the built-in pieces, their collections, their grades,
and, once sight-reading has asked for it, their exercise index, all of which ship with the app.
`deviceAnalyses` are the analyses worked out and stored on this device.
`shippedAnalysed` lists the built-in pieces that ship analysed by the current analyser.

The grades of the pieces are kept rather than worked out when a page asks for them, since a library may hold thousands of analysed pieces.
Analyses and shipped grades are therefore changed only through `setShippedGrades`, `setDeviceAnalyses`, `putDeviceAnalysis`, and `removeDeviceAnalysis`,
which keep the grades in step.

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
import Progress.PracticeDays as PracticeDays exposing (PracticeDays)
import Set exposing (Set)
import SightReading exposing (Sources(..))
import SightReading.ExerciseIndex as ExerciseIndex exposing (ExerciseIndex)
import SightReading.PieceGrade exposing (PieceGrade)
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)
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
    , collections : List Collection
    , shippedAnalysed : Set String
    , builtInIndex : BuiltInIndex
    , builtInGrades : Dict String PieceGrade
    , deviceGrades : Dict String PieceGrade
    }


{-| Where the built-in pieces' exercise index stands. It is read only when sight-reading first needs it.
When it cannot be read, the built-in pieces are analysed on the device instead.
-}
type BuiltInIndex
    = NotRead
    | Reading
    | Read ExerciseIndex
    | Unreadable


{-| The days on which the user practiced, from the recorded attempts.
-}
practiceDays : Session -> PracticeDays
practiceDays session =
    { sightReading =
        session.data.sightReading
            |> Maybe.map (\sightReading -> PracticeDays.sightReadingDays session.zone sightReading.dailyGoal session.data.exerciseAttempts)
            |> Maybe.withDefault Set.empty
    , playing = PracticeDays.playingDays session.zone session.data.attempts session.data.scaleAttempts
    }


{-| The grade of every piece whose grade is known, by piece id.
-}
pieceGrades : Session -> Dict String PieceGrade
pieceGrades session =
    -- Adds the few device grades to the many built-in ones, rather than the other way round, since this runs on every view of the library.
    Dict.foldl
        (\id grade grades ->
            if Dict.member id session.builtInGrades then
                grades

            else
                Dict.insert id grade grades
        )
        session.builtInGrades
        session.deviceGrades


{-| Takes the grades shipped with the built-in pieces, by piece id; a piece listed with no grade has no candidate excerpts.
-}
setShippedGrades : Dict String (Maybe PieceGrade) -> Session -> Session
setShippedGrades shipped session =
    { session
        | shippedAnalysed = Set.fromList (Dict.keys shipped)
        , builtInGrades = Dict.foldl (\id grade grades -> Maybe.map (\known -> Dict.insert id known grades) grade |> Maybe.withDefault grades) Dict.empty shipped
    }


{-| Replaces the analyses worked out on this device, and keeps their grades.
-}
setDeviceAnalyses : Dict String PieceIndex -> Session -> Session
setDeviceAnalyses onDevice session =
    { session | deviceAnalyses = onDevice, deviceGrades = Dict.foldl insertGrade Dict.empty onDevice }


{-| Keeps an analysis worked out on this device, and its grade.
-}
putDeviceAnalysis : PieceIndex -> Session -> Session
putDeviceAnalysis pieceIndex session =
    { session
        | deviceAnalyses = Dict.insert pieceIndex.pieceId pieceIndex session.deviceAnalyses
        , deviceGrades = insertGrade pieceIndex.pieceId pieceIndex (Dict.remove pieceIndex.pieceId session.deviceGrades)
    }


removeDeviceAnalysis : String -> Session -> Session
removeDeviceAnalysis pieceId session =
    { session | deviceAnalyses = Dict.remove pieceId session.deviceAnalyses, deviceGrades = Dict.remove pieceId session.deviceGrades }


insertGrade : String -> PieceIndex -> Dict String PieceGrade -> Dict String PieceGrade
insertGrade id pieceIndex grades =
    case ( pieceIndex.grade, PieceIndex.isCurrent pieceIndex ) of
        ( Just grade, True ) ->
            Dict.insert id grade grades

        _ ->
            grades


{-| Whether a piece's shipped analysis is in use, rather than one worked out on the device.
-}
isShipped : Session -> String -> Bool
isShipped session pieceId =
    case session.builtInIndex of
        Unreadable ->
            False

        _ ->
            Set.member pieceId session.shippedAnalysed


{-| Whether a piece has a current analysis, shipped with the app or worked out on this device.
-}
isAnalysed : Session -> String -> Bool
isAnalysed session =
    Preparation.isAnalysed (isShipped session) session.deviceAnalyses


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
    pieces session
        |> List.map (\piece -> { id = piece.id, isBuiltIn = Piece.isBuiltIn piece })
        |> Preparation.waitingCount (sourcesOf session) (isAnalysed session)


{-| The user's own pieces that have no current analysis, in library order.
-}
ownPiecesWaitingForAnalysis : Session -> List Piece
ownPiecesWaitingForAnalysis session =
    List.filter (\piece -> not (isAnalysed session piece.id)) session.data.pieces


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
