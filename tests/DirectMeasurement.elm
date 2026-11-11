module DirectMeasurement exposing (Setting, handFit, longestLeap, mostHeld, rangeOf)

{-| A hand's measurements worked out directly from all the steps of an excerpt, with the measuring functions that work on steps,
for checking the measurements that are combined from the parts of each measure.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Key)
import Score.Notation exposing (Clef(..))
import Score.Step exposing (Note, Step)
import Set
import SightReading.DetectPitch as DetectPitch
import SightReading.Fingerprint as Fingerprint
import SightReading.HandTexture as HandTexture
import SightReading.Level exposing (HandFit)
import SightReading.Melody as Melody
import SightReading.PhraseEdges as PhraseEdges
import SightReading.Phrasing as Phrasing


{-| What a hand's measurements take from the excerpt as a whole.
-}
type alias Setting =
    { notesPerMeasure : Float
    , hasPickup : Bool
    , tiedIn : List Hand
    , leadsOn : List Hand
    }


handFit : Setting -> Maybe Key -> Hand -> List Step -> Maybe HandFit
handFit setting key hand steps =
    rangeOf hand steps
        |> Maybe.map (\( low, high ) -> measureWithin setting (Phrasing.tonalityOf key (List.head steps |> Maybe.map (.keySignature >> .fifths) |> Maybe.withDefault 0)) (high - low) hand steps)


measureWithin : Setting -> Phrasing.Tonality -> Int -> Hand -> List Step -> HandFit
measureWithin setting tonality span hand steps =
    let
        own =
            List.map (\step -> { step | notes = List.filter (.hand >> (==) hand) step.notes }) steps
    in
    { span = span
    , longestLeap = longestLeap hand steps
    , notesPerMeasure = setting.notesPerMeasure * toFloat (List.length (List.concatMap struck own)) / toFloat (max 1 (List.length (List.concatMap struck steps)))
    , legerLines = DetectPitch.mostLegerLines own
    , isInUsualClef = List.all (isInUsualClef hand) steps
    , distinctPitches = List.concatMap struck own |> List.map .midi |> Set.fromList |> Set.size
    , repeatedMeasures = repeatedMeasures own
    , busiestHalfNote = HandTexture.busiestHalfNote [ hand ] steps
    , shortestValue = HandTexture.shortestValue hand steps
    , offBeatAlone = HandTexture.offBeatAlone hand steps
    , movesWhileHolding = HandTexture.movesWhileHolding hand steps
    , restShare = Phrasing.restShare hand steps
    , silentDownbeats = Phrasing.silentDownbeats setting.hasPickup hand steps
    , endsOnChromatic = Phrasing.endsOnChromatic tonality hand steps
    , endsOnLeadingNote = Phrasing.endsOnLeadingNote tonality hand steps
    , stepwiseShare = Melody.stepwiseShare hand steps
    , commonestFigure = Melody.commonestFigure hand steps
    , leadingRest = PhraseEdges.leadingRest setting.hasPickup hand steps
    , startsOnTail = PhraseEdges.startsOnTail setting.hasPickup hand steps || List.member hand setting.tiedIn
    , endsOnPickup = PhraseEdges.endsOnPickup hand steps || List.member hand setting.leadsOn
    , endsMidRun = PhraseEdges.endsMidRun hand steps
    , measurePrints = measurePrints own
    }


{-| The lowest and highest MIDI numbers a hand plays in some steps, or nothing when it plays none.
-}
rangeOf : Hand -> List Step -> Maybe ( Int, Int )
rangeOf hand steps =
    let
        midis =
            List.concatMap (.notes >> List.filter (.hand >> (==) hand) >> List.map .midi) steps
    in
    Maybe.map2 Tuple.pair (List.minimum midis) (List.maximum midis)


{-| The largest move between consecutive chords in a hand, measured on whichever of the top or bottom notes moves further.
-}
longestLeap : Hand -> List Step -> Int
longestLeap hand steps =
    let
        outerNotes =
            List.filterMap (struck >> List.filter (.hand >> (==) hand) >> List.map .midi >> outer) steps
    in
    List.map2 (\( lowA, highA ) ( lowB, highB ) -> max (abs (lowB - lowA)) (abs (highB - highA))) outerNotes (List.drop 1 outerNotes)
        |> List.maximum
        |> Maybe.withDefault 0


outer : List Int -> Maybe ( Int, Int )
outer midis =
    Maybe.map2 Tuple.pair (List.minimum midis) (List.maximum midis)


{-| The most notes a hand holds down at once: those it strikes at a step together with those it struck earlier that still sound.
-}
mostHeld : Hand -> List Step -> Int
mostHeld hand steps =
    List.foldl (holdAt hand) ( [], 0 ) steps |> Tuple.second


holdAt : Hand -> Step -> ( List ( Float, Float ), Int ) -> ( List ( Float, Float ), Int )
holdAt hand step ( held, most ) =
    let
        striking =
            List.filter (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes
                |> List.map (\note -> ( step.timestamp, step.timestamp + note.durationWholeNotes ))

        holding =
            striking ++ List.filter (\( start, end ) -> start <= step.timestamp && end > step.timestamp + 1.0e-6) held
    in
    ( holding, max most (List.length holding) )


isInUsualClef : Hand -> Step -> Bool
isInUsualClef hand step =
    case hand of
        RightHand ->
            step.clefs.upper == Treble

        LeftHand ->
            step.clefs.lower == Bass


repeatedMeasures : List Step -> Int
repeatedMeasures steps =
    let
        contents =
            byMeasure steps
                |> List.map (List.concatMap contentOf)
                |> List.filter (not << List.isEmpty)
    in
    List.length contents - List.length (List.Extra.unique contents)


contentOf : Step -> List ( Float, Int, Float )
contentOf step =
    List.map (\note -> ( step.timestamp - step.measureStart, note.midi, note.durationWholeNotes )) (struck step)


measurePrints : List Step -> List Int
measurePrints steps =
    case List.concatMap .notes steps |> List.head of
        Just first ->
            List.map (Fingerprint.ofMeasure >> Fingerprint.measurePrint first.midi) (byMeasure steps)

        Nothing ->
            []


byMeasure : List Step -> List (List Step)
byMeasure steps =
    List.Extra.groupWhile (\a b -> a.measureStart == b.measureStart) steps
        |> List.map (\( first, rest ) -> first :: rest)


struck : Step -> List Note
struck step =
    List.filter (not << .tiedFromPrevious) step.notes
