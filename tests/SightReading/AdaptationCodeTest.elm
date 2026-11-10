module SightReading.AdaptationCodeTest exposing (suite)

import Expect
import Score.Hand exposing (Hand(..))
import SightReading.AdaptationCode as AdaptationCode
import SightReading.Exercise exposing (Adaptation(..))
import Test exposing (Test, describe, test)


roundTrip : List Adaptation -> List Adaptation
roundTrip =
    AdaptationCode.fromAdaptations >> AdaptationCode.toAdaptations


suite : Test
suite =
    describe "SightReading.AdaptationCode"
        [ test "codes no adaptation as 0" <|
            \_ ->
                AdaptationCode.fromAdaptations []
                    |> Expect.equal 0
        , test "keeps a transposition" <|
            \_ ->
                roundTrip [ Transposed { semitones = -5, targetFifths = 7 } ]
                    |> Expect.equal [ Transposed { semitones = -5, targetFifths = 7 } ]
        , test "keeps one hand" <|
            \_ ->
                roundTrip [ OneHand LeftHand ]
                    |> Expect.equal [ OneHand LeftHand ]
        , test "keeps a transposition followed by one hand" <|
            \_ ->
                roundTrip [ Transposed { semitones = 6, targetFifths = -7 }, OneHand RightHand ]
                    |> Expect.equal [ Transposed { semitones = 6, targetFifths = -7 }, OneHand RightHand ]
        , test "keeps an augmentation and the top voice before a transposition and one hand" <|
            \_ ->
                roundTrip [ Augmented, TopVoiceOnly, Transposed { semitones = 2, targetFifths = 2 }, OneHand RightHand ]
                    |> Expect.equal [ Augmented, TopVoiceOnly, Transposed { semitones = 2, targetFifths = 2 }, OneHand RightHand ]
        , test "keeps the top voice alone" <|
            \_ ->
                roundTrip [ TopVoiceOnly ]
                    |> Expect.equal [ TopVoiceOnly ]
        , test "keeps ornament removal, chord thinning, and an octave shift after the top voice" <|
            \_ ->
                roundTrip [ TopVoiceOnly, OrnamentsRemoved, ThinnedChords, OctaveShift LeftHand 1, OneHand LeftHand ]
                    |> Expect.equal [ TopVoiceOnly, OrnamentsRemoved, ThinnedChords, OctaveShift LeftHand 1, OneHand LeftHand ]
        , test "keeps an octave shift of the right hand down" <|
            \_ ->
                roundTrip [ OctaveShift RightHand -1 ]
                    |> Expect.equal [ OctaveShift RightHand -1 ]
        ]
