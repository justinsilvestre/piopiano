module Score.Key exposing
    ( Key, Letter(..), Spelling, ChosenKey(..)
    , ofSteps, ofPiece, shown, isSameKey
    , name, choices
    , encodeChosen, chosenDecoder
    )

{-| The key of a piece or a section: the scale and central note its music is built around.


# Types

@docs Key, Letter, Spelling, ChosenKey


# Working out keys

@docs ofSteps, ofPiece, shown, isSameKey


# Presenting keys

@docs name, choices


# Storage

@docs encodeChosen, chosenDecoder

-}

import Dict
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import List.Extra
import Score.KeyProfile as KeyProfile exposing (KeyProfile)
import Score.KeySignature as KeySignature exposing (Mode(..))
import Score.Step exposing (Note, Step)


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


{-| The key of a range of steps, such as a section, or nothing when no key stands out clearly.
-}
ofSteps : List Step -> Maybe Key
ofSteps steps =
    let
        struck =
            List.concatMap struckNotes steps
    in
    if soundingLength struck < minimumWholeNotes then
        Nothing

    else
        let
            fifths =
                predominantFifths struck
        in
        bestCandidate (candidates fifths (pitchClassDurations struck))
            |> Maybe.map (spell fifths)


{-| The key of a whole piece: taken from the score when it states the mode of its opening signature,
and otherwise worked out with the most weight on how the piece begins and ends.
-}
ofPiece : List Step -> Maybe Key
ofPiece steps =
    case List.head steps |> Maybe.andThen statedKey of
        Nothing ->
            detectedKeyOfPiece steps

        stated ->
            stated


{-| The reference distributions that measured pitch classes are compared with.
-}
profile : KeyProfile
profile =
    KeyProfile.aardenEssen


{-| How much is added to the correlation of the two keys that match the key signature in effect.
-}
signatureBonus : Float
signatureBonus =
    0.1


{-| How far the best key's score must stand above the next best's for a key to be shown.
-}
margin : Float
margin =
    0.05


{-| The shortest stretch of music, in whole notes from the first note's start to the last note's end,
whose key is worked out.
-}
minimumWholeNotes : Float
minimumWholeNotes =
    2


{-| The share of a piece's length that counts as its opening, and likewise as its closing.
-}
outerShare : Float
outerShare =
    0.15


type alias Candidate =
    { pitchClass : Int
    , mode : Mode
    , score : Float
    }


{-| The notes struck at a step, leaving out continuations of tied notes,
since a tie's first note already carries the combined length.
-}
struckNotes : Step -> List ( Step, Note )
struckNotes step =
    step.notes
        |> List.filter (not << .tiedFromPrevious)
        |> List.map (Tuple.pair step)


soundingLength : List ( Step, Note ) -> Float
soundingLength struck =
    Maybe.map2 (-)
        (List.maximum (List.map (\( step, note ) -> step.timestamp + note.durationWholeNotes) struck))
        (List.minimum (List.map (\( step, _ ) -> step.timestamp) struck))
        |> Maybe.withDefault 0


{-| How long each pitch class sounds in total, in whole notes, starting from C.
-}
pitchClassDurations : List ( Step, Note ) -> List Float
pitchClassDurations struck =
    List.range 0 11
        |> List.map
            (\pitchClass ->
                struck
                    |> List.filter (\( _, note ) -> modBy 12 note.midi == pitchClass)
                    |> List.map (\( _, note ) -> note.durationWholeNotes)
                    |> List.sum
            )


{-| The number of sharps or flats in the key signature under which the notes sound longest.
-}
predominantFifths : List ( Step, Note ) -> Int
predominantFifths struck =
    struck
        |> List.foldl
            (\( step, note ) -> Dict.update step.keySignature.fifths (Maybe.withDefault 0 >> (+) note.durationWholeNotes >> Just))
            Dict.empty
        |> Dict.toList
        |> List.Extra.maximumBy Tuple.second
        |> Maybe.map Tuple.first
        |> Maybe.withDefault 0


candidates : Int -> List Float -> List Candidate
candidates fifths durations =
    List.range 0 11
        |> List.concatMap (\pitchClass -> [ candidate fifths durations Major pitchClass, candidate fifths durations Minor pitchClass ])


candidate : Int -> List Float -> Mode -> Int -> Candidate
candidate fifths durations mode pitchClass =
    let
        reference =
            if mode == Major then
                profile.major

            else
                profile.minor

        bonus =
            if pitchClassOf (fromSignature mode fifths).tonic == pitchClass then
                signatureBonus

            else
                0
    in
    { pitchClass = pitchClass
    , mode = mode
    , score = KeyProfile.correlation durations (KeyProfile.rotated pitchClass reference) + bonus
    }


bestCandidate : List Candidate -> Maybe Candidate
bestCandidate all =
    case List.sortBy (\each -> -each.score) all of
        best :: runnerUp :: _ ->
            if best.score - runnerUp.score >= margin then
                Just best

            else
                Nothing

        _ ->
            Nothing


{-| Spells a key as the signature does when it is one of the signature's two keys,
and otherwise with as few sharps or flats as possible, leaning towards the signature's sharps or flats on a tie.
-}
spell : Int -> Candidate -> Key
spell fifths found =
    let
        options =
            List.range -7 7
                |> List.filter (\option -> pitchClassOf (fromSignature found.mode option).tonic == found.pitchClass)

        chosen =
            if List.member fifths options then
                fifths

            else
                options
                    |> List.Extra.minimumBy (\option -> ( abs option, leaningAway fifths option ))
                    |> Maybe.withDefault 0
    in
    fromSignature found.mode chosen


{-| 0 when a signature leans the same way as the predominant one (sharps when it has sharps, otherwise flats), and 1 otherwise.
-}
leaningAway : Int -> Int -> Int
leaningAway predominant option =
    if (option > 0) == (predominant > 0) then
        0

    else
        1


statedKey : Step -> Maybe Key
statedKey step =
    Maybe.map (\mode -> fromSignature mode step.keySignature.fifths) step.keySignature.mode


{-| The key the piece's opening and closing agree on, or else the key of the whole piece.
The opening and closing each cover a share of the piece's length, but never less than the minimum length a key needs.
-}
detectedKeyOfPiece : List Step -> Maybe Key
detectedKeyOfPiece steps =
    let
        timestamps =
            List.map .timestamp steps

        start =
            List.minimum timestamps |> Maybe.withDefault 0

        end =
            List.maximum timestamps |> Maybe.withDefault 0

        portion =
            max minimumWholeNotes (outerShare * (end - start))

        opening =
            ofSteps (List.filter (\step -> step.timestamp < start + portion) steps)

        closing =
            ofSteps (List.filter (\step -> step.timestamp >= end - portion) steps)
    in
    case ( opening, closing ) of
        ( Just openingKey, Just closingKey ) ->
            if isSameKey openingKey closingKey then
                opening

            else
                ofSteps steps

        _ ->
            ofSteps steps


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
