module Progress.PracticeDays exposing (PracticeDays, hasAny, kindsOn, playingDays, sightReadingDays, streak)

{-| The local days on which the user practiced, for the practice calendar and the streak.
There are two kinds of practice: sight-reading, which counts on a day only when that day's daily goal was met, and playing, which is any piece or scale attempt.
-}

import Calendar exposing (Day, dayKey)
import Dict
import Progress.Attempt
import Scales.Attempt
import Set exposing (Set)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt)
import SightReading.Standing exposing (countsForDailyGoal)
import Time


type alias PracticeDays =
    { sightReading : Set Day
    , playing : Set Day
    }


{-| The days on which the daily goal of sight-reading attempts was met.
-}
sightReadingDays : Time.Zone -> Int -> List ExerciseAttempt -> Set Day
sightReadingDays zone dailyGoal attempts =
    attempts
        |> List.filter countsForDailyGoal
        |> List.foldl (\attempt counts -> Dict.update (dayKey zone attempt.startedAt) (Maybe.withDefault 0 >> (+) 1 >> Just) counts) Dict.empty
        |> Dict.filter (\_ count -> count >= max 1 dailyGoal)
        |> Dict.keys
        |> Set.fromList


playingDays : Time.Zone -> List Progress.Attempt.Attempt -> List Scales.Attempt.Attempt -> Set Day
playingDays zone pieceAttempts scaleAttempts =
    List.map .startedAt pieceAttempts
        ++ List.map .startedAt scaleAttempts
        |> List.map (dayKey zone)
        |> Set.fromList


kindsOn : Day -> PracticeDays -> { sightReading : Bool, playing : Bool }
kindsOn day practiceDays =
    { sightReading = Set.member day practiceDays.sightReading
    , playing = Set.member day practiceDays.playing
    }


hasAny : PracticeDays -> Bool
hasAny practiceDays =
    not (Set.isEmpty practiceDays.sightReading && Set.isEmpty practiceDays.playing)


{-| Counts days with either kind of practice. `current` is the run of consecutive days ending today, or yesterday when today has no practice yet; `best` is the longest run ever.
-}
streak : Day -> PracticeDays -> { current : Int, best : Int, practicedToday : Bool }
streak today practiceDays =
    let
        dayNumbers =
            Set.union practiceDays.sightReading practiceDays.playing |> Set.map Calendar.dayNumber

        todayNumber =
            Calendar.dayNumber today

        practicedToday =
            Set.member todayNumber dayNumbers

        current =
            if practicedToday then
                runEndingOn todayNumber dayNumbers

            else
                runEndingOn (todayNumber - 1) dayNumbers
    in
    { current = current
    , best = longestRun (Set.toList dayNumbers)
    , practicedToday = practicedToday
    }


runEndingOn : Int -> Set Int -> Int
runEndingOn dayNumber dayNumbers =
    if Set.member dayNumber dayNumbers then
        1 + runEndingOn (dayNumber - 1) dayNumbers

    else
        0


{-| The length of the longest run of consecutive numbers in an ascending list without repeats.
-}
longestRun : List Int -> Int
longestRun ascending =
    List.foldl
        (\number { previous, run, longest } ->
            let
                nextRun =
                    if previous == Just (number - 1) then
                        run + 1

                    else
                        1
            in
            { previous = Just number, run = nextRun, longest = max longest nextRun }
        )
        { previous = Nothing, run = 0, longest = 0 }
        ascending
        |> .longest
