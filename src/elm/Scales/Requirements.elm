module Scales.Requirements exposing (find, forLevel, minorFormsAt)

{-| The scales and arpeggios each level asks for, following the ABRSM requirements for the matching grade.
-}

import Scales.Item as Item exposing (Hands(..), Inversion(..), Item, MinorForm(..), Motion(..), Range(..), Shape(..), Tonality(..))
import Scales.Level as Level
import Score.Hand exposing (Hand(..))
import Score.Key as Key exposing (Letter(..), Spelling)


{-| The major and minor keys that one cell of the requirements names.
-}
type alias Keys =
    { majors : List Spelling
    , minors : List Spelling
    }


{-| Every item the level asks for, in the order they are listed on the scales level's page.
-}
forLevel : Int -> List Item
forLevel level =
    case level of
        0 ->
            List.concat
                [ scalesOneHand level (Octaves 1) { majors = [ c ], minors = [ d ] }
                , contraryMotionScales Fifth { majors = [ c ], minors = [] }
                , arpeggiosOneHand Fifth { majors = [ c ], minors = [ d ] }
                ]

        1 ->
            List.concat
                [ scalesOneHand level (Octaves 2) { majors = [ g, f ], minors = [ a, d ] }
                , scalesTogether level (Octaves 1) { majors = [ c ], minors = [] }
                , contraryMotionScales (Octaves 1) { majors = [ c ], minors = [] }
                , arpeggiosOneHand (Octaves 1) { majors = [ g ], minors = [ a ] }
                ]

        2 ->
            List.concat
                [ scalesOneHand level (Octaves 2) { majors = [ d, a ], minors = [ e, g ] }
                , scalesTogether level (Octaves 2) { majors = [ g, f ], minors = [ a, d ] }
                , contraryMotionScales (Octaves 2) { majors = [ c ], minors = [] }
                , oneHandEach (\hand -> { shape = Chromatic, start = d, hands = OneHand hand, range = Octaves 1 })
                , arpeggiosOneHand (Octaves 2) { majors = [ d, a ], minors = [ e, g ] }
                ]

        3 ->
            List.concat
                [ scalesOneHand level (Octaves 2) { majors = [ bFlat, eFlat ], minors = [ b, c ] }
                , scalesTogether level (Octaves 2) { majors = [ d, a ], minors = [ e, g ] }
                , contraryMotionScales (Octaves 2) { majors = [ e ], minors = [] }
                , [ chromatic Contrary { left = d, right = d } (Octaves 1) ]
                , arpeggiosTogether RootPosition (Octaves 2) { majors = [ d, a ], minors = [ e, g ] }
                , arpeggiosOneHand (Octaves 2) { majors = [ bFlat, eFlat ], minors = [ b, c ] }
                ]

        4 ->
            List.concat
                [ scalesOneHand level (Octaves 2) { majors = [ b, fSharp, aFlat ], minors = [ fSharp, f ] }
                , scalesTogether level (Octaves 2) { majors = [ bFlat, eFlat ], minors = [ b, c ] }
                , contraryMotionScales (Octaves 2) { majors = [ eFlat ], minors = [ c ] }
                , [ chromatic Similar { left = fSharp, right = fSharp } (Octaves 2) ]
                , arpeggiosTogether RootPosition (Octaves 2) { majors = [ bFlat, eFlat ], minors = [ b, c ] }
                , arpeggiosOneHand (Octaves 2) { majors = [ b, fSharp, aFlat ], minors = [ fSharp, f ] }
                ]

        5 ->
            List.concat
                [ scalesOneHand level (Octaves 2) { majors = [ aFlat ], minors = [ f ] }
                , scalesTogether level (Octaves 2) { majors = [ a, e, b, fSharp, dFlat ], minors = [ fSharp, cSharp, gSharp, eFlat, bFlat ] }
                , contraryMotionScales (Octaves 2) { majors = [ dFlat ], minors = [ cSharp ] }
                , [ chromatic Contrary { left = fSharp, right = aSharp } (Octaves 2) ]
                , arpeggiosTogether RootPosition (Octaves 2) { majors = [ a, e, b, fSharp, aFlat, dFlat ], minors = [ fSharp, cSharp, gSharp, eFlat, f, bFlat ] }
                , oneHandEach (\hand -> { shape = DiminishedSeventh, start = b, hands = OneHand hand, range = Octaves 2 })
                ]

        6 ->
            List.concat
                [ scalesTogether level (Octaves 4) levelSixKeys
                , contraryMotionScales (Octaves 2) levelSixKeys
                , List.map (\start -> chromatic Similar { left = start, right = start } (Octaves 4)) [ gSharp, b ]
                , arpeggiosTogether RootPosition (Octaves 4) levelSixKeys
                , List.map (togetherFourOctaves DominantSeventh) levelSixKeys.majors
                , List.map (togetherFourOctaves DiminishedSeventh) [ gSharp, b ]
                ]

        7 ->
            List.concat
                [ scalesTogether level (Octaves 4) levelSevenKeys
                , scalesApart rightOnThirdDegree levelSevenKeys
                , contraryMotionScales (Octaves 2) levelSevenKeys
                , [ chromatic Contrary { left = cSharp, right = e } (Octaves 2) ]
                , arpeggiosTogether FirstInversion (Octaves 4) levelSevenKeys
                , oneHandEach (\hand -> { shape = ScaleInThirds, start = g, hands = OneHand hand, range = Octaves 2 })
                , List.map (togetherFourOctaves DominantSeventh) levelSevenKeys.majors
                , List.map (togetherFourOctaves DiminishedSeventh) [ bFlat, e ]
                ]

        8 ->
            List.concat
                [ scalesTogether level (Octaves 4) levelEightKeys
                , scalesApart leftOnThirdDegree levelEightKeys
                , contraryMotionScales (Octaves 2) levelEightKeys
                , [ chromatic Similar { left = eFlat, right = c } (Octaves 4) ]
                , arpeggiosTogether SecondInversion (Octaves 4) levelEightKeys
                , oneHandEach (\hand -> { shape = ScaleInThirds, start = eFlat, hands = OneHand hand, range = Octaves 2 })
                , oneHandEach (\hand -> { shape = ScaleInSixths, start = c, hands = OneHand hand, range = Octaves 2 })
                , List.map (togetherFourOctaves WholeTone) [ eFlat, c ]
                , List.map (togetherFourOctaves DominantSeventh) levelEightKeys.majors
                , List.map (togetherFourOctaves DiminishedSeventh) [ eFlat, c ]
                ]

        _ ->
            []


