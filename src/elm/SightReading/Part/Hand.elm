module SightReading.Part.Hand exposing (HandPart, Held, Leaps, Line, ofSteps)

{-| What measuring one hand's part needs from the music of one measure. `SightReading.Part.HandFit` combines these into a hand's measurements.
The steps of each part are a written measure's, in time order.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Note, Step)
import SightReading.DetectPitch as DetectPitch
import SightReading.Fingerprint as Fingerprint exposing (Print)
import SightReading.HandTexture as HandTexture
import SightReading.Melody as Melody
import SightReading.Part.Busiest as Busiest exposing (Busiest)
import SightReading.Part.Pitches as Pitches exposing (Pitches)
import SightReading.PhraseEdges as PhraseEdges exposing (Strike)


{-| `range` covers every note of the hand, tied ones too, and `outers` are the lowest and highest notes of each strike, for leaps.
`content` is a number for what the hand strikes and when, to find measures that repeat, and `figure` one for the figure it plays; each is nothing when the hand strikes nothing.
`aloneTimes` and `freeTimes` are the times of the strikes that count as alone, and as not holding a note, when nothing sounds into the measure from before.
`end` is when the hand's last note ends, or -1. `spans` are where each of its notes starts and ends, in order.
`lastRunStart` is where the last run of strikes starts when nothing sounds into the measure, and `strikeEnd` where the strikes' sound ends.
`nextFirst` is the hand's first strike if it falls on the downbeat, which a part before this measure may lead into.
`held` counts the notes the hand holds down together, and `lastBass` is the lowest note of the last step at which the hand sounds notes, tied ones too.
-}
type alias HandPart =
    { measureStart : Float
    , range : Maybe ( Int, Int )
    , leaps : Leaps
    , struck : Int
    , legerLines : Int
    , isInUsualClef : Bool
    , pitches : Pitches
    , content : Maybe Int
    , busiest : Busiest
    , shortestValue : Maybe Float
    , strikes : Int
    , alone : Int
    , aloneTimes : List Float
    , holding : Int
    , freeTimes : List Float
    , end : Float
    , spans : List ( Float, Float )
    , soundsOnDownbeat : Bool
    , lastStruck : Maybe (List Int)
    , line : Line
    , figure : Maybe Int
    , firstStrikes : List Strike
    , lastStrikes : List Strike
    , lastRunStart : Maybe Float
    , strikeEnd : Float
    , fillsAlone : Bool
    , fillsAny : Bool
    , nextFirst : Maybe Strike
    , print : Print
    , held : Held
    , lastBass : Maybe Int
    }


{-| The largest move between consecutive strikes inside the measure, and the outer notes of its first and last strikes.
-}
type alias Leaps =
    { inside : Int
    , first : Maybe ( Int, Int )
    , last : Maybe ( Int, Int )
    }


{-| The notes along the hand's line, with repeated notes merged: the first and last, how many moves there are, and how many of them go by step.
-}
type alias Line =
    { first : Maybe Int
    , last : Maybe Int
    , moves : Int
    , steps : Int
    }


{-| The notes the hand holds down at each step, counting only notes struck in the measure, with the step's time;
the most of them at once; and the ends of the notes that may still sound in a later measure.
-}
type alias Held =
    { counts : List ( Float, Int )
    , most : Int
    , overhang : List Float
    }


tolerance : Float
tolerance =
    1.0e-6


ofSteps : Hand -> List Step -> HandPart
ofSteps hand steps =
    let
        own =
            List.map (\step -> { step | notes = List.filter (.hand >> (==) hand) step.notes }) steps

        strikes =
            List.filterMap (PhraseEdges.strikeAt hand) steps

        struckNotes =
            List.concatMap struckIn own

        alone =
            List.foldl (tallyAlone hand) { alone = 0, strikes = 0, otherUntil = -1, times = [] } steps

        holding =
            List.foldl (tallyHolding hand) { count = 0, heldUntil = -1, times = [] } steps
    in
    { measureStart = List.head steps |> Maybe.map .measureStart |> Maybe.withDefault 0
    , range = rangeOf (List.concatMap .notes own |> List.map .midi)
    , leaps = leapsOf (List.filterMap (struckIn >> List.map .midi >> rangeOf) own)
    , struck = List.length struckNotes
    , legerLines = DetectPitch.mostLegerLines own
    , isInUsualClef = List.all (isInUsualClef hand) steps
    , pitches = Pitches.fromList (List.map .midi struckNotes)
    , content = List.concatMap (\step -> List.concatMap (\note -> [ ticks (step.timestamp - step.measureStart), note.midi, ticks note.durationWholeNotes ]) (struckIn step)) own |> hashOf
    , busiest = Busiest.ofTimes (List.filter (not << List.isEmpty << struckIn) own |> List.map .timestamp)
    , shortestValue = HandTexture.shortestOf struckNotes
    , strikes = alone.strikes
    , alone = alone.alone
    , aloneTimes = List.reverse alone.times
    , holding = holding.count
    , freeTimes = List.reverse holding.times
    , end = holding.heldUntil
    , spans = List.concatMap (\step -> List.map (\note -> ( step.timestamp, step.timestamp + note.durationWholeNotes )) step.notes) own
    , soundsOnDownbeat = List.head own |> Maybe.map (\step -> abs (step.timestamp - step.measureStart) < tolerance && not (List.isEmpty step.notes)) |> Maybe.withDefault False
    , lastStruck = List.reverse own |> List.Extra.findMap (struckIn >> List.map .midi >> nonEmpty)
    , line = lineOf (List.filterMap (Melody.outerMidi hand) steps)
    , figure = Melody.figureOf hand steps |> List.concatMap (\( a, b, c ) -> [ a, b, c ]) |> hashOf
    , firstStrikes = List.take 2 strikes
    , lastStrikes = List.take 2 (List.reverse strikes)
    , lastRunStart = lastRunStartOf strikes
    , strikeEnd = List.foldl (.end >> max) -(1 / 0) strikes
    , fillsAlone =
        case strikes of
            [ only ] ->
                PhraseEdges.fillsMeasure only

            _ ->
                False
    , fillsAny = List.any PhraseEdges.fillsMeasure strikes
    , nextFirst = PhraseEdges.firstStrikeOn hand steps
    , print = Fingerprint.ofMeasure own
    , held = heldOf hand steps
    , lastBass = List.reverse own |> List.Extra.findMap (.notes >> List.map .midi >> List.minimum)
    }


{-| A number made from some numbers, which other numbers are unlikely to give, or nothing when there are none.
-}
hashOf : List Int -> Maybe Int
hashOf values =
    if List.isEmpty values then
        Nothing

    else
        Just (List.foldl (\value hash -> modBy 2147483647 (hash * 31 + value)) 17 values)


ticks : Float -> Int
ticks wholeNotes =
    round (wholeNotes * 192)


struckIn : Step -> List Note
struckIn step =
    List.filter (not << .tiedFromPrevious) step.notes


rangeOf : List Int -> Maybe ( Int, Int )
rangeOf midis =
    Maybe.map2 Tuple.pair (List.minimum midis) (List.maximum midis)


nonEmpty : List a -> Maybe (List a)
nonEmpty items =
    if List.isEmpty items then
        Nothing

    else
        Just items


leapsOf : List ( Int, Int ) -> Leaps
leapsOf outers =
    { inside = List.map2 leapBetween outers (List.drop 1 outers) |> List.maximum |> Maybe.withDefault 0
    , first = List.head outers
    , last = List.Extra.last outers
    }


{-| The move from one strike to the next, measured on whichever of the top or bottom notes moves further.
-}
leapBetween : ( Int, Int ) -> ( Int, Int ) -> Int
leapBetween ( lowA, highA ) ( lowB, highB ) =
    max (abs (lowB - lowA)) (abs (highB - highA))


isInUsualClef : Hand -> Step -> Bool
isInUsualClef hand step =
    case hand of
        RightHand ->
            step.clefs.upper == Treble

        LeftHand ->
            step.clefs.lower == Bass


lineOf : List Int -> Line
lineOf notes =
    let
        merged =
            List.Extra.group notes |> List.map Tuple.first

        moves =
            List.map2 (-) (List.drop 1 merged) merged
    in
    { first = List.head merged
    , last = List.Extra.last merged
    , moves = List.length moves
    , steps = List.length (List.filter (\move -> abs move <= 2) moves)
    }


type alias AloneTally =
    { alone : Int
    , strikes : Int
    , otherUntil : Float
    , times : List Float
    }


{-| Counts the hand's strikes and those off the beat while the other hand sounds nothing, as `SightReading.HandTexture.offBeatAlone` does,
and keeps the times of the latter, which a note sounding into the measure from before could silence.
-}
tallyAlone : Hand -> Step -> AloneTally -> AloneTally
tallyAlone hand step tally =
    let
        otherNotes =
            List.filter (\note -> note.hand /= hand) step.notes

        isAlone =
            strikesIn hand step && List.isEmpty otherNotes && tally.otherUntil <= step.timestamp + tolerance && HandTexture.isOffBeat step
    in
    { alone = tally.alone + boolToInt isAlone
    , strikes = tally.strikes + boolToInt (strikesIn hand step)
    , otherUntil = max tally.otherUntil (endOf step otherNotes)
    , times =
        if isAlone then
            step.timestamp :: tally.times

        else
            tally.times
    }


type alias HoldingTally =
    { count : Int
    , heldUntil : Float
    , times : List Float
    }


{-| Counts the strikes made while the hand holds a note, as `SightReading.HandTexture.movesWhileHolding` does,
and keeps the times of the other strikes, which a note held into the measure from before could make count.
-}
tallyHolding : Hand -> Step -> HoldingTally -> HoldingTally
tallyHolding hand step tally =
    let
        notes =
            List.filter (\note -> note.hand == hand) step.notes

        isHolding =
            tally.heldUntil > step.timestamp + tolerance || List.any .tiedFromPrevious notes

        strikes =
            strikesIn hand step
    in
    { count = tally.count + boolToInt (strikes && isHolding)
    , heldUntil = max tally.heldUntil (endOf step notes)
    , times =
        if strikes && not isHolding then
            step.timestamp :: tally.times

        else
            tally.times
    }


endOf : Step -> List Note -> Float
endOf step notes =
    List.map (\note -> step.timestamp + note.durationWholeNotes) notes |> List.maximum |> Maybe.withDefault -1


strikesIn : Hand -> Step -> Bool
strikesIn hand step =
    List.any (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes


boolToInt : Bool -> Int
boolToInt flag =
    if flag then
        1

    else
        0


{-| Where the last run of strikes that follow each other without a break starts, as `SightReading.PhraseEdges` finds runs.
-}
lastRunStartOf : List Strike -> Maybe Float
lastRunStartOf strikes =
    List.foldl
        (\strike run ->
            case run of
                Just ( start, end ) ->
                    if strike.start <= end + tolerance then
                        Just ( start, max end strike.end )

                    else
                        Just ( strike.start, strike.end )

                Nothing ->
                    Just ( strike.start, strike.end )
        )
        Nothing
        strikes
        |> Maybe.map Tuple.first


heldOf : Hand -> List Step -> Held
heldOf hand steps =
    let
        ( counts, held ) =
            List.foldl
                (\step ( found, holding ) ->
                    let
                        now =
                            holdAt hand step holding
                    in
                    ( ( step.timestamp, List.length now ) :: found, now )
                )
                ( [], [] )
                steps
    in
    { counts = List.reverse counts
    , most = List.foldl (Tuple.second >> max) 0 counts
    , overhang = List.map Tuple.second held
    }


{-| The notes the hand holds after a step: those it strikes there and those struck earlier that still sound, as `SightReading.Analysis` counts them.
-}
holdAt : Hand -> Step -> List ( Float, Float ) -> List ( Float, Float )
holdAt hand step held =
    let
        struck =
            List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes
                |> List.map (\note -> ( step.timestamp, step.timestamp + note.durationWholeNotes ))
    in
    struck ++ List.filter (\( start, end ) -> start <= step.timestamp && end > step.timestamp + tolerance) held
