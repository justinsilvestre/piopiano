module SightReading.Measured exposing (HandPatternIds, Measured, add, busiestHalfNote, fingerprint, handFit, handPatternIds, handRun, key, lastStep, longestIrregularTuplet, longestLeap, mostHeld, ofParts, patternIds, start)

{-| The music of a run of measures, as written or as some adaptations leave it, measured by adding up the parts of its measures one by one.
A run of measures can be measured at any length on the way, so the candidates that begin at one measure share the work of their common measures.
-}

import Score.Hand exposing (Hand(..))
import Score.Key exposing (Key)
import Score.KeyFinding as KeyFinding
import Score.Step exposing (Step)
import SightReading.Fingerprint as Fingerprint
import SightReading.Level exposing (HandFit)
import SightReading.OctaveShift as OctaveShift exposing (Placement)
import SightReading.Part exposing (Part)
import SightReading.Part.Busiest as Busiest
import SightReading.Part.HandFit as HandFit
import SightReading.Part.Patterns as Patterns
import SightReading.PhraseEdges as PhraseEdges
import SightReading.Phrasing as Phrasing
import SightReading.Reworking as Reworking exposing (Removals)


{-| What the measurements need from the measures so far: what each hand plays, the patterns, the strikes of both hands together,
what finding the key needs from each hand's notes, the lowest and highest MIDI numbers each hand plays, and how many notes both hands strike.
`opening` holds the first steps of the first two measures, `last` the last step so far, and `lastMarksDynamic` tells that a dynamic is marked in the last measure.
`print` is the fingerprint so far with the pitch it measures from, and `removals` and `placement` tell which lighter changes the music could take.
`irregularTuplet` is the most notes in one irregular tuplet so far.
-}
type alias Measured =
    { right : HandFit.Run
    , left : HandFit.Run
    , patterns : Patterns.Run
    , busiest : Busiest.Run
    , rightTally : KeyFinding.Tally
    , leftTally : KeyFinding.Tally
    , rightRange : Maybe ( Int, Int )
    , leftRange : Maybe ( Int, Int )
    , struck : Int
    , opening : List Step
    , last : Maybe Step
    , lastMarksDynamic : Bool
    , print : { reference : Maybe Int, hash : Int }
    , removals : Removals
    , placement : Placement
    , irregularTuplet : Int
    }


type alias HandPatternIds =
    { right : List String
    , left : List String
    }


start : Measured
start =
    { right = HandFit.start
    , left = HandFit.start
    , patterns = Patterns.start
    , busiest = Busiest.start
    , rightTally = KeyFinding.tally []
    , leftTally = KeyFinding.tally []
    , rightRange = Nothing
    , leftRange = Nothing
    , struck = 0
    , opening = []
    , last = Nothing
    , lastMarksDynamic = False
    , print = { reference = Nothing, hash = 17 }
    , removals = Reworking.combineRemovals []
    , placement = OctaveShift.combine []
    , irregularTuplet = 0
    }


{-| Adds the next measure's part.
-}
add : Part -> Measured -> Measured
add part measured =
    { right = HandFit.add part.right part.left measured.right
    , left = HandFit.add part.left part.right measured.left
    , patterns = Patterns.add part.patterns measured.patterns
    , busiest = Busiest.add part.busiest measured.busiest
    , rightTally = KeyFinding.add part.rightTally measured.rightTally
    , leftTally = KeyFinding.add part.leftTally measured.leftTally
    , rightRange = combineRanges measured.rightRange part.right.range
    , leftRange = combineRanges measured.leftRange part.left.range
    , struck = measured.struck + part.struck
    , opening = List.take 2 (measured.opening ++ [ part.first ])
    , last = Just part.last
    , lastMarksDynamic = part.marksDynamic
    , print = addPrint part measured.print
    , removals = Reworking.combineRemovals [ measured.removals, part.removals ]
    , placement = OctaveShift.combine [ measured.placement, part.placement ]
    , irregularTuplet = max measured.irregularTuplet part.longestIrregularTuplet
    }


addPrint : Part -> { reference : Maybe Int, hash : Int } -> { reference : Maybe Int, hash : Int }
addPrint part print =
    let
        reference =
            case print.reference of
                Just _ ->
                    print.reference

                Nothing ->
                    part.print.firstMidi
    in
    { reference = reference, hash = Fingerprint.add (Fingerprint.measurePrint (Maybe.withDefault 0 reference) part.print) print.hash }


