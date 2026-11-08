module SightReading.Outcome exposing (afterLevelCheck, afterPlacement, attemptKind, patternResults)

{-| What a finished sight-reading exercise amounts to: how each pattern in it was read,
the kind of attempt to record, and what a completed level check decides.
-}

import Array
import Play.Engine exposing (NoteResult)
import Score.Step exposing (Step)
import SightReading exposing (SightReading)
import SightReading.ExerciseAttempt as Attempt exposing (ExerciseAttempt, Kind, PatternResult)
import SightReading.Level as Level
import SightReading.Pattern as Pattern
import SightReading.Request as Request exposing (Request)
import SightReading.Select as Select exposing (Role)
import SightReading.Standing as Standing
import Time


{-| How many of each pattern's notes were played right, given the excerpt's steps and the per-note results of a run over them.
Results name steps by their position among the steps. Patterns that cover none of the scored notes are left out.
-}
patternResults : List Step -> List String -> List NoteResult -> List PatternResult
patternResults steps patternIds perNote =
    let
        stepIndexes =
            Array.fromList (List.map .index steps)

        located =
            List.filterMap (\result -> Array.get result.stepIndex stepIndexes |> Maybe.map (\index -> ( ( index, result.midi ), result.correct ))) perNote
    in
    List.filterMap (resultFor steps located) patternIds


resultFor : List Step -> List ( ( Int, Int ), Bool ) -> String -> Maybe PatternResult
resultFor steps located patternId =
    let
        covered =
            Pattern.covers patternId steps |> List.map (\ref -> ( ref.stepIndex, ref.midi ))

        judged =
            List.filter (\( key, _ ) -> List.member key covered) located
    in
    if List.isEmpty judged then
        Nothing

    else
        Just { patternId = patternId, correct = List.length (List.filter Tuple.second judged), total = List.length judged }


{-| The kind of attempt a newly chosen exercise is recorded as, given what the user asked for and the exercise's part in the set.
An exercise read again is always recorded as a `Repeat`.
-}
attemptKind : Request -> Role -> Kind
attemptKind request role =
    case ( request, role ) of
        ( Request.LevelCheck, _ ) ->
            Attempt.LevelCheck

        ( Request.Placement, _ ) ->
            Attempt.Placement

        ( _, Select.Check ) ->
            Attempt.LevelCheck

        ( _, Select.Stretch _ ) ->
            Attempt.Stretch

        ( Request.DailySet, _ ) ->
            Attempt.Daily

        ( Request.RepeatExercise _, _ ) ->
            Attempt.Repeat

        ( Request.ViewAttempt _, _ ) ->
            Attempt.Repeat

        _ ->
            Attempt.Extra


{-| The verdict on a completed level check and, when it passed, the options with the level raised by one, as of the given time.
-}
afterLevelCheck : Time.Posix -> SightReading -> List ExerciseAttempt -> { passed : Bool, fellShort : List String, raised : Maybe SightReading }
afterLevelCheck now sightReading attempts =
    let
        verdict =
            Standing.levelCheckVerdict attempts
    in
    { passed = verdict.passed
    , fellShort = verdict.fellShort
    , raised =
        if verdict.passed then
            Just { sightReading | level = min Level.count (sightReading.level + 1), levelSetAt = now }

        else
            Nothing
    }


{-| The options with the level the placement ended at, as of the given time.
-}
afterPlacement : Time.Posix -> Int -> SightReading -> SightReading
afterPlacement now level sightReading =
    { sightReading | level = level, levelSetAt = now }
