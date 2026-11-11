module SightReading.Variants exposing (Variant, Written, variantsOf)

{-| The candidate's music measured again as the adaptations that change its notes or rhythm would leave it, for candidates that they could bring down to one of the first levels.
-}

import Score.Hand exposing (Hand(..))
import Score.Key exposing (Key)
import SightReading.Augmentation as Augmentation
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Level as Level
import SightReading.MeasureParts as MeasureParts exposing (MeasureParts)
import SightReading.Measured as Measured exposing (HandPatternIds, Measured)
import SightReading.OctaveShift as OctaveShift
import SightReading.Reworking as Reworking
import SightReading.Segment exposing (Segment)


{-| The music measured as some adaptations leave it. `adaptations` are those adaptations, and the other fields mean what a candidate's fields of the same names mean,
or, for `rightRange`, `leftRange`, `notesPerMeasure`, and `longestLeap`, what its segment's do.
-}
type alias Variant =
    { adaptations : List Adaptation
    , patternIds : List String
    , handPatternIds : Maybe HandPatternIds
    , maxNotesRight : Int
    , maxNotesLeft : Int
    , rightHand : Maybe Level.HandFit
    , leftHand : Maybe Level.HandFit
    , rightRange : Maybe ( Int, Int )
    , leftRange : Maybe ( Int, Int )
    , busiestHalfNote : Int
    , notesPerMeasure : Float
    , longestLeap : Int
    }


{-| What working out a candidate's variants needs: its fit to a level as written, its segment and key, the most notes its right hand holds together,
and its music as written.
-}
type alias Written =
    { fit : Level.Fit
    , segment : Segment
    , key : Maybe Key
    , maxNotesRight : Int
    , measured : Measured
    }


{-| The highest level at which an excerpt may be read with one hand.
-}
oneHandLevel : Int
oneHandLevel =
    2


{-| The highest level that variants are worked out for.
-}
variantLevel : Int
variantLevel =
    3


{-| The variants of a candidate's music, the plainest first. Augmentation is tried only in a meter that it rewrites,
and the top voice only when the right hand plays more than one note at once.
Each of these, and the music as written, is then tried with lighter changes added where it needs them.
-}
variantsOf : Written -> MeasureParts -> ( List Variant, MeasureParts )
variantsOf written measureParts =
    let
        augmentedShape =
            Augmentation.timeSignature written.fit.timeSignature |> Maybe.map (\time -> { fit | timeSignature = time })

        fit =
            written.fit

        augmentedFitsUpTo level =
            augmentedShape |> Maybe.map (fitsShapeUpTo level) |> Maybe.withDefault False

        topVoice =
            written.maxNotesRight > 1

        bases isAdded added =
            if isAdded then
                List.filterMap identity [ Just added, ifTrue topVoice (added ++ [ TopVoiceOnly ]) ]

            else
                []
    in
    ( [], measureParts )
        |> measureAll written (fitsShapeUpTo oneHandLevel fit) (bases (fitsShapeUpTo variantLevel fit) [])
        |> measureAll written (augmentedFitsUpTo oneHandLevel) (bases (augmentedFitsUpTo variantLevel) [ Augmented ])
        |> Tuple.mapFirst List.reverse


fitsShapeUpTo : Int -> Level.Fit -> Bool
fitsShapeUpTo level shape =
    List.any (\each -> Level.fitsShape each shape) (List.range Level.first level)


ifTrue : Bool -> a -> Maybe a
ifTrue condition value =
    if condition then
        Just value

    else
        Nothing


{-| Measures each of the reworkings, other than the music as written, and then each with the lighter changes its music needs, adding them to the variants found, latest first.
A reworking that cannot be made to every measure is left out with its lighter changes.
-}
measureAll : Written -> Bool -> List (List Adaptation) -> ( List Variant, MeasureParts ) -> ( List Variant, MeasureParts )
measureAll written isShortEnough reworkings found =
    List.foldl (measureReworking written isShortEnough) found reworkings


measureReworking : Written -> Bool -> List Adaptation -> ( List Variant, MeasureParts ) -> ( List Variant, MeasureParts )
measureReworking written isShortEnough adaptations ( found, measureParts ) =
    case measuredAs adaptations written measureParts of
        ( Just measured, next ) ->
            let
                lighter =
                    Reworking.lightenings measured.removals (OctaveShift.choose measured.placement)
                        |> List.map (\added -> adaptations ++ added)

                withBase =
                    if List.isEmpty adaptations then
                        found

                    else
                        variantOf written isShortEnough adaptations measured :: found
            in
            List.foldl (measureLighter written isShortEnough) ( withBase, next ) lighter

        ( Nothing, next ) ->
            ( found, next )


measureLighter : Written -> Bool -> List Adaptation -> ( List Variant, MeasureParts ) -> ( List Variant, MeasureParts )
measureLighter written isShortEnough adaptations ( found, measureParts ) =
    case measuredAs adaptations written measureParts of
        ( Just measured, next ) ->
            ( variantOf written isShortEnough adaptations measured :: found, next )

        ( Nothing, next ) ->
            ( found, next )


measuredAs : List Adaptation -> Written -> MeasureParts -> ( Maybe Measured, MeasureParts )
measuredAs adaptations written measureParts =
    if List.isEmpty adaptations then
        ( Just written.measured, measureParts )

    else
        MeasureParts.measured adaptations written.segment.firstMeasure written.segment.lastMeasure measureParts


variantOf : Written -> Bool -> List Adaptation -> Measured -> Variant
variantOf written isShortEnough adaptations measured =
    let
        segment =
            written.segment

        adapted =
            { segment
                | rightRange = measured.rightRange
                , leftRange = measured.leftRange
                , notesPerMeasure = segment.notesPerMeasure * toFloat measured.struck / toFloat (max 1 written.measured.struck)
                , longestLeap = Measured.longestLeap measured
            }
    in
    { adaptations = adaptations
    , patternIds = Measured.patternIds (Measured.key measured) measured
    , handPatternIds =
        if isShortEnough then
            Measured.handPatternIds measured

        else
            Nothing
    , maxNotesRight = Measured.mostHeld RightHand measured
    , maxNotesLeft = Measured.mostHeld LeftHand measured
    , rightHand = Measured.handFit adapted written.key RightHand measured
    , leftHand = Measured.handFit adapted written.key LeftHand measured
    , rightRange = adapted.rightRange
    , leftRange = adapted.leftRange
    , busiestHalfNote = Measured.busiestHalfNote measured
    , notesPerMeasure = adapted.notesPerMeasure
    , longestLeap = adapted.longestLeap
    }
