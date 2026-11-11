module SightReading.Part exposing (Part, ofSteps)

{-| What measuring a candidate excerpt needs from the music of one of its measures, as written or as some adaptations leave it.
Each measure is measured once, and a candidate's measurements are combined from the parts of its measures.
-}

import Score.Hand exposing (Hand(..))
import Score.KeyFinding as KeyFinding
import Score.Step exposing (Step)
import SightReading.Fingerprint as Fingerprint exposing (Print)
import SightReading.IrregularTuplets as IrregularTuplets
import SightReading.OctaveShift as OctaveShift exposing (Placement)
import SightReading.Part.Busiest as Busiest exposing (Busiest)
import SightReading.Part.Hand as Hand exposing (HandPart)
import SightReading.Part.Patterns as Patterns exposing (Patterns)
import SightReading.Reworking as Reworking exposing (Removals)


{-| `first` and `last` are the measure's first and last steps, and `struck` counts the notes both hands strike.
`rightTally` and `leftTally` are what finding the key needs from each hand's notes, and `busiest` counts the strikes of both hands together.
`marksDynamic` tells that a dynamic is marked in the measure, and `longestIrregularTuplet` is the most notes in one of its irregular tuplets.
-}
type alias Part =
    { first : Step
    , last : Step
    , struck : Int
    , rightTally : KeyFinding.Tally
    , leftTally : KeyFinding.Tally
    , patterns : Patterns
    , right : HandPart
    , left : HandPart
    , busiest : Busiest
    , print : Print
    , removals : Removals
    , placement : Placement
    , marksDynamic : Bool
    , longestIrregularTuplet : Int
    }


{-| The part of a measure with the given steps, in time order, or nothing when it has none.
-}
ofSteps : List Step -> Maybe Part
ofSteps steps =
    Maybe.map2 (partOf steps) (List.head steps) (List.head (List.reverse steps))


partOf : List Step -> Step -> Step -> Part
partOf steps first last =
    { first = first
    , last = last
    , struck = List.length (List.concatMap (.notes >> List.filter (not << .tiedFromPrevious)) steps)
    , rightTally = KeyFinding.tally (inHand RightHand steps)
    , leftTally = KeyFinding.tally (inHand LeftHand steps)
    , patterns = Patterns.ofSteps steps
    , right = Hand.ofSteps RightHand steps
    , left = Hand.ofSteps LeftHand steps
    , busiest = Busiest.ofTimes (List.concatMap strikeTimes steps)
    , print = Fingerprint.ofMeasure steps
    , removals = Reworking.removalsOf steps
    , placement = OctaveShift.placementOf steps
    , marksDynamic = List.any .marksDynamic steps
    , longestIrregularTuplet = IrregularTuplets.longest steps
    }


inHand : Hand -> List Step -> List Step
inHand hand =
    List.map (\step -> { step | notes = List.filter (.hand >> (==) hand) step.notes })


{-| The step's time once for each hand that strikes a note there.
-}
strikeTimes : Step -> List Float
strikeTimes step =
    [ RightHand, LeftHand ]
        |> List.filter (\hand -> List.any (\note -> note.hand == hand && not note.tiedFromPrevious) step.notes)
        |> List.map (\_ -> step.timestamp)
