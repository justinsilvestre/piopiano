module SightReading.Part.EighthRuns exposing (EighthRuns, Run, Segment, add, hasInFours, hasInPairs, ofStrikes, start)

{-| What finding the eighth-note patterns needs from one hand's part of a measure, and from a run of such parts,
with the result that `SightReading.DetectEighthRuns` gives for all their steps.
-}

import Score.Notation exposing (NoteValue(..))
import SightReading.DetectEighthRuns as DetectEighthRuns exposing (Strike)
import SightReading.DetectRhythm as DetectRhythm


{-| The hand's runs of eighth notes inside the measure, in order;
whether the last run ends on the measure's last strike, so that the next measure may carry it on;
whether the hand strikes in the measure at all;
and whether it strikes an eighth note that no run can hold, such as a tied one.
-}
type alias EighthRuns =
    { runs : List Segment
    , endsInRun : Bool
    , strikes : Bool
    , hasOtherEighth : Bool
    }


{-| A run inside one measure, as its number of strikes and its first and last strikes.
-}
type alias Segment =
    { length : Int
    , first : Strike
    , last : Strike
    }


ofStrikes : List Strike -> EighthRuns
ofStrikes strikes =
    let
        runs =
            DetectEighthRuns.runsOf strikes |> List.filterMap segmentOf
    in
    { runs = runs
    , endsInRun = Maybe.map2 (\run ( step, _ ) -> (Tuple.first run.last).index == step.index) (List.reverse runs |> List.head) (List.reverse strikes |> List.head) |> Maybe.withDefault False
    , strikes = not (List.isEmpty strikes)
    , hasOtherEighth = List.any (\( step, notes ) -> List.any (\note -> DetectRhythm.hasValue Eighth 0 { step = step, note = note } && not (DetectEighthRuns.isPlainEighth step note)) notes) strikes
    }


segmentOf : List Strike -> Maybe Segment
segmentOf run =
    Maybe.map2 (Segment (List.length run)) (List.head run) (List.reverse run |> List.head)


{-| What the measures so far hold: whether a finished run of each kind is found, and the run that the last measure ends on, which the next may carry on.
-}
type alias Run =
    { inPairs : Bool
    , inFours : Bool
    , open : Maybe { length : Int, last : Strike }
    }


start : Run
start =
    { inPairs = False, inFours = False, open = Nothing }


{-| Adds the hand's part of the next measure to a run.
-}
add : EighthRuns -> Run -> Run
add part run =
    let
        joined =
            case ( run.open, part.runs ) of
                ( Just open, first :: rest ) ->
                    if DetectEighthRuns.isRightAfter open.last first.first then
                        { run | open = Nothing } |> withSegments ({ first | length = open.length + first.length } :: rest)

                    else
                        closeOpen run |> withSegments part.runs

                _ ->
                    if part.strikes then
                        closeOpen run |> withSegments part.runs

                    else
                        run
    in
    { joined | inPairs = joined.inPairs || part.hasOtherEighth }
        |> (\after ->
                if part.endsInRun || not part.strikes then
                    after

                else
                    closeOpen after
           )


{-| Judges every segment but the last as finished, and leaves the last open.
-}
withSegments : List Segment -> Run -> Run
withSegments segments run =
    case List.reverse segments of
        last :: earlier ->
            List.foldl (\segment -> judge segment.length) run earlier |> (\judged -> { judged | open = Just { length = last.length, last = last.last } })

        [] ->
            run


closeOpen : Run -> Run
closeOpen run =
    case run.open of
        Just open ->
            judge open.length { run | open = Nothing }

        Nothing ->
            run


judge : Int -> Run -> Run
judge length run =
    if length >= DetectEighthRuns.minimumRun then
        { run | inFours = True }

    else
        { run | inPairs = True }


hasInFours : Run -> Bool
hasInFours run =
    run.inFours || (Maybe.map (\open -> open.length >= DetectEighthRuns.minimumRun) run.open |> Maybe.withDefault False)


hasInPairs : Run -> Bool
hasInPairs run =
    run.inPairs || (Maybe.map (\open -> open.length < DetectEighthRuns.minimumRun) run.open |> Maybe.withDefault False)