{-| The item of any level with the given id.
-}
find : String -> Maybe Item
find itemId =
    List.concatMap forLevel Level.all
        |> List.filter (\item -> Item.id item == itemId)
        |> List.head


{-| The forms a level's minor scales are written in, apart from contrary-motion scales and scales a third or a sixth apart, which always use the harmonic form.
-}
minorFormsAt : Int -> List MinorForm
minorFormsAt level =
    if level <= 2 then
        [ Natural ]

    else if level <= 5 then
        [ Harmonic ]

    else
        [ Harmonic, Melodic ]


levelSixKeys : Keys
levelSixKeys =
    { majors = [ d, f, aFlat, b ], minors = [ d, f, gSharp, b ] }


levelSevenKeys : Keys
levelSevenKeys =
    { majors = [ dFlat, e, g, bFlat ], minors = [ cSharp, e, g, bFlat ] }


levelEightKeys : Keys
levelEightKeys =
    { majors = [ c, eFlat, fSharp, a ], minors = [ c, eFlat, fSharp, a ] }



-- Building the items of one cell


scalesOneHand : Int -> Range -> Keys -> List Item
scalesOneHand level range keys =
    tonalities (minorFormsAt level) keys
        |> List.concatMap (\( tonality, key ) -> oneHandEach (\hand -> { shape = Scale tonality, start = key, hands = OneHand hand, range = range }))


scalesTogether : Int -> Range -> Keys -> List Item
scalesTogether level range keys =
    tonalities (minorFormsAt level) keys
        |> List.map (\( tonality, key ) -> together Similar (Scale tonality) key range)


contraryMotionScales : Range -> Keys -> List Item
contraryMotionScales range keys =
    tonalities [ Harmonic ] keys
        |> List.map (\( tonality, key ) -> together Contrary (Scale tonality) key range)


{-| Scales a third or a sixth apart, given where each hand starts in the key, always in four octaves.
-}
scalesApart : (Tonality -> Spelling -> { left : Spelling, right : Spelling }) -> Keys -> List Item
scalesApart startsIn keys =
    tonalities [ Harmonic ] keys
        |> List.map (\( tonality, key ) -> { shape = Scale tonality, start = key, hands = Together Similar (startsIn tonality key), range = Octaves 4 })


