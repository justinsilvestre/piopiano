module SightReading.Part.HandFit exposing (Context, Held, Line, Run, add, lastStrikes, longestLeap, measure, mostHeld, setsOffAfterHeldNote, start)

{-| A hand's measurements, as `SightReading.Level.HandFit` describes them, gathered measure by measure from the hand's parts.
-}

import Dict exposing (Dict)
import Score.Step exposing (Step)
import Set exposing (Set)
import SightReading.Fingerprint as Fingerprint exposing (Print)
import SightReading.Level exposing (HandFit)
import SightReading.Part.Busiest as Busiest
import SightReading.Part.Hand exposing (HandPart)
import SightReading.Part.Pitches as Pitches exposing (Pitches)
import SightReading.PhraseEdges as PhraseEdges exposing (Span, Strike)
import SightReading.Phrasing as Phrasing exposing (Tonality)


{-| What a hand's measurements take from the excerpt as a whole: the hand's range, the excerpt's notes per measure and how many notes both hands strike,
whether it starts with a pickup, whether the hand is tied in or leads on past it, the key, its first and last steps, and its first full measure.
-}
type alias Context =
    { range : ( Int, Int )
    , notesPerMeasure : Float
    , allStruck : Int
    , hasPickup : Bool
    , isTiedIn : Bool
    , leadsOn : Bool
    , tonality : Tonality
    , first : Step
    , last : Step
    , firstFull : Maybe Span
    }


{-| A hand's part of a run of measures, as far as the measurements need it.
-}
type alias Run =
    { leap : Int
    , lastOuter : Maybe ( Int, Int )
    , struck : Int
    , legerLines : Int
    , isInUsualClef : Bool
    , pitches : Pitches
    , contents : Set Int
    , contentCount : Int
    , busiest : Busiest.Run
    , shortest : Maybe Float
    , strikes : Int
    , alone : Int
    , otherEnd : Float
    , holding : Int
    , ownEnd : Float
    , sounding : ( Float, Float )
    , isFirstSilent : Bool
    , laterSilent : Int
    , measures : Int
    , lastStruck : Maybe (List Int)
    , line : Line
    , figures : Dict Int Int
    , commonestFigure : Int
    , firstStrikes : List Strike
    , lastStrikes : List Strike
    , strikeEndBefore : Float
    , latestStrikeEnd : Float
    , latestRunStart : Maybe Float
    , prints : List Print
    , held : Held
    , lastBass : Maybe Int
    , striking : List ( Int, HandPart )
    }


type alias Line =
    { last : Maybe Int
    , moves : Int
    , steps : Int
    }


{-| The most notes held at once so far, and the ends of the notes that may still sound.
-}
type alias Held =
    { most : Int
    , carried : List Float
    }


tolerance : Float
tolerance =
    1.0e-6


start : Run
start =
    { leap = 0
    , lastOuter = Nothing
    , struck = 0
    , legerLines = 0
    , isInUsualClef = True
    , pitches = Pitches.empty
    , contents = Set.empty
    , contentCount = 0
    , busiest = Busiest.start
    , shortest = Nothing
    , strikes = 0
    , alone = 0
    , otherEnd = -1
    , holding = 0
    , ownEnd = -1
    , sounding = ( 0, -1 )
    , isFirstSilent = False
    , laterSilent = 0
    , measures = 0
    , lastStruck = Nothing
    , line = { last = Nothing, moves = 0, steps = 0 }
    , figures = Dict.empty
    , commonestFigure = 0
    , firstStrikes = []
    , lastStrikes = []
    , strikeEndBefore = -(1 / 0)
    , latestStrikeEnd = -(1 / 0)
    , latestRunStart = Nothing
    , prints = []
    , held = { most = 0, carried = [] }
    , lastBass = Nothing
    , striking = []
    }


