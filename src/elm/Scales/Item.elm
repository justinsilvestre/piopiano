module Scales.Item exposing
    ( Item, Shape(..), Tonality(..), MinorForm(..), Inversion(..), Hands(..), Motion(..), Range(..)
    , id, name, kinds
    )

{-| One scale or arpeggio that a scales level asks for: its shape, the note it starts from, the hands that play it, and how far it goes.

`start` is the key note, or the note that a chromatic, whole-tone, or diminished-seventh item is named from.
For a dominant seventh it is the key, and the notes are built from its dominant.
A hands-together item also gives the note each hand starts on, since the hands may start on different notes of the key, as in a scale a sixth apart.
In similar motion the right hand starts on the lowest note above the left hand's start with its spelling, so the same spelling means an octave apart.
In contrary motion the right hand starts at or above the left hand's start, so the same spelling means a unison.

@docs Item, Shape, Tonality, MinorForm, Inversion, Hands, Motion, Range
@docs id, name, kinds

-}

import Scales.Kind as Kind exposing (Kind(..))
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..), Spelling)


type alias Item =
    { shape : Shape
    , start : Spelling
    , hands : Hands
    , range : Range
    }


{-| A scale in thirds or sixths is played by one hand as a run of two-note chords: in thirds with the key note as the lower note, in sixths as the upper note.
-}
type Shape
    = Scale Tonality
    | ScaleInThirds
    | ScaleInSixths
    | Chromatic
    | WholeTone
    | Arpeggio Tonality Inversion
    | DominantSeventh
    | DiminishedSeventh


type Tonality
    = Major
    | Minor MinorForm


type MinorForm
    = Natural
    | Harmonic
    | Melodic


type Inversion
    = RootPosition
    | FirstInversion
    | SecondInversion


{-| One hand alone, or both hands together, with the spelling of each hand's starting note.
-}
type Hands
    = OneHand Hand
    | Together Motion { left : Spelling, right : Spelling }


type Motion
    = Similar
    | Contrary


{-| How far the item goes up before it comes back down: up to the fifth note above the start, or a number of octaves.
-}
type Range
    = Fifth
    | Octaves Int


{-| A stable id made from the item's parameters alone, never from a level, such as "scale.d-harmonic-minor.together.d.4-octaves".
Recorded attempts refer to items by this id, so an id must never change once shipped.
-}
id : Item -> String
id item =
    String.join "." [ shapeId item.shape item.start, handsId item.hands, rangeId item.range ]


shapeId : Shape -> Spelling -> String
shapeId shape start =
    case shape of
        Scale tonality ->
            "scale." ++ spellingId start ++ "-" ++ tonalityId tonality

        ScaleInThirds ->
            "scale-in-thirds." ++ spellingId start

        ScaleInSixths ->
            "scale-in-sixths." ++ spellingId start

        Chromatic ->
            "chromatic." ++ spellingId start

        WholeTone ->
            "whole-tone." ++ spellingId start

        Arpeggio tonality inversion ->
            inversionId inversion ++ "." ++ spellingId start ++ "-" ++ modeName tonality

        DominantSeventh ->
            "dominant-seventh." ++ spellingId start

        DiminishedSeventh ->
            "diminished-seventh." ++ spellingId start


tonalityId : Tonality -> String
tonalityId tonality =
    case tonality of
        Major ->
            "major"

        Minor form ->
            minorFormName form ++ "-minor"


inversionId : Inversion -> String
inversionId inversion =
    case inversion of
        RootPosition ->
            "arpeggio"

        FirstInversion ->
            "arpeggio-first-inversion"

        SecondInversion ->
            "arpeggio-second-inversion"


handsId : Hands -> String
handsId hands =
    case hands of
        OneHand RightHand ->
            "right"

        OneHand LeftHand ->
            "left"

        Together Similar starts ->
            "together." ++ startsId starts

        Together Contrary starts ->
            "contrary." ++ startsId starts


startsId : { left : Spelling, right : Spelling } -> String
startsId { left, right } =
    if left == right then
        spellingId left

    else
        "left-" ++ spellingId left ++ ".right-" ++ spellingId right


rangeId : Range -> String
rangeId range =
    case range of
        Fifth ->
            "fifth"

        Octaves 1 ->
            "1-octave"

        Octaves count ->
            String.fromInt count ++ "-octaves"


spellingId : Spelling -> String
spellingId spelling =
    String.toLower (letterName spelling.letter) ++ alterationName "-sharp" "-flat" spelling.alteration


{-| The item's full name, such as "G major scale, hands together, two octaves".
-}
name : Item -> String
name item =
    String.join ", " (namePhrases item ++ [ rangeName item.range ])


namePhrases : Item -> List String
namePhrases item =
    case item.hands of
        OneHand hand ->
            [ subject item, handName hand ]

        Together motion starts ->
            if starts.left /= starts.right && not (isKeyed item.shape) then
                [ shapeNoun item.shape ++ " " ++ relationName motion starts
                , "left hand from " ++ spellingName starts.left ++ " and right hand from " ++ spellingName starts.right
                ]

            else
                [ subject item, String.trimRight ("hands together " ++ relationName motion starts) ]


{-| Tells whether the item is named by its key, rather than by the note it starts from.
-}
isKeyed : Shape -> Bool
isKeyed shape =
    not (List.member shape [ Chromatic, WholeTone, DiminishedSeventh ])


