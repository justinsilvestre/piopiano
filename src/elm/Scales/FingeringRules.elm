module Scales.FingeringRules exposing (fingerOf)

{-| How a hand fingers each note of a shape, as the fingering source gives it. Fingers are numbered from 1 for the thumb to 5 for the little finger.
-}

import Scales.FingeringSource as Source
import Scales.Item exposing (Inversion(..), Item, MinorForm(..), Shape(..), Tonality(..))
import Scales.Ladder as Ladder
import Scales.Pitch exposing (Direction(..), Pitch)
import Score.Hand exposing (Hand(..))
import Score.Key as Key exposing (Letter(..), Spelling)


{-| The finger a hand plays a note with, given the direction the line is moving in when it leaves the note.
Shapes the source does not finger, and keys it does not list, have none.
-}
fingerOf : Item -> Hand -> Maybe (Direction -> Pitch -> Int)
fingerOf item hand =
    case item.shape of
        Scale tonality ->
            scaleAnchors tonality (keyName item.start)
                |> Maybe.map (\anchors -> scaleFinger item hand anchors)

        Arpeggio tonality inversion ->
            arpeggioRows tonality (keyName item.start)
                |> Maybe.andThen (List.drop (inversionIndex inversion) >> List.head)
                |> Maybe.map (\row -> arpeggioFinger item hand row)

        DominantSeventh ->
            Source.dominantSeventh (keyName item.start)
                |> Maybe.map (\thumbs -> thumbFinger item (forHand hand thumbs))

        DiminishedSeventh ->
            Source.diminishedSeventh (keyName item.start)
                |> Maybe.map (\thumbs -> thumbFinger item (forHand hand thumbs))

        Chromatic ->
            Just (\_ pitch -> chromaticFinger hand pitch)

        _ ->
            Nothing


scaleAnchors : Tonality -> String -> Maybe Source.Anchors
scaleAnchors tonality =
    case tonality of
        Major ->
            Source.majorScale

        Minor Harmonic ->
            Source.minorScale.harmonic

        Minor Melodic ->
            Source.minorScale.melodic

        Minor Natural ->
            Source.minorScale.melodic >> Maybe.map (\anchors -> { right = both anchors.right.down, left = both anchors.left.down })


both : String -> { up : String, down : String }
both note =
    { up = note, down = note }


{-| A scale is fingered in groups of three and four notes, the group of four ending on the fourth finger.
-}
scaleFinger : Item -> Hand -> Source.Anchors -> Direction -> Pitch -> Int
scaleFinger item hand anchors direction pitch =
    let
        ( anchor, fromAnchor ) =
            case hand of
                RightHand ->
                    ( anchors.right, [ 4, 1, 2, 3, 1, 2, 3 ] )

                LeftHand ->
                    ( anchors.left, [ 4, 3, 2, 1, 3, 2, 1 ] )

        anchorNote =
            case direction of
                Up ->
                    anchor.up

                Down ->
                    anchor.down
    in
    inCycle (ladderPitchClasses item direction) fromAnchor (pitchClassOfName anchorNote) pitch


{-| An arpeggio is fingered in groups of three, the right hand's ending and the left hand's starting on the source's third or fourth finger.
-}
arpeggioFinger : Item -> Hand -> Source.ArpeggioRow -> Direction -> Pitch -> Int
arpeggioFinger item hand ( right, left ) direction pitch =
    let
        ( ( note, finger ), fromAnchor ) =
            case hand of
                RightHand ->
                    ( right, \k -> [ k, 1, 2 ] )

                LeftHand ->
                    ( left, \k -> [ k, 2, 1 ] )
    in
    inCycle (ladderPitchClasses item direction) (fromAnchor finger) (pitchClassOfName note) pitch


