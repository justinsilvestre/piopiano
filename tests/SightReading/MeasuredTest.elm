module SightReading.MeasuredTest exposing (suite)

import DirectMeasurement
import Expect
import PartFixtures exposing (Run)
import Score.Hand exposing (Hand(..))
import Score.Key
import Score.KeyFinding as KeyFinding
import Score.Step exposing (Step)
import SightReading.Fingerprint as Fingerprint
import SightReading.HandTexture as HandTexture
import SightReading.IrregularTuplets as IrregularTuplets
import SightReading.Measured as Measured exposing (Measured)
import SightReading.Part as Part
import SightReading.Pattern as Pattern
import Test exposing (Test, describe, test)


{-| Each measurement combined from the parts of a run's measures is checked against the same measurement of all the run's steps,
for every run of each fixture piece.
-}
suite : Test
suite =
    describe "SightReading.Measured"
        [ eachPiece "patternIds" "finds the patterns of all the steps" (\run -> Measured.patternIds (Measured.key (measuredOf run)) (measuredOf run)) (List.concat >> Pattern.present)
        , eachPiece "handPatternIds" "finds the patterns of each hand's part alone" (\run -> Measured.handPatternIds (measuredOf run)) handPatternIdsOf
        , eachPiece "key" "finds the key of all the notes" (measuredOf >> Measured.key) (List.concat >> KeyFinding.ofSteps)
        , eachPiece "ofParts" "finds the right hand's range" (measuredOf >> .rightRange) (List.concat >> DirectMeasurement.rangeOf RightHand)
        , eachPiece "ofParts" "finds the left hand's range" (measuredOf >> .leftRange) (List.concat >> DirectMeasurement.rangeOf LeftHand)
        , eachPiece "longestLeap" "finds the longest leap of either hand" (measuredOf >> Measured.longestLeap) (\run -> max (DirectMeasurement.longestLeap RightHand (List.concat run)) (DirectMeasurement.longestLeap LeftHand (List.concat run)))
        , eachPiece "busiestHalfNote" "finds the busiest half note of both hands" (measuredOf >> Measured.busiestHalfNote) (List.concat >> HandTexture.busiestHalfNote [ RightHand, LeftHand ])
        , eachPiece "longestIrregularTuplet" "finds the longest irregular tuplet" (measuredOf >> Measured.longestIrregularTuplet) (List.concat >> IrregularTuplets.longest)
        , eachPiece "mostHeld" "finds the most notes the right hand holds" (measuredOf >> Measured.mostHeld RightHand) (List.concat >> DirectMeasurement.mostHeld RightHand)
        , eachPiece "mostHeld" "finds the most notes the left hand holds" (measuredOf >> Measured.mostHeld LeftHand) (List.concat >> DirectMeasurement.mostHeld LeftHand)
        , eachPiece "fingerprint" "gives the fingerprint of the measures' prints" (measuredOf >> Measured.fingerprint) (List.map Fingerprint.ofMeasure >> Fingerprint.ofRun)
        , handFitTests
        ]


eachPiece : String -> String -> (Run -> a) -> (List (List Step) -> a) -> Test
eachPiece name description combined direct =
    describe (name ++ " " ++ description)
        (List.map
            (\( pieceName, steps ) ->
                test ("for every run of " ++ pieceName) <|
                    \_ ->
                        PartFixtures.runs steps
                            |> List.map combined
                            |> Expect.equal (List.map direct (PartFixtures.runs steps))
            )
            PartFixtures.pieces
        )


measuredOf : Run -> Measured
measuredOf run =
    Measured.ofParts (List.filterMap Part.ofSteps run)


handPatternIdsOf : Run -> Maybe Measured.HandPatternIds
handPatternIdsOf run =
    let
        steps =
            List.concat run
    in
    if DirectMeasurement.rangeOf RightHand steps /= Nothing && DirectMeasurement.rangeOf LeftHand steps /= Nothing then
        Just { right = Pattern.presentWithin (KeyFinding.ofSteps steps) (inHand RightHand steps), left = Pattern.presentWithin (KeyFinding.ofSteps steps) (inHand LeftHand steps) }

    else
        Nothing


inHand : Hand -> List Step -> List Step
inHand hand =
    List.map (\step -> { step | notes = List.filter (\note -> note.hand == hand) step.notes, rests = List.filter (\rest -> rest.hand == hand) step.rests })


handFitTests : Test
handFitTests =
    describe "handFit"
        (List.concatMap
            (\( setting, settingName ) ->
                List.map
                    (\hand ->
                        eachPiece (settingName ++ ", " ++ Debug.toString hand)
                            "gives the hand's measurements of all the steps"
                            (\run -> Measured.handFit setting (keyOf run) hand (measuredOf run))
                            (\run -> DirectMeasurement.handFit setting (keyOf run) hand (List.concat run))
                    )
                    [ RightHand, LeftHand ]
            )
            [ ( { notesPerMeasure = 3.5, hasPickup = False, tiedIn = [], leadsOn = [] }, "without a pickup" )
            , ( { notesPerMeasure = 3.5, hasPickup = True, tiedIn = [ LeftHand ], leadsOn = [ RightHand ] }, "with a pickup and edges" )
            ]
        )


keyOf : Run -> Maybe Score.Key.Key
keyOf run =
    KeyFinding.ofSteps (List.concat run)
