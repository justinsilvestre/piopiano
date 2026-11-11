module SightReading.Part.HandPatterns exposing (ClefTally, HandPatterns, Run, Strike, add, hasClefChange, hasDottedPair, hasDoubleNotes, hasEighthsInFours, hasEighthsInPairs, hasLeap, hasRestBefore, hasThickChord, hasTie, hasTwoNoteChord, ofSteps, start, struckRange)

{-| What finding the patterns needs from one hand's part of one measure, for the patterns that look at a hand's strikes one after another.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef(..), NoteValue)
import Score.Step exposing (Note, Rest, Step)
import Set exposing (Set)
import SightReading.Detect as Detect
import SightReading.DetectDoubleNotes as DetectDoubleNotes
import SightReading.DetectPitch as DetectPitch
import SightReading.DetectRhythm as DetectRhythm
import SightReading.Part.EighthRuns as EighthRuns exposing (EighthRuns)
import SightReading.Part.Pitches as Pitches exposing (Pitches)
import SightReading.Pattern as Pattern exposing (Detector(..))


{-| A step at which the hand strikes notes, with the notes it strikes there.
-}
type alias Strike =
    ( Step, List Note )


{-| `pairsInside` and `restsBefore` follow the order of `dottedPairs` and `afterRests`.
`quickDoubles` are the strikes of two notes that a run of double notes can be made of, and `hasPlainTwoNotes` tells that the hand strikes two notes that are not.
`tieNeeds` are the pitches of notes tied over from before the measure, or from before any note of the same pitch struck in it,
`changesClefInside` tells that the hand's staff changes clef after the first step and the hand strikes at or after the change, and `changesClef` that it changes at all.
`firstClef` and `lastClef` number the clefs at the first and last steps, and `eighths` holds the hand's eighth notes and their runs.
-}
type alias HandPatterns =
    { first : Maybe Strike
    , last : Maybe Strike
    , pairsInside : List Bool
    , leapsInside : Bool
    , tiesInside : Bool
    , tieNeeds : List Int
    , struckPitches : Pitches
    , restsBefore : List (Maybe Int)
    , latestStrike : Maybe Int
    , range : Maybe ( Int, Int )
    , quickDoubles : List Strike
    , hasPlainTwoNotes : Bool
    , hasThickChord : Bool
    , changesClefInside : Bool
    , changesClef : Bool
    , strikes : Bool
    , firstClef : Int
    , lastClef : Int
    , eighths : EighthRuns
    }


{-| The rests of the catalog's patterns that cover the notes after some rests, in catalog order.
-}
afterRests : List (Rest -> Bool)
afterRests =
    List.filterMap
        (\pattern ->
            case Pattern.detectorFor pattern.id of
                AfterRests isCounted ->
                    Just isCounted

                _ ->
                    Nothing
        )
        Pattern.catalog


{-| The pairs of note values of the catalog's patterns for a dotted note and a shorter one, in catalog order.
-}
dottedPairs : List ( NoteValue, NoteValue )
dottedPairs =
    List.filterMap
        (\pattern ->
            case Pattern.detectorFor pattern.id of
                DottedPair long short ->
                    Just ( long, short )

                _ ->
                    Nothing
        )
        Pattern.catalog


ofSteps : Hand -> List Step -> HandPatterns
ofSteps hand steps =
    let
        strikes =
            Detect.inHandSteps hand steps

        ties =
            List.foldl (tieStep hand) { inside = False, needs = [], struck = Set.empty } steps

        midis =
            List.concatMap (Tuple.second >> List.map .midi) strikes

        clefChange =
            earliestClefChange hand steps

        lastStrikeAt =
            List.indexedMap (\position step -> ( position, step )) steps |> List.filter (Tuple.second >> strikesIn hand) |> List.map Tuple.first |> List.maximum
    in
    { first = List.head strikes
    , last = List.Extra.last strikes
    , pairsInside = List.map (\( long, short ) -> isAnyPair (isPair long short) strikes) dottedPairs
    , leapsInside = isAnyPair isLeap strikes
    , tiesInside = ties.inside
    , tieNeeds = ties.needs
    , struckPitches = Pitches.fromList (Set.toList ties.struck)
    , restsBefore = List.map (\isCounted -> earliestRest isCounted hand steps) afterRests
    , latestStrike = List.map (Tuple.first >> .index) strikes |> List.maximum
    , range = Maybe.map2 Tuple.pair (List.minimum midis) (List.maximum midis)
    , quickDoubles = List.filter (Tuple.second >> DetectDoubleNotes.isQuickDouble) strikes
    , hasPlainTwoNotes = List.any (\( _, notes ) -> List.length notes == 2 && not (DetectDoubleNotes.isQuickDouble notes)) strikes
    , hasThickChord = List.any (\( _, notes ) -> List.length notes >= 3) strikes
    , changesClefInside = Maybe.map2 (<=) clefChange lastStrikeAt |> Maybe.withDefault False
    , changesClef = clefChange /= Nothing
    , strikes = lastStrikeAt /= Nothing
    , firstClef = List.head steps |> Maybe.map (clefOf hand >> clefNumber) |> Maybe.withDefault 0
    , lastClef = List.Extra.last steps |> Maybe.map (clefOf hand >> clefNumber) |> Maybe.withDefault 0
    , eighths = EighthRuns.ofStrikes strikes
    }