{-| Adds the hand's part of the next measure to a run, given the other hand's part of the same measure.
Notes still sounding from earlier measures, in either hand, change what counts in the new measure.
-}
add : HandPart -> HandPart -> Run -> Run
add part other run =
    let
        isSilent =
            not (run.ownEnd > part.measureStart + tolerance || part.soundsOnDownbeat)

        ( contents, contentCount ) =
            case part.content of
                Just content ->
                    ( Set.insert content run.contents, run.contentCount + 1 )

                Nothing ->
                    ( run.contents, run.contentCount )

        ( figures, commonest ) =
            addFigure part.figure run.figures run.commonestFigure
    in
    { leap = max run.leap (max part.leaps.inside (Maybe.map2 leapBetween run.lastOuter part.leaps.first |> Maybe.withDefault 0))
    , lastOuter = orElse run.lastOuter part.leaps.last
    , struck = run.struck + part.struck
    , legerLines = max run.legerLines part.legerLines
    , isInUsualClef = run.isInUsualClef && part.isInUsualClef
    , pitches = Pitches.union part.pitches run.pitches
    , contents = contents
    , contentCount = contentCount
    , busiest = Busiest.add part.busiest run.busiest
    , shortest = minimumOf run.shortest part.shortestValue
    , strikes = run.strikes + part.strikes
    , alone = run.alone + part.alone - List.length (List.filter (\time -> run.otherEnd > time + tolerance) part.aloneTimes)
    , otherEnd = max run.otherEnd other.end
    , holding = run.holding + part.holding + List.length (List.filter (\time -> run.ownEnd > time + tolerance) part.freeTimes)
    , ownEnd = max run.ownEnd part.end
    , sounding = List.foldl Phrasing.addSounding run.sounding part.spans
    , isFirstSilent = (run.measures == 0 && isSilent) || run.isFirstSilent
    , laterSilent = run.laterSilent + boolToInt (run.measures > 0 && isSilent)
    , measures = run.measures + 1
    , lastStruck = orElse run.lastStruck part.lastStruck
    , line = addLine part run.line
    , figures = figures
    , commonestFigure = commonest
    , firstStrikes = List.take 2 (run.firstStrikes ++ part.firstStrikes)
    , lastStrikes = List.take 2 (part.lastStrikes ++ run.lastStrikes)
    , strikeEndBefore = max run.strikeEndBefore run.latestStrikeEnd
    , latestStrikeEnd = part.strikeEnd
    , latestRunStart = part.lastRunStart
    , prints = part.print :: run.prints
    , held = addHeld part run.held
    , lastBass = orElse run.lastBass part.lastBass
    , striking =
        if part.strikes > 0 then
            List.take 2 (( run.measures, part ) :: run.striking)

        else
            run.striking
    }


addFigure : Maybe Int -> Dict Int Int -> Int -> ( Dict Int Int, Int )
addFigure figure figures commonest =
    case figure of
        Just key ->
            let
                count =
                    Dict.get key figures |> Maybe.withDefault 0 |> (+) 1
            in
            ( Dict.insert key count figures, max commonest count )

        Nothing ->
            ( figures, commonest )


addLine : HandPart -> Line -> Line
addLine part line =
    let
        across =
            Maybe.map2 (-) part.line.first line.last |> Maybe.withDefault 0
    in
    { last = orElse line.last part.line.last
    , moves = line.moves + part.line.moves + boolToInt (across /= 0)
    , steps = line.steps + part.line.steps + boolToInt (across /= 0 && abs across <= 2)
    }


{-| Counts the notes held at each step of the part, together with those still sounding from earlier measures.
-}
addHeld : HandPart -> Held -> Held
addHeld part held =
    let
        counts =
            List.map (\( time, count ) -> count + List.length (List.filter (\end -> end > time + tolerance) held.carried)) part.held.counts

        lastTime =
            List.foldl (Tuple.first >> max) -(1 / 0) part.held.counts
    in
    { most = List.foldl max held.most counts
    , carried = List.filter (\end -> end > lastTime + tolerance) held.carried ++ part.held.overhang
    }