subject : Item -> String
subject item =
    case item.shape of
        Scale tonality ->
            spellingName item.start ++ " " ++ tonalityName tonality ++ " scale"

        ScaleInThirds ->
            spellingName item.start ++ " major scale in thirds"

        ScaleInSixths ->
            spellingName item.start ++ " major scale in sixths"

        Arpeggio tonality inversion ->
            spellingName item.start ++ " " ++ modeName tonality ++ " arpeggio" ++ inversionName inversion

        DominantSeventh ->
            "Dominant seventh in " ++ spellingName item.start

        _ ->
            shapeNoun item.shape ++ " from " ++ spellingName item.start


shapeNoun : Shape -> String
shapeNoun shape =
    case shape of
        WholeTone ->
            "Whole-tone scale"

        DiminishedSeventh ->
            "Diminished seventh"

        _ ->
            "Chromatic scale"


tonalityName : Tonality -> String
tonalityName tonality =
    case tonality of
        Minor Natural ->
            "minor"

        Minor form ->
            minorFormName form ++ " minor"

        Major ->
            "major"


minorFormName : MinorForm -> String
minorFormName form =
    case form of
        Natural ->
            "natural"

        Harmonic ->
            "harmonic"

        Melodic ->
            "melodic"


{-| Names the mode alone, since an arpeggio has the same notes in every minor form.
-}
modeName : Tonality -> String
modeName tonality =
    case tonality of
        Major ->
            "major"

        Minor _ ->
            "minor"


inversionName : Inversion -> String
inversionName inversion =
    case inversion of
        RootPosition ->
            ""

        FirstInversion ->
            " in first inversion"

        SecondInversion ->
            " in second inversion"


{-| How the hands move and how far apart they start, or nothing for similar motion an octave apart.
-}
relationName : Motion -> { left : Spelling, right : Spelling } -> String
relationName motion starts =
    let
        apart =
            if starts.left == starts.right then
                ""

            else
                intervalName (letterSteps starts) ++ " apart"
    in
    case motion of
        Similar ->
            apart

        Contrary ->
            String.trimRight ("in contrary motion " ++ apart)


{-| How many letters the right hand's starting note is above the left hand's: 2 for a third, 5 for a sixth.
-}
letterSteps : { left : Spelling, right : Spelling } -> Int
letterSteps { left, right } =
    modBy 7 (letterIndex right.letter - letterIndex left.letter)


intervalName : Int -> String
intervalName steps =
    case steps of
        1 ->
            "a second"

        2 ->
            "a third"

        3 ->
            "a fourth"

        4 ->
            "a fifth"

        5 ->
            "a sixth"

        6 ->
            "a seventh"

        _ ->
            "an octave"


handName : Hand -> String
handName hand =
    case hand of
        RightHand ->
            "right hand"

        LeftHand ->
            "left hand"


rangeName : Range -> String
rangeName range =
    case range of
        Fifth ->
            "over a fifth"

        Octaves 1 ->
            "one octave"

        Octaves 2 ->
            "two octaves"

        Octaves 4 ->
            "four octaves"

        Octaves count ->
            String.fromInt count ++ " octaves"


spellingName : Spelling -> String
spellingName spelling =
    letterName spelling.letter ++ alterationName "♯" "♭" spelling.alteration


alterationName : String -> String -> Int -> String
alterationName sharpName flatName alteration =
    if alteration > 0 then
        String.repeat alteration sharpName

    else
        String.repeat -alteration flatName


letterName : Letter -> String
letterName letter =
    String.slice (letterIndex letter) (letterIndex letter + 1) "CDEFGAB"


letterIndex : Letter -> Int
letterIndex letter =
    case letter of
        C ->
            0

        D ->
            1

        E ->
            2

        F ->
            3

        G ->
            4

        A ->
            5

        B ->
            6


{-| The kinds the item belongs to. The first is the kind it is shown under; a level check treats an item as an example of each of its kinds.
-}
kinds : Item -> List Kind
kinds item =
    case item.shape of
        Scale tonality ->
            scaleKind item.hands :: minorFormKinds tonality

        ScaleInThirds ->
            [ Kind.ScaleInThirds ]

        ScaleInSixths ->
            [ Kind.ScaleInSixths ]

        Chromatic ->
            [ chromaticKind item.hands ]

        WholeTone ->
            [ WholeToneScale ]

        Arpeggio _ inversion ->
            [ arpeggioKind inversion item.hands ]

        DominantSeventh ->
            [ Kind.DominantSeventh ]

        DiminishedSeventh ->
            [ Kind.DiminishedSeventh ]


scaleKind : Hands -> Kind
scaleKind hands =
    case hands of
        OneHand _ ->
            ScaleOneHand

        Together Contrary _ ->
            ContraryMotionScale

        Together Similar starts ->
            if starts.left == starts.right then
                ScaleHandsTogether

            else if letterSteps starts == 2 then
                ScalesAThirdApart

            else
                ScalesASixthApart


minorFormKinds : Tonality -> List Kind
minorFormKinds tonality =
    case tonality of
        Minor Harmonic ->
            [ HarmonicMinorScale ]

        Minor Melodic ->
            [ MelodicMinorScale ]

        _ ->
            []


chromaticKind : Hands -> Kind
chromaticKind hands =
    case hands of
        OneHand _ ->
            ChromaticScale

        Together Contrary _ ->
            ChromaticContraryMotionScale

        Together Similar starts ->
            if starts.left == starts.right then
                ChromaticScaleHandsTogether

            else
                ChromaticScaleASixthApart


arpeggioKind : Inversion -> Hands -> Kind
arpeggioKind inversion hands =
    case ( inversion, hands ) of
        ( FirstInversion, _ ) ->
            ArpeggioFirstInversion

        ( SecondInversion, _ ) ->
            ArpeggioSecondInversion

        ( RootPosition, OneHand _ ) ->
            ArpeggioOneHand

        ( RootPosition, Together _ _ ) ->
            ArpeggioHandsTogether