ofParts : List Part -> Measured
ofParts parts =
    List.foldl add start parts


combineRanges : Maybe ( Int, Int ) -> Maybe ( Int, Int ) -> Maybe ( Int, Int )
combineRanges a b =
    case ( a, b ) of
        ( Just ( lowA, highA ), Just ( lowB, highB ) ) ->
            Just ( min lowA lowB, max highA highB )

        ( Nothing, _ ) ->
            b

        ( _, Nothing ) ->
            a


{-| The key worked out from all the notes, if one stands out.
-}
key : Measured -> Maybe Key
key measured =
    KeyFinding.ofTally (KeyFinding.add measured.leftTally measured.rightTally)


rangeOf : Hand -> Measured -> Maybe ( Int, Int )
rangeOf hand measured =
    case hand of
        RightHand ->
            measured.rightRange

        LeftHand ->
            measured.leftRange


{-| What a hand plays in the measures.
-}
handRun : Hand -> Measured -> HandFit.Run
handRun hand measured =
    case hand of
        RightHand ->
            measured.right

        LeftHand ->
            measured.left


{-| The last step of the measures.
-}
lastStep : Measured -> Maybe Step
lastStep =
    .last


{-| The ids of the patterns present in the music, in catalog order, given the key worked out from it.
-}
patternIds : Maybe Key -> Measured -> List String
patternIds found measured =
    Patterns.present found found [ RightHand, LeftHand ] measured.patterns


{-| The ids of the patterns in each hand's part alone, each found with the key of that hand's notes, when both hands play.
-}
handPatternIds : Measured -> Maybe HandPatternIds
handPatternIds measured =
    case ( measured.rightRange, measured.leftRange ) of
        ( Just _, Just _ ) ->
            Just
                { right = Patterns.present (key measured) (KeyFinding.ofTally measured.rightTally) [ RightHand ] measured.patterns
                , left = Patterns.present (key measured) (KeyFinding.ofTally measured.leftTally) [ LeftHand ] measured.patterns
                }

        _ ->
            Nothing


{-| The most notes a hand holds down at once: those it strikes at a step together with those it struck earlier that still sound.
-}
mostHeld : Hand -> Measured -> Int
mostHeld hand measured =
    HandFit.mostHeld (handRun hand measured)


{-| The most times both hands strike within any half note's length, each hand's strike counting once.
-}
busiestHalfNote : Measured -> Int
busiestHalfNote measured =
    Busiest.most measured.busiest


{-| The most notes in one tuplet whose notes do not divide evenly among the beats it spans, as `SightReading.IrregularTuplets.longest` finds it.
-}
longestIrregularTuplet : Measured -> Int
longestIrregularTuplet =
    .irregularTuplet


{-| The largest move between consecutive chords in either hand.
-}
longestLeap : Measured -> Int
longestLeap measured =
    max (HandFit.longestLeap measured.right) (HandFit.longestLeap measured.left)


{-| A number for the music, whatever its key, as `SightReading.Fingerprint.ofRun` gives it.
-}
fingerprint : Measured -> Int
fingerprint measured =
    case measured.print.reference of
        Just _ ->
            measured.print.hash

        Nothing ->
            0


{-| The measurements of a hand's part, or nothing when the hand does not play. The segment gives the notes per measure of both hands,
whether the music starts with a pickup, and the hands tied in from before or leading on past the end; the key tells which notes are outside it.
-}
handFit : { a | notesPerMeasure : Float, hasPickup : Bool, tiedIn : List Hand, leadsOn : List Hand } -> Maybe Key -> Hand -> Measured -> Maybe HandFit
handFit segment found hand measured =
    Maybe.map3
        (\range first last ->
            HandFit.measure
                { range = range
                , notesPerMeasure = segment.notesPerMeasure
                , allStruck = measured.struck
                , hasPickup = segment.hasPickup
                , isTiedIn = List.member hand segment.tiedIn
                , leadsOn = List.member hand segment.leadsOn
                , tonality = Phrasing.tonalityOf found first.keySignature.fifths
                , first = first
                , last = last
                , firstFull = List.drop (pickupMeasures segment.hasPickup) measured.opening |> List.head |> Maybe.map PhraseEdges.spanOf
                }
                (handRun hand measured)
        )
        (rangeOf hand measured)
        (List.head measured.opening)
        measured.last


pickupMeasures : Bool -> Int
pickupMeasures hasPickup =
    if hasPickup then
        1

    else
        0