measure : Context -> Run -> HandFit
measure context run =
    let
        ( low, high ) =
            context.range

        lastSpan =
            PhraseEdges.spanOf context.last
    in
    { span = high - low
    , longestLeap = run.leap
    , notesPerMeasure = context.notesPerMeasure * toFloat run.struck / toFloat (max 1 context.allStruck)
    , legerLines = run.legerLines
    , isInUsualClef = run.isInUsualClef
    , distinctPitches = Pitches.size run.pitches
    , repeatedMeasures = run.contentCount - Set.size run.contents
    , busiestHalfNote = Busiest.most run.busiest
    , shortestValue = Maybe.withDefault 1 run.shortest
    , offBeatAlone = shareOf run.alone run.strikes
    , movesWhileHolding = run.holding
    , restShare = Phrasing.restShareWith context.first context.last (Tuple.first run.sounding)
    , silentDownbeats = run.laterSilent + boolToInt (run.isFirstSilent && not context.hasPickup)
    , endsOnChromatic = Phrasing.endsOnChromaticAt context.tonality (Maybe.withDefault [] run.lastStruck)
    , endsOnLeadingNote = Phrasing.endsOnLeadingNoteAt context.tonality (Maybe.withDefault [] run.lastStruck)
    , stepwiseShare = shareOf run.line.steps run.line.moves
    , commonestFigure = run.commonestFigure
    , leadingRest = PhraseEdges.leadingRestWith context.firstFull (List.head run.firstStrikes)
    , startsOnTail = PhraseEdges.startsOnTailWith context.hasPickup context.firstFull run.firstStrikes || context.isTiedIn
    , endsOnPickup = endsOnPickup lastSpan run || context.leadsOn
    , endsMidRun = endsMidRun lastSpan run.lastStrikes
    , measurePrints = measurePrints run.prints
    }


shareOf : Int -> Int -> Float
shareOf count total =
    if total == 0 then
        0

    else
        toFloat count / toFloat total


{-| The largest move between consecutive strikes, inside measures and across barlines.
-}
longestLeap : Run -> Int
longestLeap =
    .leap


{-| The most notes the hand holds down at once: those it strikes at a step together with those struck earlier that still sound, in its measure or an earlier one.
-}
mostHeld : Run -> Int
mostHeld run =
    run.held.most


{-| The hand's last two strikes, the last first.
-}
lastStrikes : Run -> List Strike
lastStrikes =
    .lastStrikes


{-| Whether, of the last two measures in which the hand strikes, the earlier holds a single strike through its whole length,
and the later holds several, none of them through its whole length. A note tied into the first measure is not taken as struck there,
since it is held over from the phrase before.
-}
setsOffAfterHeldNote : Bool -> Run -> Bool
setsOffAfterHeldNote isTiedIn run =
    case run.striking of
        ( _, lastPart ) :: ( heldAt, held ) :: _ ->
            held.fillsAlone && lastPart.strikes > 1 && not lastPart.fillsAny && not (isTiedIn && heldAt == 0)

        _ ->
            False


leapBetween : ( Int, Int ) -> ( Int, Int ) -> Int
leapBetween ( lowA, highA ) ( lowB, highB ) =
    max (abs (lowB - lowA)) (abs (highB - highA))


{-| Whether the hand ends on notes leading into the next phrase. Its last run of strikes can start in the second half of the last measure only when
the last measure has its last strike, the run starts there, and no earlier strike still sounds then.
-}
endsOnPickup : Span -> Run -> Bool
endsOnPickup lastSpan run =
    case run.lastStrikes of
        last :: earlier ->
            let
                runsInSecondHalf =
                    run.latestRunStart
                        |> Maybe.map (\runStart -> runStart > run.strikeEndBefore + tolerance && PhraseEdges.isInSecondHalf lastSpan runStart)
                        |> Maybe.withDefault False
            in
            PhraseEdges.endsOnPickupWith lastSpan runsInSecondHalf last (List.head earlier)

        _ ->
            False


endsMidRun : Span -> List Strike -> Bool
endsMidRun lastSpan strikes =
    case strikes of
        last :: before :: _ ->
            PhraseEdges.endsMidRunWith lastSpan last before

        _ ->
            False


{-| The value when there is one, and otherwise the fallback.
-}
orElse : Maybe a -> Maybe a -> Maybe a
orElse fallback value =
    case value of
        Just _ ->
            value

        Nothing ->
            fallback


minimumOf : Maybe Float -> Maybe Float -> Maybe Float
minimumOf a b =
    case ( a, b ) of
        ( Just x, Just y ) ->
            Just (min x y)

        ( Nothing, _ ) ->
            b

        ( _, Nothing ) ->
            a


boolToInt : Bool -> Int
boolToInt flag =
    if flag then
        1

    else
        0


{-| Each measure's print, with pitches measured from the hand's first note. The prints are the measures', last first.
-}
measurePrints : List Print -> List Int
measurePrints reversed =
    let
        prints =
            List.reverse reversed
    in
    case List.filterMap .firstMidi prints |> List.head of
        Just reference ->
            List.map (Fingerprint.measurePrint reference) prints

        Nothing ->
            []