isPair : NoteValue -> NoteValue -> Strike -> Strike -> Bool
isPair long short first next =
    not (List.isEmpty (DetectRhythm.pairRefs long short first next))


isLeap : Strike -> Strike -> Bool
isLeap previous next =
    not (List.isEmpty (DetectPitch.leapRefs previous next))


isAnyPair : (Strike -> Strike -> Bool) -> List Strike -> Bool
isAnyPair isFound strikes =
    List.any identity (List.map2 isFound strikes (List.drop 1 strikes))


type alias Ties =
    { inside : Bool
    , needs : List Int
    , struck : Set Int
    }


{-| Notes a tie continuation at a step, as found inside the measure or as needing a note struck before it, then adds the notes struck there.
-}
tieStep : Hand -> Step -> Ties -> Ties
tieStep hand step ties =
    let
        notes =
            List.filter (\note -> note.hand == hand) step.notes

        ( found, needed ) =
            List.filter .tiedFromPrevious notes |> List.partition (\note -> Set.member note.midi ties.struck)
    in
    { inside = ties.inside || not (List.isEmpty found)
    , needs = ties.needs ++ List.map .midi needed
    , struck = List.foldl (\note -> Set.insert note.midi) ties.struck (List.filter (not << .tiedFromPrevious) notes)
    }


earliestRest : (Rest -> Bool) -> Hand -> List Step -> Maybe Int
earliestRest isCounted hand steps =
    steps
        |> List.filter (\step -> List.any (\rest -> rest.hand == hand && isCounted (DetectRhythm.asWritten step rest)) step.rests)
        |> List.map .index
        |> List.minimum


earliestClefChange : Hand -> List Step -> Maybe Int
earliestClefChange hand steps =
    List.map2 (\previous step -> clefOf hand previous /= clefOf hand step) steps (List.drop 1 steps)
        |> List.indexedMap (\position isChange -> ( position + 1, isChange ))
        |> List.filter Tuple.second
        |> List.head
        |> Maybe.map Tuple.first


clefNumber : Clef -> Int
clefNumber clef =
    case clef of
        Treble ->
            1

        Bass ->
            2

        OtherClef ->
            3


clefOf : Hand -> Step -> Clef
clefOf hand step =
    case hand of
        RightHand ->
            step.clefs.upper

        LeftHand ->
            step.clefs.lower


