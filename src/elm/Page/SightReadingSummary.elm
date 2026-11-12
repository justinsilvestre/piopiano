module Page.SightReadingSummary exposing
    ( Day, calendar, DayMark(..), dayMark
    , Scores, meanScores
    , Entry, recentEntries
    , Chip(..), chipOf
    , sourceParts, sourceText, adaptationText, outcomesSentence, preparingSentence
    )

{-| What the sight-reading home shows, worked out from the recorded exercises and attempts.

@docs Day, calendar, DayMark, dayMark
@docs Scores, meanScores
@docs Entry, recentEntries
@docs Chip, chipOf
@docs sourceParts, sourceText, adaptationText, outcomesSentence, preparingSentence

-}

import Calendar
import Dict
import Library.Piece exposing (Piece)
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import SightReading.Exercise as Exercise exposing (Adaptation(..), Exercise)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt)
import SightReading.Pattern as Pattern
import SightReading.Standing as Standing exposing (Standing(..))
import Time
import Ui.Format as Format


calendarWeekCount : Int
calendarWeekCount =
    5


mostRecentEntries : Int
mostRecentEntries =
    20


{-| A day of the history calendar, with how many of the exercises read on it count towards the daily goal.
-}
type alias Day =
    { day : Calendar.Day
    , done : Int
    }


{-| The last five weeks, each from Monday to Sunday and the earliest first, ending with the week that contains today.
-}
calendar : Time.Zone -> Time.Posix -> List ExerciseAttempt -> List (List Day)
calendar zone now attempts =
    let
        doneByDay =
            attempts
                |> List.filter Standing.countsForDailyGoal
                |> List.foldl (\attempt -> Dict.update (Calendar.dayKey zone attempt.startedAt) (Maybe.withDefault 0 >> (+) 1 >> Just)) Dict.empty
    in
    Calendar.weeks calendarWeekCount (Calendar.dayKey zone now)
        |> List.map (List.map (\day -> { day = day, done = Dict.get day doneByDay |> Maybe.withDefault 0 }))


{-| What the history calendar shows for a day.
-}
type DayMark
    = Upcoming
    | NoExercises
    | SetStarted
    | SetCompleted


{-| The mark of a day, given today and the daily goal.
A set is completed once the day's exercises reach the daily goal, and started with fewer.
-}
dayMark : Calendar.Day -> Int -> Day -> DayMark
dayMark today dailyGoal { day, done } =
    if Calendar.dayNumber day > Calendar.dayNumber today then
        Upcoming

    else if done >= max 1 dailyGoal then
        SetCompleted

    else if done > 0 then
        SetStarted

    else
        NoExercises


type alias Scores =
    { notes : Float
    , timing : Maybe Float
    , flow : Float
    }


{-| The mean notes, timing, and flow scores of some attempts, or `Nothing` when there are none.
The mean timing leaves out attempts without a timing score, and is `Nothing` when no attempt has one.
-}
meanScores : List ExerciseAttempt -> Maybe Scores
meanScores attempts =
    if List.isEmpty attempts then
        Nothing

    else
        Just { notes = mean .notes attempts, timing = meanTiming attempts, flow = mean .flow attempts }


mean : (ExerciseAttempt -> Float) -> List ExerciseAttempt -> Float
mean score attempts =
    List.sum (List.map score attempts) / toFloat (List.length attempts)


meanTiming : List ExerciseAttempt -> Maybe Float
meanTiming attempts =
    case List.filterMap .timing attempts of
        [] ->
            Nothing

        timings ->
            Just (List.sum timings / toFloat (List.length timings))


type alias Entry =
    { exercise : Exercise
    , attempt : ExerciseAttempt
    }


{-| The twenty most recent attempts, most recent first, each with its exercise. Attempts whose exercise is missing are left out.
-}
recentEntries : List Exercise -> List ExerciseAttempt -> List Entry
recentEntries exercises attempts =
    attempts
        |> List.sortBy (.startedAt >> Time.posixToMillis >> negate)
        |> List.filterMap (\attempt -> findExercise attempt.exerciseId exercises |> Maybe.map (\exercise -> { exercise = exercise, attempt = attempt }))
        |> List.take mostRecentEntries


findExercise : String -> List Exercise -> Maybe Exercise
findExercise id exercises =
    List.filter (\exercise -> exercise.id == id) exercises |> List.head


