module SightReading.AdaptTest exposing (suite)

import Expect
import Fixtures
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import SightReading.Adapt as Adapt exposing (Fitted)
import SightReading.Analysis exposing (Candidate)
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Pattern as Pattern
import Test exposing (Test, describe, test)


{-| Four measures of 4/4 in quarter notes for the right hand, in the given key signature, whose key is of the given mode.
-}
candidateIn : Int -> Maybe Mode -> Candidate
candidateIn fifths mode =
    { segment = { firstMeasure = 0, lastMeasure = 3, hasPickup = False, rightRange = Just ( 66, 73 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, closure = 1, crossesSection = False }
    , patternIds = List.filterMap identity [ Pattern.keySignaturePatternId fifths ] ++ [ "time-4-4", "quarter-notes" ]
    , timeSignature = { beats = 4, beatType = 4 }
    , fifths = fifths
    , key = Maybe.map (\each -> Key.fromSignature each fifths) mode
    , maxNotesRight = 1
    , maxNotesLeft = 0
    , tempoBpm = 100
    , handPatternIds = Nothing
    , rightHand = Just Fixtures.handFit
    , leftHand = Nothing
    , busiestHalfNote = 2
    , fingerprint = 0
    }


targetFifths : Fitted -> List Int
targetFifths fitted =
    List.filterMap
        (\adaptation ->
            case adaptation of
                Transposed transposed ->
                    Just transposed.targetFifths

                _ ->
                    Nothing
        )
        fitted.adaptations


suite : Test
suite =
    describe "SightReading.Adapt"
        [ describe "toLevel, for an excerpt in a key signature Level 2 does not allow"
            [ test "transposes a major excerpt into the nearest major key" <|
                \_ -> Expect.equal (Just [ 2 ]) (Adapt.toLevel 2 (candidateIn -3 (Just Major)) |> Maybe.map targetFifths)
            , test "transposes an excerpt whose key is not found into the nearest signature the level allows in both modes" <|
                \_ -> Expect.equal (Just [ -1 ]) (Adapt.toLevel 2 (candidateIn -3 Nothing) |> Maybe.map targetFifths)
            ]
        , describe "inNewKeys, at Level 2"
            [ test "transposes a major excerpt into the major key the level adds" <|
                \_ -> Expect.equal [ [ 2 ] ] (Adapt.inNewKeys 2 (candidateIn 0 (Just Major)) |> List.map targetFifths)
            , test "transposes an excerpt whose key is not found only into a signature the level allows in both modes" <|
                \_ -> Expect.equal [ [ 1 ] ] (Adapt.inNewKeys 2 (candidateIn 0 Nothing) |> List.map targetFifths)
            ]
        , describe "toLevel, at Level 1"
            [ test "refuses music whose grade as a piece is above the level" <|
                \_ -> Expect.equal Nothing (Adapt.toLevel 1 (withSegmentLeap 24 (candidateIn 0 (Just Major))))
            , test "keeps the left hand alone when it alone carries the melody" <|
                \_ -> Expect.equal (Just [ OneHand LeftHand ]) (Adapt.toLevel 1 (withHands 0.1 0.8) |> Maybe.map .adaptations)
            , test "keeps the right hand alone when both hands move by step" <|
                \_ -> Expect.equal (Just [ OneHand RightHand ]) (Adapt.toLevel 1 (withHands 0.8 0.8) |> Maybe.map .adaptations)
            , test "transposes into a farther key when the nearest would move the right hand onto leger lines" <|
                \_ -> Expect.equal (Just [ 0 ]) (Adapt.toLevel 1 (withRightRange ( 76, 79 ) (candidateIn -3 (Just Major))) |> Maybe.map targetFifths)
            , test "keeps the right hand alone when neither hand moves by step" <|
                \_ -> Expect.equal (Just [ OneHand RightHand ]) (Adapt.toLevel 1 (withHands 0.1 0.1) |> Maybe.map .adaptations)
            ]
        ]


withRightRange : ( Int, Int ) -> Candidate -> Candidate
withRightRange range candidate =
    let
        segment =
            candidate.segment
    in
    { candidate | segment = { segment | rightRange = Just range } }


withSegmentLeap : Int -> Candidate -> Candidate
withSegmentLeap semitones candidate =
    let
        segment =
            candidate.segment
    in
    { candidate | segment = { segment | longestLeap = semitones } }


{-| A candidate in C major for both hands together, in which each hand moves by step in the given share of its moves.
-}
withHands : Float -> Float -> Candidate
withHands rightShare leftShare =
    let
        candidate =
            candidateIn 0 (Just Major)

        segment =
            candidate.segment

        each =
            candidate.patternIds ++ [ "five-finger-position" ]
    in
    { candidate
        | segment = { segment | leftRange = Just ( 48, 55 ) }
        , patternIds = candidate.patternIds ++ [ "hands-together" ]
        , maxNotesLeft = 1
        , handPatternIds = Just { right = each, left = each }
        , rightHand = Maybe.map (\hand -> { hand | stepwiseShare = rightShare }) candidate.rightHand
        , leftHand = Maybe.map (\hand -> { hand | stepwiseShare = leftShare }) candidate.rightHand
    }
