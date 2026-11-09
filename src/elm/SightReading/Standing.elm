module SightReading.Standing exposing
    ( Standing(..)
    , standing, standings, nextToIntroduce, isLevelCheckUnlocked, levelCheckVerdict
    , countedAttempts, streak, doneToday, recentOutcomes
    )

{-| How well the user reads each pattern, and the daily progress, worked out from recorded attempts.
Only sight-read attempts count: repeats and stretch exercises are ignored.
Placement attempts count towards how well each pattern is read, but not towards the daily goal or the streak.
Patterns are named by their ids; the caller knows the catalog.

@docs Standing
@docs standing, standings, nextToIntroduce, isLevelCheckUnlocked, levelCheckVerdict
@docs countedAttempts, streak, doneToday, recentOutcomes

-}

import SightReading.Exercise exposing (Exercise)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt, Kind(..))
import Time


readWellShare : Float
readWellShare =
    0.9


recentWindow : Int
recentWindow =
    5


goodSharesNeeded : Int
goodSharesNeeded =
    3


timesMetBeforeWorkedOn : Int
timesMetBeforeWorkedOn =
    2


mostWorkedOnAtOnce : Int
mostWorkedOnAtOnce =
    2


levelCheckPassMark : Float
levelCheckPassMark =
    0.85


type Standing
    = ComingUp
    | BeingWorkedOn
    | ReadWell


{-| A pattern is coming up until it has been met in two counted attempts.
It is read well when at least three of the last five attempts containing it, including the most recent one, got 90% of its notes right.
-}
standing : String -> List Exercise -> List ExerciseAttempt -> Standing
standing patternId exercises attempts =
    let
        outcomes =
            sharesOf patternId (countedAttempts exercises attempts)
    in
    if List.length outcomes < timesMetBeforeWorkedOn then
        ComingUp

    else if isReadWell (List.map .share (List.take recentWindow outcomes)) then
        ReadWell

    else
        BeingWorkedOn


standings : List String -> List Exercise -> List ExerciseAttempt -> List ( String, Standing )
standings patternIds exercises attempts =
    List.map (\patternId -> ( patternId, standing patternId exercises attempts )) patternIds


{-| Picks the first of the level's patterns, in the given order, that is still coming up, but only while fewer than two are being worked on.
-}
nextToIntroduce : List String -> List Exercise -> List ExerciseAttempt -> Maybe String
nextToIntroduce levelPatternIds exercises attempts =
    let
        levelStandings =
            standings levelPatternIds exercises attempts

        withStanding wanted =
            List.filter (\( _, s ) -> s == wanted) levelStandings
    in
    if List.length (withStanding BeingWorkedOn) < mostWorkedOnAtOnce then
        withStanding ComingUp |> List.head |> Maybe.map Tuple.first

    else
        Nothing


{-| The level check unlocks once every one of the level's patterns is read well.
-}
isLevelCheckUnlocked : List String -> List Exercise -> List ExerciseAttempt -> Bool
isLevelCheckUnlocked levelPatternIds exercises attempts =
    not (List.isEmpty levelPatternIds)
        && List.all (\patternId -> standing patternId exercises attempts == ReadWell) levelPatternIds


{-| Judges the attempts of one level check. It passes at 85% notes and 85% timing on average.
Attempts without a timing score are left out of the mean timing; with no timing score at all, the check fails.
`fellShort` lists, sorted, the patterns whose notes were less than 85% right across the attempts.
-}
levelCheckVerdict : List ExerciseAttempt -> { passed : Bool, fellShort : List String }
levelCheckVerdict attempts =
    { passed =
        not (List.isEmpty attempts)
            && (mean (List.map .notes attempts) >= levelCheckPassMark)
            && (mean (List.filterMap .timing attempts) >= levelCheckPassMark)
    , fellShort =
        attempts
            |> List.concatMap .patternResults
            |> List.map .patternId
            |> unique
            |> List.filter (\patternId -> summedShare patternId attempts < levelCheckPassMark)
            |> List.sort
    }


{-| Pairs each attempt that counts towards standing with its exercise, most recent first.
Attempts whose exercise is not given are left out.
-}
countedAttempts : List Exercise -> List ExerciseAttempt -> List ( Exercise, ExerciseAttempt )
countedAttempts exercises attempts =
    attempts
        |> List.filter isCounted
        |> List.filterMap (\attempt -> findExercise attempt.exerciseId exercises |> Maybe.map (\exercise -> ( exercise, attempt )))
        |> List.sortBy (\( _, attempt ) -> negate (Time.posixToMillis attempt.startedAt))