{-| Where an exercise comes from, in parts: the piece's title, its composer, and the measures, such as "measures 5–8".
Measures are counted from 1.
The measures named are those the learner sees, so a written pickup that holds only rests and was left out of the excerpt is not counted.
The title of a piece that is no longer in the library is "Deleted piece".
-}
sourceParts : List Piece -> Exercise -> { title : String, composer : String, measures : String }
sourceParts pieces exercise =
    let
        measures =
            "measures " ++ String.fromInt (exercise.firstMeasure + 1 + Exercise.measuresDropped exercise) ++ "–" ++ String.fromInt (exercise.lastMeasure + 1)
    in
    case List.filter (\piece -> piece.id == exercise.pieceId) pieces of
        piece :: _ ->
            { title = piece.title, composer = piece.composer, measures = measures }

        [] ->
            { title = "Deleted piece", composer = "", measures = measures }


{-| Where an exercise comes from in one line, such as "Clementi, Sonatina, measures 5–8".
-}
sourceText : List Piece -> Exercise -> String
sourceText pieces exercise =
    let
        { title, composer, measures } =
            sourceParts pieces exercise
    in
    String.join ", " (List.filter (not << String.isEmpty) [ composer, title, measures ])


{-| An adaptation of an exercise with the given pattern ids in words, such as "transposed from G minor" or "right hand only".
A transposition keeps the mode, so the source key is named in the mode of the exercise's key pattern, or as major when it has none.
-}
adaptationText : List String -> Adaptation -> String
adaptationText patternIds adaptation =
    case adaptation of
        Transposed { semitones, targetFifths } ->
            "transposed from " ++ Key.name (Key.fromSignature (modeOf patternIds) (sourceFifths semitones targetFifths))

        OneHand hand ->
            handName hand ++ " only"

        OctaveShift hand octaves ->
            handName hand ++ " moved " ++ octaveShiftText octaves

        ThinnedChords ->
            "chords thinned to their outer notes"

        OrnamentsRemoved ->
            "ornaments removed"

        Augmented ->
            "note values doubled"

        TopVoiceOnly ->
            "right hand's top line only"


modeOf : List String -> Mode
modeOf patternIds =
    List.filterMap Pattern.keyOfPattern patternIds |> List.head |> Maybe.map Tuple.second |> Maybe.withDefault Major


{-| Moving music up by a semitone adds seven sharps to its key signature, counted around the circle of twelve keys.
-}
sourceFifths : Int -> Int -> Int
sourceFifths semitones targetFifths =
    let
        wrapped =
            modBy 12 (targetFifths - 7 * semitones)
    in
    if wrapped > 6 then
        wrapped - 12

    else
        wrapped


handName : Hand -> String
handName hand =
    case hand of
        RightHand ->
            "right hand"

        LeftHand ->
            "left hand"


octaveShiftText : Int -> String
octaveShiftText octaves =
    let
        direction =
            if octaves > 0 then
                "up"

            else
                "down"
    in
    if abs octaves == 1 then
        direction ++ " an octave"

    else
        direction ++ " " ++ String.fromInt (abs octaves) ++ " octaves"


{-| What the chip of one of the level's patterns shows.
-}
type Chip
    = ShowsStanding Standing
    | NotAvailableYet


{-| A pattern still coming up is not available yet when too few excerpts of the available pieces contain it for it to be introduced.
`isInReach` says whether enough excerpts contain it.
-}
chipOf : Bool -> Standing -> Chip
chipOf isInReach standing =
    if standing == ComingUp && not isInReach then
        NotAvailableYet

    else
        ShowsStanding standing


{-| One sentence on how the user read a pattern, given the shares of its notes played right in their recent exercises with it.
-}
outcomesSentence : List Float -> String
outcomesSentence shares =
    case shares of
        [] ->
            "You have not met this pattern in an exercise yet."

        [ share ] ->
            "In your one exercise with this pattern, you played " ++ Format.percent share ++ " of its notes right."

        _ ->
            "In your last "
                ++ String.fromInt (List.length shares)
                ++ " exercises with this pattern, you played "
                ++ Format.percent (List.sum shares / toFloat (List.length shares))
                ++ " of its notes right on average."


{-| Tells the user that exercises are still being prepared, and how many pieces have yet to be looked through.
-}
preparingSentence : Int -> String
preparingSentence waitingCount =
    "Still preparing exercises: "
        ++ (if waitingCount == 1 then
                "1 piece"

            else
                String.fromInt waitingCount ++ " pieces"
           )
        ++ " left to look through."
