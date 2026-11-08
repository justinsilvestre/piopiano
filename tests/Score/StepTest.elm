module Score.StepTest exposing (suite)

import Expect
import Json.Decode as Decode
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Articulation(..), Clef(..), NoteValue(..), Ornament(..))
import Score.Step as Step exposing (Note, Step)
import Test exposing (Test, describe, test)


fullNote : String
fullNote =
    """{ "midi": 61, "hand": "right", "duration": 0.375, "tiedFromPrevious": false,
         "spelling": { "letter": "D", "alter": -1 }, "voice": 5, "value": "quarter", "dots": 1,
         "tuplet": 3, "articulations": ["staccato", "fermata"], "ornament": "trill", "octaveShift": -1, "isSpread": true }"""


plainNote : String
plainNote =
    """{ "midi": 60, "hand": "left", "duration": 0.25, "tiedFromPrevious": false,
         "spelling": { "letter": "C", "alter": 0 }, "voice": 1, "value": "breve", "dots": 0,
         "articulations": ["stopped"], "ornament": "schleifer" }"""


wholeMeasureRest : String
wholeMeasureRest =
    """{ "hand": "left", "durationWholeNotes": 0.75, "value": "whole", "dots": 0, "wholeMeasure": true }"""


stepJson : String -> String -> String -> String
stepJson clefs notes rests =
    """[{ "index": 0, "measureIndex": 0, "measureNumber": 1, "timestamp": 0, "measureStart": 0,
          "beatLength": 0.25, "bpm": 120, "keySignature": { "fifths": 0, "mode": null },
          "timeSignature": { "beats": 3, "beatType": 4 }, "clefs": """
        ++ clefs
        ++ """, "notes": ["""
        ++ notes
        ++ """], "rests": ["""
        ++ rests
        ++ "] }]"


decodedStep : Maybe Step
decodedStep =
    stepJson """{ "upper": "treble", "lower": "bass" }""" (fullNote ++ "," ++ plainNote) wholeMeasureRest
        |> Decode.decodeString Step.listDecoder
        |> Result.toMaybe
        |> Maybe.andThen List.head


firstNote : Maybe Note
firstNote =
    decodedStep |> Maybe.andThen (.notes >> List.head)


secondNote : Maybe Note
secondNote =
    decodedStep |> Maybe.andThen (.notes >> List.drop 1 >> List.head)


suite : Test
suite =
    describe "Score.Step.listDecoder"
        [ describe "for a step"
            [ test "reads the time signature" <|
                \_ -> Expect.equal (Just { beats = 3, beatType = 4 }) (Maybe.map .timeSignature decodedStep)
            , test "reads the clefs" <|
                \_ -> Expect.equal (Just { upper = Treble, lower = Bass }) (Maybe.map .clefs decodedStep)
            , test "reads an unknown clef as another clef" <|
                \_ ->
                    stepJson """{ "upper": "alto", "lower": "bass" }""" plainNote ""
                        |> Decode.decodeString Step.listDecoder
                        |> Result.map (List.map (.clefs >> .upper))
                        |> Expect.equal (Ok [ OtherClef ])
            , test "reads the rests" <|
                \_ ->
                    Expect.equal
                        (Just [ { hand = LeftHand, durationWholeNotes = 0.75, value = Whole, dots = 0, wholeMeasure = True } ])
                        (Maybe.map .rests decodedStep)
            ]
        , describe "for a fully marked note"
            [ test "keeps the MIDI number" <|
                \_ -> Expect.equal (Just 61) (Maybe.map .midi firstNote)
            , test "keeps the duration" <|
                \_ -> Expect.equal (Just 0.375) (Maybe.map .durationWholeNotes firstNote)
            , test "reads the spelling" <|
                \_ -> Expect.equal (Just { letter = "D", alter = -1 }) (Maybe.map .spelling firstNote)
            , test "reads the voice" <|
                \_ -> Expect.equal (Just 5) (Maybe.map .voice firstNote)
            , test "reads the value" <|
                \_ -> Expect.equal (Just Quarter) (Maybe.map .value firstNote)
            , test "reads the dots" <|
                \_ -> Expect.equal (Just 1) (Maybe.map .dots firstNote)
            , test "reads the tuplet" <|
                \_ -> Expect.equal (Just (Just 3)) (Maybe.map .tuplet firstNote)
            , test "reads the articulations" <|
                \_ -> Expect.equal (Just [ Staccato, Fermata ]) (Maybe.map .articulations firstNote)
            , test "reads the octave shift" <|
                \_ -> Expect.equal (Just -1) (Maybe.map .octaveShift firstNote)
            , test "reads the spread marking" <|
                \_ -> Expect.equal (Just True) (Maybe.map .isSpread firstNote)
            , test "reads the ornament" <|
                \_ -> Expect.equal (Just (Just Trill)) (Maybe.map .ornament firstNote)
            ]
        , describe "for a note with missing or unknown markings"
            [ test "reads an absent octave shift as none" <|
                \_ -> Expect.equal (Just 0) (Maybe.map .octaveShift secondNote)
            , test "reads an absent tuplet as none" <|
                \_ -> Expect.equal (Just Nothing) (Maybe.map .tuplet secondNote)
            , test "reads an unknown value as another value" <|
                \_ -> Expect.equal (Just OtherValue) (Maybe.map .value secondNote)
            , test "drops unknown articulations" <|
                \_ -> Expect.equal (Just []) (Maybe.map .articulations secondNote)
            , test "reads an unknown ornament as none" <|
                \_ -> Expect.equal (Just Nothing) (Maybe.map .ornament secondNote)
            , test "reads a null ornament as none" <|
                \_ ->
                    stepJson """{ "upper": "treble", "lower": "bass" }""" (String.replace "\"schleifer\"" "null" plainNote) ""
                        |> Decode.decodeString Step.listDecoder
                        |> Result.map (List.concatMap (.notes >> List.map .ornament))
                        |> Expect.equal (Ok [ Nothing ])
            , test "reads every grace-note marker" <|
                \_ ->
                    stepJson """{ "upper": "treble", "lower": "bass" }""" (String.replace "schleifer" "grace" plainNote) ""
                        |> Decode.decodeString Step.listDecoder
                        |> Result.map (List.concatMap (.notes >> List.map .ornament))
                        |> Expect.equal (Ok [ Just GraceNotes ])
            ]
        ]