arpeggiosOneHand : Range -> Keys -> List Item
arpeggiosOneHand range keys =
    tonalities [ arpeggioMinorForm ] keys
        |> List.concatMap (\( tonality, key ) -> oneHandEach (\hand -> { shape = Arpeggio tonality RootPosition, start = key, hands = OneHand hand, range = range }))


arpeggiosTogether : Inversion -> Range -> Keys -> List Item
arpeggiosTogether inversion range keys =
    tonalities [ arpeggioMinorForm ] keys
        |> List.map (\( tonality, key ) -> together Similar (Arpeggio tonality inversion) key range)


{-| The one minor form every minor arpeggio is given, since an arpeggio has the same notes in every form.
-}
arpeggioMinorForm : MinorForm
arpeggioMinorForm =
    Natural


chromatic : Motion -> { left : Spelling, right : Spelling } -> Range -> Item
chromatic motion starts range =
    { shape = Chromatic, start = starts.left, hands = Together motion starts, range = range }


togetherFourOctaves : Shape -> Spelling -> Item
togetherFourOctaves shape start =
    together Similar shape start (Octaves 4)


together : Motion -> Shape -> Spelling -> Range -> Item
together motion shape start range =
    { shape = shape, start = start, hands = Together motion { left = start, right = start }, range = range }


{-| The same item for the right hand and then the left, since ABRSM asks for one-hand items with each hand separately.
-}
oneHandEach : (Hand -> Item) -> List Item
oneHandEach itemFor =
    [ itemFor RightHand, itemFor LeftHand ]


{-| Each major key, then each minor key in each of the given forms.
-}
tonalities : List MinorForm -> Keys -> List ( Tonality, Spelling )
tonalities forms keys =
    List.map (Tuple.pair Major) keys.majors
        ++ List.concatMap (\key -> List.map (\form -> ( Minor form, key )) forms) keys.minors



-- Where each hand starts in a scale a third or a sixth apart


rightOnThirdDegree : Tonality -> Spelling -> { left : Spelling, right : Spelling }
rightOnThirdDegree tonality key =
    { left = key, right = thirdDegree tonality key }


{-| Starts the left hand on the third degree and the right hand on the key note above it, as ABRSM's chromatic scale a sixth apart does.
-}
leftOnThirdDegree : Tonality -> Spelling -> { left : Spelling, right : Spelling }
leftOnThirdDegree tonality key =
    { left = thirdDegree tonality key, right = key }


{-| The third note of the key's scale: a major third above the key note in a major key and a minor third in a minor key.
-}
thirdDegree : Tonality -> Spelling -> Spelling
thirdDegree tonality key =
    let
        semitones =
            if tonality == Major then
                4

            else
                3

        letter =
            letterTwoAbove key.letter

        natural =
            { letter = letter, alteration = 0 }

        alteration =
            modBy 12 (Key.pitchClassOf key + semitones - Key.pitchClassOf natural + 6) - 6
    in
    { natural | alteration = alteration }


letterTwoAbove : Letter -> Letter
letterTwoAbove letter =
    case letter of
        C ->
            E

        D ->
            F

        E ->
            G

        F ->
            A

        G ->
            B

        A ->
            C

        B ->
            D



-- Key notes


c : Spelling
c =
    { letter = C, alteration = 0 }


d : Spelling
d =
    { letter = D, alteration = 0 }


e : Spelling
e =
    { letter = E, alteration = 0 }


f : Spelling
f =
    { letter = F, alteration = 0 }


g : Spelling
g =
    { letter = G, alteration = 0 }


a : Spelling
a =
    { letter = A, alteration = 0 }


b : Spelling
b =
    { letter = B, alteration = 0 }


cSharp : Spelling
cSharp =
    { letter = C, alteration = 1 }


fSharp : Spelling
fSharp =
    { letter = F, alteration = 1 }


gSharp : Spelling
gSharp =
    { letter = G, alteration = 1 }


aSharp : Spelling
aSharp =
    { letter = A, alteration = 1 }


dFlat : Spelling
dFlat =
    { letter = D, alteration = -1 }


eFlat : Spelling
eFlat =
    { letter = E, alteration = -1 }


aFlat : Spelling
aFlat =
    { letter = A, alteration = -1 }


bFlat : Spelling
bFlat =
    { letter = B, alteration = -1 }