{-| Counts the consecutive local days, ending today or yesterday, on each of which the daily goal of attempts was reached.
-}
streak : Time.Zone -> Time.Posix -> Int -> List ExerciseAttempt -> Int
streak zone now dailyGoal attempts =
    let
        dayKeys =
            attempts |> List.filter countsForDailyGoal |> List.map (.startedAt >> dayKey zone)

        isGoalReached time =
            List.length (List.filter ((==) (dayKey zone time)) dayKeys) >= max 1 dailyGoal
    in
    if isGoalReached now then
        countDaysBack zone isGoalReached now

    else
        countDaysBack zone isGoalReached (previousDay zone now)


{-| The attempts started on the local day of the given time that count towards the daily goal.
-}
doneToday : Time.Zone -> Time.Posix -> List ExerciseAttempt -> List ExerciseAttempt
doneToday zone now attempts =
    List.filter (\attempt -> countsForDailyGoal attempt && dayKey zone attempt.startedAt == dayKey zone now) attempts


{-| The last `n` counted attempts containing the pattern, most recent first, each with the share of the pattern's notes played correctly.
-}
recentOutcomes : String -> Int -> List Exercise -> List ExerciseAttempt -> List { attempt : ExerciseAttempt, share : Float }
recentOutcomes patternId n exercises attempts =
    countedAttempts exercises attempts
        |> sharesOf patternId
        |> List.take n


isReadWell : List Float -> Bool
isReadWell recentShares =
    case recentShares of
        latest :: _ ->
            (latest >= readWellShare)
                && (List.length (List.filter (\share -> share >= readWellShare) recentShares) >= goodSharesNeeded)

        [] ->
            False


sharesOf : String -> List ( Exercise, ExerciseAttempt ) -> List { attempt : ExerciseAttempt, share : Float }
sharesOf patternId pairs =
    List.filterMap
        (\( _, attempt ) -> patternShare patternId attempt |> Maybe.map (\share -> { attempt = attempt, share = share }))
        pairs


patternShare : String -> ExerciseAttempt -> Maybe Float
patternShare patternId attempt =
    attempt.patternResults
        |> List.filter (\result -> result.patternId == patternId && result.total > 0)
        |> List.head
        |> Maybe.map (\result -> toFloat result.correct / toFloat result.total)


summedShare : String -> List ExerciseAttempt -> Float
summedShare patternId attempts =
    let
        results =
            attempts |> List.concatMap .patternResults |> List.filter (\result -> result.patternId == patternId)

        total =
            List.sum (List.map .total results)
    in
    if total > 0 then
        toFloat (List.sum (List.map .correct results)) / toFloat total

    else
        1


isCounted : ExerciseAttempt -> Bool
isCounted attempt =
    List.member attempt.kind [ Daily, Extra, Placement, LevelCheck ]


countsForDailyGoal : ExerciseAttempt -> Bool
countsForDailyGoal attempt =
    List.member attempt.kind [ Daily, Extra, LevelCheck ]


findExercise : String -> List Exercise -> Maybe Exercise
findExercise exerciseId exercises =
    List.head (List.filter (\exercise -> exercise.id == exerciseId) exercises)


countDaysBack : Time.Zone -> (Time.Posix -> Bool) -> Time.Posix -> Int
countDaysBack zone isGoalReached time =
    if isGoalReached time then
        1 + countDaysBack zone isGoalReached (previousDay zone time)

    else
        0


{-| Steps back twelve hours at a time until the local day changes, so that days made longer or shorter by daylight saving time are neither skipped nor repeated.
-}
previousDay : Time.Zone -> Time.Posix -> Time.Posix
previousDay zone time =
    let
        earlier =
            Time.millisToPosix (Time.posixToMillis time - halfDayMillis)
    in
    if dayKey zone earlier == dayKey zone time then
        previousDay zone earlier

    else
        earlier


halfDayMillis : Int
halfDayMillis =
    12 * 60 * 60 * 1000


dayKey : Time.Zone -> Time.Posix -> ( Int, Int, Int )
dayKey zone time =
    ( Time.toYear zone time, monthNumber (Time.toMonth zone time), Time.toDay zone time )


monthNumber : Time.Month -> Int
monthNumber month =
    case month of
        Time.Jan ->
            1

        Time.Feb ->
            2

        Time.Mar ->
            3

        Time.Apr ->
            4

        Time.May ->
            5

        Time.Jun ->
            6

        Time.Jul ->
            7

        Time.Aug ->
            8

        Time.Sep ->
            9

        Time.Oct ->
            10

        Time.Nov ->
            11

        Time.Dec ->
            12


mean : List Float -> Float
mean values =
    List.sum values / toFloat (max 1 (List.length values))


unique : List String -> List String
unique values =
    List.foldr
        (\value kept ->
            if List.member value kept then
                kept

            else
                value :: kept
        )
        []
        values
