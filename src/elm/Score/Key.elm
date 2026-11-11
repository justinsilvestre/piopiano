module Score.Key exposing
    ( Key, Letter(..), Spelling, ChosenKey(..)
    , shown, isSameKey
    , name, choices, fromSignature, signatureOf, pitchClassOf
    , encodeChosen, chosenDecoder
    )

{-| The key of a piece or a section: the scale and central note its music is built around.
Finding the key of some music is done in `Score.KeyFinding`.


# Types

@docs Key, Letter, Spelling, ChosenKey


# Comparing keys

@docs shown, isSameKey


# Presenting and building keys

@docs name, choices, fromSignature, signatureOf, pitchClassOf


# Storage

@docs encodeChosen, chosenDecoder

-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.KeySignature as KeySignature exposing (Mode(..))


type alias Key =
    { tonic : Spelling
    , mode : Mode
    }


{-| A note name as written: a letter and how many semitones it is raised (positive) or lowered (negative).
-}
type alias Spelling =
    { letter : Letter
    , alteration : Int
    }


type Letter
    = C
    | D
    | E
    | F
    | G
    | A
    | B


{-| What the user picked in place of the key the app works out: a key of their own, or no key at all.
-}
type ChosenKey
    = ChoseKey Key
    | ChoseNoKey


{-| The key to show, given what the user chose, if anything, and the key the app worked out.
-}
shown : Maybe ChosenKey -> Maybe Key -> Maybe Key
shown chosen workedOut =
    case chosen of
        Just (ChoseKey key) ->
            Just key

        Just ChoseNoKey ->
            Nothing

        Nothing ->
            workedOut


{-| Whether two keys are the same, counting enharmonic spellings such as F♯ major and G♭ major as one key.
-}
isSameKey : Key -> Key -> Bool
isSameKey first second =
    first.mode == second.mode && pitchClassOf first.tonic == pitchClassOf second.tonic


{-| The number of semitones a note lies above the C below it.
-}
pitchClassOf : Spelling -> Int
pitchClassOf spelling =
    modBy 12 (letterSemitones spelling.letter + spelling.alteration)


letterSemitones : Letter -> Int
letterSemitones letter =
    case letter of
        C ->
            0

        D ->
            2

        E ->
            4

        F ->
            5

        G ->
            7

        A ->
            9

        B ->
            11


{-| The key's name in English, such as "F♯ major" or "D Dorian".
-}
name : Key -> String
name key =
    spellingName key.tonic ++ " " ++ modeName key.mode


spellingName : Spelling -> String
spellingName spelling =
    letterName spelling.letter ++ alterationName spelling.alteration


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


alterationName : Int -> String
alterationName alteration =
    if alteration > 0 then
        String.repeat alteration "♯"

    else
        String.repeat -alteration "♭"


modeName : Mode -> String
modeName mode =
    case mode of
        Major ->
            "major"

        Minor ->
            "minor"

        _ ->
            capitalize (KeySignature.modeToString mode)


capitalize : String -> String
capitalize text =
    String.toUpper (String.left 1 text) ++ String.dropLeft 1 text


{-| Every major and minor key with a key signature of up to seven sharps or flats, majors first,
each group ordered from most flats to most sharps.
-}
choices : List Key
choices =
    List.map (fromSignature Major) (List.range -7 7) ++ List.map (fromSignature Minor) (List.range -7 7)


{-| The key in the given mode whose signature has the given number of sharps (positive) or flats (negative),
such as D Dorian for no sharps or flats.
-}
fromSignature : Mode -> Int -> Key
fromSignature mode fifths =
    { tonic = spellingOnLineOfFifths (fifths + tonicFifthsAboveMajor mode), mode = mode }


{-| The key signature's sharps (positive) or flats (negative) of a key, if its tonic is spelled in one of the signatures `fromSignature` gives.
-}
signatureOf : Key -> Maybe Int
signatureOf key =
    List.range -7 7
        |> List.filter (\fifths -> (fromSignature key.mode fifths).tonic == key.tonic)
        |> List.head


{-| How many perfect fifths a mode's tonic lies above the tonic of the major key with the same signature.
-}
tonicFifthsAboveMajor : Mode -> Int
tonicFifthsAboveMajor mode =
    case mode of
        Lydian ->
            -1

        Major ->
            0

        Ionian ->
            0

        Mixolydian ->
            1

        Dorian ->
            2

        Minor ->
            3

        Aeolian ->
            3

        Phrygian ->
            4

        Locrian ->
            5


{-| The note a number of perfect fifths above C, counting downwards for negative numbers.
-}
spellingOnLineOfFifths : Int -> Spelling
spellingOnLineOfFifths fifths =
    let
        letters =
            [ F, C, G, D, A, E, B ]

        position =
            fifths + 1
    in
    { letter = letters |> List.drop (modBy 7 position) |> List.head |> Maybe.withDefault C
    , alteration = floorDivide position 7
    }


floorDivide : Int -> Int -> Int
floorDivide dividend divisor =
    floor (toFloat dividend / toFloat divisor)


{-| Encodes a choice as `"none"` or an object such as `{ "letter": "F", "alteration": 1, "mode": "major" }`.
-}
encodeChosen : ChosenKey -> Encode.Value
encodeChosen chosen =
    case chosen of
        ChoseNoKey ->
            Encode.string "none"

        ChoseKey key ->
            Encode.object
                [ ( "letter", Encode.string (letterName key.tonic.letter) )
                , ( "alteration", Encode.int key.tonic.alteration )
                , ( "mode", Encode.string (KeySignature.modeToString key.mode) )
                ]


chosenDecoder : Decoder ChosenKey
chosenDecoder =
    Decode.oneOf
        [ Decode.string
            |> Decode.andThen
                (\text ->
                    if text == "none" then
                        Decode.succeed ChoseNoKey

                    else
                        Decode.fail ("Unknown key choice: " ++ text)
                )
        , Decode.map ChoseKey keyDecoder
        ]


keyDecoder : Decoder Key
keyDecoder =
    Decode.map2 Key
        (Decode.map2 Spelling
            (Decode.field "letter" letterDecoder)
            (Decode.field "alteration" Decode.int)
        )
        (Decode.field "mode" KeySignature.modeDecoder)


letterDecoder : Decoder Letter
letterDecoder =
    Decode.string
        |> Decode.andThen
            (\text ->
                case List.filter (\letter -> letterName letter == text) [ C, D, E, F, G, A, B ] of
                    letter :: _ ->
                        Decode.succeed letter

                    [] ->
                        Decode.fail ("Unknown letter: " ++ text)
            )
