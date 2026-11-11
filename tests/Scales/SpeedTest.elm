module Scales.SpeedTest exposing (suite)

import Expect
import Scales.Item exposing (Hands(..), Inversion(..), Item, Motion(..), Range(..), Shape(..), Tonality(..))
import Scales.Level as Level
import Scales.Speed as Speed
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..), Spelling)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Scales.Speed"
        [ describe "notesPerSecond comes to the table's speed"
            (List.concatMap columnTests
                [ ( "for scales", scale, [ 1.8, 2.0, 2.2, 2.7, 3.3, 4.0, 4.8, 5.3, 5.9 ] )
                , ( "for contrary-motion scales", contraryScale, [ 1.8, 2.0, 2.2, 2.7, 3.3, 4.0, 4.8, 5.3, 5.9 ] )
                , ( "for chromatic contrary-motion scales a third apart", chromaticContraryAThirdApart, [ 1.8, 2.0, 2.2, 2.7, 3.3, 4.0, 4.8, 5.3, 5.9 ] )
                , ( "for whole-tone scales", wholeTone, [ 1.8, 2.0, 2.2, 2.7, 3.3, 4.0, 4.8, 5.3, 5.9 ] )
                , ( "for arpeggios", arpeggio, [ 1.7, 1.9, 2.1, 2.4, 2.7, 2.9, 3.3, 3.7, 4.4 ] )
                , ( "for dominant sevenths", dominantSeventh, [ 1.7, 1.9, 2.1, 2.4, 2.7, 2.9, 3.3, 3.7, 4.4 ] )
                , ( "for diminished sevenths", diminishedSeventh, [ 1.7, 1.9, 2.1, 2.4, 2.7, 2.9, 3.3, 3.7, 4.4 ] )
                ]
                ++ List.concatMap (columnTestsFrom 7)
                    [ ( "for scales a third apart", scaleAThirdApart, [ 4.0, 4.0 ] )
                    , ( "for chromatic scales a sixth apart", chromaticASixthApart, [ 4.0, 4.0 ] )
                    , ( "for scales in thirds", scaleInThirds, [ 3.1, 3.5 ] )
                    ]
                ++ columnTestsFrom 8 ( "for scales in sixths", scaleInSixths, [ 3.6 ] )
            )
        , describe "beatsPerMinute"
            [ test "counts quarter-note beats at Level 4" <|
                \_ ->
                    Speed.beatsPerMinute 4 scale
                        |> Expect.equal 100
            , test "counts half-note beats at Level 5" <|
                \_ ->
                    Speed.beatsPerMinute 5 arpeggio
                        |> Expect.equal 44
            , test "gives ABRSM's beat for arpeggios at the Initial level" <|
                \_ ->
                    Speed.beatsPerMinute 0 arpeggio
                        |> Expect.equal 52
            , test "gives ABRSM's beat for scales in thirds at Level 8" <|
                \_ ->
                    Speed.beatsPerMinute 8 scaleInThirds
                        |> Expect.equal 52
            ]
        ]


columnTests : ( String, Item, List Float ) -> List Test
columnTests =
    columnTestsFrom 0


columnTestsFrom : Int -> ( String, Item, List Float ) -> List Test
columnTestsFrom firstLevel ( label, item, speeds ) =
    List.indexedMap
        (\index speed ->
            test (label ++ " at " ++ Level.name (firstLevel + index)) <|
                \_ ->
                    Speed.notesPerSecond (firstLevel + index) item
                        |> Expect.within (Expect.Absolute 0.05) speed
        )
        speeds


scale : Item
scale =
    together Similar (Scale Major) (natural C) (natural C)


contraryScale : Item
contraryScale =
    together Contrary (Scale Major) (natural C) (natural C)


chromaticContraryAThirdApart : Item
chromaticContraryAThirdApart =
    together Contrary Chromatic (sharp F) (sharp A)


wholeTone : Item
wholeTone =
    together Similar WholeTone (natural C) (natural C)


arpeggio : Item
arpeggio =
    together Similar (Arpeggio Major RootPosition) (natural C) (natural C)


dominantSeventh : Item
dominantSeventh =
    together Similar DominantSeventh (natural C) (natural C)


diminishedSeventh : Item
diminishedSeventh =
    { shape = DiminishedSeventh, start = natural B, hands = OneHand RightHand, range = Octaves 2 }


scaleAThirdApart : Item
scaleAThirdApart =
    together Similar (Scale Major) (natural G) (natural B)


chromaticASixthApart : Item
chromaticASixthApart =
    together Similar Chromatic (flat E) (natural C)


scaleInThirds : Item
scaleInThirds =
    { shape = ScaleInThirds, start = natural G, hands = OneHand RightHand, range = Octaves 2 }


scaleInSixths : Item
scaleInSixths =
    { shape = ScaleInSixths, start = natural C, hands = OneHand LeftHand, range = Octaves 2 }


together : Motion -> Shape -> Spelling -> Spelling -> Item
together motion shape left right =
    { shape = shape, start = left, hands = Together motion { left = left, right = right }, range = Octaves 2 }


natural : Letter -> Spelling
natural letter =
    { letter = letter, alteration = 0 }


sharp : Letter -> Spelling
sharp letter =
    { letter = letter, alteration = 1 }


flat : Letter -> Spelling
flat letter =
    { letter = letter, alteration = -1 }