{-| A seventh chord is fingered in groups of four, starting from the thumb: 1 2 3 4 in the right hand and, going up, 4 3 2 1 in the left.
-}
thumbFinger : Item -> ( Hand, String ) -> Direction -> Pitch -> Int
thumbFinger item ( hand, thumb ) direction pitch =
    let
        fromThumb =
            case hand of
                RightHand ->
                    [ 1, 2, 3, 4 ]

                LeftHand ->
                    [ 1, 4, 3, 2 ]
    in
    inCycle (ladderPitchClasses item direction) fromThumb (pitchClassOfName thumb) pitch


forHand : Hand -> { right : String, left : String } -> ( Hand, String )
forHand hand thumbs =
    case hand of
        RightHand ->
            ( hand, thumbs.right )

        LeftHand ->
            ( hand, thumbs.left )


{-| The third finger on every black key; on white keys the thumb, except the second finger on C and F in the right hand and on E and B in the left.
-}
chromaticFinger : Hand -> Pitch -> Int
chromaticFinger hand pitch =
    let
        pitchClass =
            Key.pitchClassOf pitch.spelling
    in
    if List.member pitchClass [ 1, 3, 6, 8, 10 ] then
        3

    else if List.member pitchClass (secondFingerKeys hand) then
        2

    else
        1


secondFingerKeys : Hand -> List Int
secondFingerKeys hand =
    case hand of
        RightHand ->
            [ 0, 5 ]

        LeftHand ->
            [ 4, 11 ]


{-| The finger of a note found by how many notes of the shape it lies above the anchor, counting round the octave.
-}
inCycle : List Int -> List Int -> Int -> Pitch -> Int
inCycle pitchClasses fromAnchor anchor pitch =
    let
        indexOf pitchClass =
            List.indexedMap Tuple.pair pitchClasses
                |> List.filter (\( _, each ) -> each == pitchClass)
                |> List.head
                |> Maybe.map Tuple.first
                |> Maybe.withDefault 0

        distance =
            modBy (List.length pitchClasses) (indexOf (Key.pitchClassOf pitch.spelling) - indexOf anchor)
    in
    List.drop distance fromAnchor |> List.head |> Maybe.withDefault 1


{-| The pitch classes of one octave of the shape, in order, as written going in the given direction.
-}
ladderPitchClasses : Item -> Direction -> List Int
ladderPitchClasses item direction =
    let
        ladder =
            Ladder.forShape item.shape item.start item.start
    in
    List.range 0 (ladder.perOctave - 1)
        |> List.map (\rung -> Key.pitchClassOf (ladder.at direction rung).spelling)


arpeggioRows : Tonality -> String -> Maybe (List Source.ArpeggioRow)
arpeggioRows tonality =
    case tonality of
        Major ->
            Source.arpeggio.major

        Minor _ ->
            Source.arpeggio.minor


inversionIndex : Inversion -> Int
inversionIndex inversion =
    case inversion of
        RootPosition ->
            0

        FirstInversion ->
            1

        SecondInversion ->
            2


{-| A key's name as the source tables write it, such as "F#" or "Bb".
-}
keyName : Spelling -> String
keyName spelling =
    letterName spelling.letter
        ++ (if spelling.alteration > 0 then
                String.repeat spelling.alteration "#"

            else
                String.repeat (negate spelling.alteration) "b"
           )


pitchClassOfName : String -> Int
pitchClassOfName name =
    let
        letter =
            String.left 1 name

        alteration =
            String.length (String.filter ((==) '#') name) - String.length (String.filter ((==) 'b') (String.dropLeft 1 name))
    in
    modBy 12 (letterPitchClass letter + alteration)


letterPitchClass : String -> Int
letterPitchClass letter =
    case letter of
        "D" ->
            2

        "E" ->
            4

        "F" ->
            5

        "G" ->
            7

        "A" ->
            9

        "B" ->
            11

        _ ->
            0


letterName : Letter -> String
letterName letter =
    case letter of
        C ->
            "C"

        D ->
            "D"

        E ->
            "E"

        F ->
            "F"

        G ->
            "G"

        A ->
            "A"

        B ->
            "B"