strikesIn : Hand -> Step -> Bool
strikesIn hand step =
    List.any (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes


{-| What the patterns found so far in a run of one hand's measures need: the last strike, which may pair with the next measure's first,
the pairs, leaps, and ties found, the pitches struck, the earliest step after each kind of rest, the latest step with a strike, the range struck,
the two-note chords, runs of double notes, and thick chords found, the length and last strike of the run of quick double notes under way, the clef changes, and the eighth notes and their runs.
-}
type alias Run =
    { last : Maybe Strike
    , pairsFound : List Bool
    , leapFound : Bool
    , tieFound : Bool
    , struck : Pitches
    , restsBefore : List (Maybe Int)
    , latestStrike : Maybe Int
    , range : Maybe ( Int, Int )
    , twoNoteChordFound : Bool
    , doubleNotesFound : Bool
    , quickRun : Int
    , lastQuick : Maybe Strike
    , thickChordFound : Bool
    , clefs : ClefTally
    , eighths : EighthRuns.Run
    }


start : Run
start =
    { last = Nothing
    , pairsFound = List.map (\_ -> False) dottedPairs
    , leapFound = False
    , tieFound = False
    , struck = Pitches.empty
    , restsBefore = List.map (\_ -> Nothing) afterRests
    , latestStrike = Nothing
    , range = Nothing
    , twoNoteChordFound = False
    , doubleNotesFound = False
    , quickRun = 0
    , lastQuick = Nothing
    , thickChordFound = False
    , clefs = { found = False, pending = False, clef = 0 }
    , eighths = EighthRuns.start
    }


{-| Adds the hand's part of the next measure to a run.
-}
add : HandPatterns -> Run -> Run
add part run =
    let
        across isFound =
            Maybe.map2 isFound run.last part.first |> Maybe.withDefault False

        quick =
            List.foldl addQuick { found = run.twoNoteChordFound, doubles = run.doubleNotesFound, length = run.quickRun, last = run.lastQuick } part.quickDoubles
    in
    { last = orElse run.last part.last
    , pairsFound = List.map3 (\( long, short ) found inside -> found || inside || across (isPair long short)) dottedPairs run.pairsFound part.pairsInside
    , leapFound = run.leapFound || part.leapsInside || across isLeap
    , tieFound = run.tieFound || part.tiesInside || List.any (\midi -> Pitches.member midi run.struck) part.tieNeeds
    , struck = Pitches.union run.struck part.struckPitches
    , restsBefore = List.map2 earlier run.restsBefore part.restsBefore
    , latestStrike = orElse run.latestStrike part.latestStrike
    , range = combineRanges run.range part.range
    , twoNoteChordFound = quick.found || part.hasPlainTwoNotes
    , doubleNotesFound = quick.doubles
    , quickRun = quick.length
    , lastQuick = quick.last
    , thickChordFound = run.thickChordFound || part.hasThickChord
    , clefs = clefStep part run.clefs
    , eighths = EighthRuns.add part.eighths run.eighths
    }


{-| Adds a strike of quick double notes to the run of them under way, or ends that run and starts another.
A run too short to count leaves its strikes as two-note chords.
-}
addQuick : Strike -> { found : Bool, doubles : Bool, length : Int, last : Maybe Strike } -> { found : Bool, doubles : Bool, length : Int, last : Maybe Strike }
addQuick strike quick =
    case quick.last of
        Just before ->
            if DetectDoubleNotes.isRightAfter before strike then
                { quick | length = quick.length + 1, last = Just strike }

            else
                { found = quick.found || isTooShort quick.length, doubles = quick.doubles || not (isTooShort quick.length), length = 1, last = Just strike }

        Nothing ->
            { quick | length = 1, last = Just strike }


isTooShort : Int -> Bool
isTooShort length =
    length < DetectDoubleNotes.minimumRun


orElse : Maybe a -> Maybe a -> Maybe a
orElse fallback value =
    case value of
        Just _ ->
            value

        Nothing ->
            fallback


earlier : Maybe Int -> Maybe Int -> Maybe Int
earlier a b =
    case ( a, b ) of
        ( Just x, Just y ) ->
            Just (min x y)

        ( Nothing, _ ) ->
            b

        ( _, Nothing ) ->
            a


combineRanges : Maybe ( Int, Int ) -> Maybe ( Int, Int ) -> Maybe ( Int, Int )
combineRanges a b =
    case ( a, b ) of
        ( Just ( lowA, highA ), Just ( lowB, highB ) ) ->
            Just ( min lowA lowB, max highA highB )

        ( Nothing, _ ) ->
            b

        ( _, Nothing ) ->
            a


hasLeap : Run -> Bool
hasLeap =
    .leapFound


{-| Whether the hand plays a dotted note and the shorter one after it, as the pair of values at the given place in `dottedPairs` says.
-}
hasDottedPair : Int -> Run -> Bool
hasDottedPair position run =
    List.drop position run.pairsFound |> List.head |> Maybe.withDefault False


{-| Whether a tie continues a note struck earlier in the measures.
-}
hasTie : Run -> Bool
hasTie =
    .tieFound


{-| Whether the hand strikes after one of its rests of the kind at the given place in `afterRests`.
-}
hasRestBefore : Int -> Run -> Bool
hasRestBefore position run =
    Maybe.map2 (<) (List.drop position run.restsBefore |> List.head |> Maybe.andThen identity) run.latestStrike
        |> Maybe.withDefault False


{-| Whether the hand's staff changes clef after the first step, and the hand strikes at or after the change.
-}
hasClefChange : Run -> Bool
hasClefChange run =
    run.clefs.found


{-| Whether the hand plays a run of quick double notes, the run under way counting if it is long enough.
-}
hasDoubleNotes : Run -> Bool
hasDoubleNotes run =
    run.doubleNotesFound || (run.lastQuick /= Nothing && not (isTooShort run.quickRun))


{-| Whether the hand strikes two notes together that are not part of a run of double notes.
-}
hasTwoNoteChord : Run -> Bool
hasTwoNoteChord run =
    run.twoNoteChordFound || (run.lastQuick /= Nothing && isTooShort run.quickRun)


{-| Whether the hand plays eighth notes outside runs of four or more.
-}
hasEighthsInPairs : Run -> Bool
hasEighthsInPairs run =
    EighthRuns.hasInPairs run.eighths


{-| Whether the hand plays a run of four or more eighth notes.
-}
hasEighthsInFours : Run -> Bool
hasEighthsInFours run =
    EighthRuns.hasInFours run.eighths


hasThickChord : Run -> Bool
hasThickChord =
    .thickChordFound


{-| The lowest and highest notes the hand strikes in the measures.
-}
struckRange : Run -> Maybe ( Int, Int )
struckRange =
    .range


{-| Whether a clef change has been found, whether the staff has changed clef since the hand last struck, and the clef at the end of the measures so far, or 0 before the first.
-}
type alias ClefTally =
    { found : Bool
    , pending : Bool
    , clef : Int
    }


clefStep : HandPatterns -> ClefTally -> ClefTally
clefStep part tally =
    let
        changesAtStart =
            tally.clef /= 0 && tally.clef /= part.firstClef
    in
    { found = tally.found || part.changesClefInside || ((tally.pending || changesAtStart) && part.strikes)
    , pending = tally.pending || changesAtStart || part.changesClef
    , clef = part.lastClef
    }
