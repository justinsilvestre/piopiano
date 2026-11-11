module SightReading.AdaptTest exposing (suite)

import Expect
import Fixtures exposing (handFit)
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import SightReading.Adapt as Adapt exposing (Fitted)
import SightReading.Analysis exposing (Candidate, Variant, noVariants)
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Pattern as Pattern
import Test exposing (Test, describe, test)


{-| Four measures of 4/4 in quarter notes for the right hand, in the given key signature, whose key is of the given mode.
-}
candidateIn : Int -> Maybe Mode -> Candidate
candidateIn fifths mode =
    { segment = { firstMeasure = 0, lastMeasure = 3, hasPickup = False, rightRange = Just ( 66, 73 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, asWritten = { longestLeap = 2, notesPerMeasure = 4 }, closure = 1, crossesSection = False, tiedIn = [], leadsOn = [] }
    , patternIds = List.filterMap (\each -> Pattern.keyPatternId ( fifths, each )) (List.filterMap identity [ mode ]) ++ [ "time-4-4", "quarter-notes" ]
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
    , longestIrregularTuplet = 0
    , variants = noVariants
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


keyPatternIds : Fitted -> List String
keyPatternIds fitted =
    List.filter (\id -> Pattern.keyOfPattern id /= Nothing) fitted.patternIds


suite : Test
suite =
    describe "SightReading.Adapt"
        [ describe "toLevel, for an excerpt in a key signature Level 2 does not allow"
            [ test "transposes a major excerpt into the nearest major key" <|
                \_ -> Expect.equal (Just [ 2 ]) (Adapt.toLevel 2 (candidateIn -3 (Just Major)) |> Maybe.map targetFifths)
            , test "transposes an excerpt whose key is not found into the nearest signature the level allows in both modes" <|
                \_ -> Expect.equal (Just [ -1 ]) (Adapt.toLevel 2 (candidateIn -3 Nothing) |> Maybe.map targetFifths)
            , test "expects the key pattern of the key it transposes a minor excerpt into" <|
                \_ -> Expect.equal (Just [ "key-d-minor" ]) (Adapt.toLevel 2 (candidateIn -3 (Just Minor)) |> Maybe.map keyPatternIds)
            , test "expects no key pattern when the excerpt's key is not found" <|
                \_ -> Expect.equal (Just []) (Adapt.toLevel 2 (candidateIn -3 Nothing) |> Maybe.map keyPatternIds)
            ]
        , describe "inNewKeys, at Level 2"
            [ test "transposes a major excerpt into the major key the level adds" <|
                \_ -> Expect.equal [ [ 2 ] ] (Adapt.inNewKeys 2 (candidateIn 0 (Just Major)) |> List.map targetFifths)
            , test "transposes an excerpt whose key is not found only into a signature the level allows in both modes" <|
                \_ -> Expect.equal [ [ 1 ] ] (Adapt.inNewKeys 2 (candidateIn 0 Nothing) |> List.map targetFifths)
            ]
        , describe "toLevel, at the Initial level"
            [ test "keeps a C major excerpt in its key-note position as written" <|
                \_ -> Expect.equal (Just []) (Adapt.toLevel 0 (withRightRange ( 60, 67 ) (candidateIn 0 (Just Major))) |> Maybe.map .adaptations)
            , test "transposes a G major excerpt from its key note into C major" <|
                \_ -> Expect.equal (Just [ 0 ]) (Adapt.toLevel 0 (withRightRange ( 67, 74 ) (candidateIn 1 (Just Major))) |> Maybe.map targetFifths)
            , test "keeps a D minor excerpt with staccato and whole-measure rests as written" <|
                \_ ->
                    let
                        inDMinor =
                            withRightRange ( 62, 69 ) (candidateIn -1 (Just Minor))
                    in
                    Adapt.toLevel 0 { inDMinor | patternIds = inDMinor.patternIds ++ [ "staccato", "whole-measure-rests" ], tempoBpm = 72 }
                        |> Maybe.map .adaptations
                        |> Expect.equal (Just [])
            , test "refuses an excerpt that leaves the key-note position" <|
                \_ -> Expect.equal Nothing (Adapt.toLevel 0 (withRightRange ( 62, 69 ) (candidateIn 0 (Just Major))))
            , test "refuses an excerpt whose key is not found" <|
                \_ -> Expect.equal Nothing (Adapt.toLevel 0 (withRightRange ( 60, 67 ) (candidateIn 0 Nothing)))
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
        , describe "toLevel, for music that fits only once its notes or rhythm change"
            [ test "doubles the note values of sixteenth notes in 2/4" <|
                \_ -> Expect.equal (Just [ Augmented ]) (Adapt.toLevel 1 inTwoFourWithSixteenths |> Maybe.map .adaptations)
            , test "expects the patterns of the augmented music" <|
                \_ -> Expect.equal (Just augmentedIds) (Adapt.toLevel 1 inTwoFourWithSixteenths |> Maybe.map .patternIds)
            , test "leaves music that fits as written unchanged" <|
                \_ -> Expect.equal (Just []) (Adapt.toLevel 3 inTwoFourWithSixteenths |> Maybe.map .adaptations)
            , test "keeps the right hand's top line of chords" <|
                \_ -> Expect.equal (Just [ TopVoiceOnly ]) (Adapt.toLevel 1 withRightChords |> Maybe.map .adaptations)
            , test "takes away ornaments" <|
                \_ -> Expect.equal (Just [ OrnamentsRemoved ]) (Adapt.toLevel 1 (fittingOnlyWith "ornaments" [ [ OrnamentsRemoved ] ]) |> Maybe.map .adaptations)
            , test "prefers the lightest variant that fits" <|
                \_ ->
                    Adapt.toLevel 1 (fittingOnlyWith "three-part-chords" [ [ ThinnedChords ], [ ThinnedChords, OctaveShift RightHand -1 ] ])
                        |> Maybe.map .adaptations
                        |> Expect.equal (Just [ ThinnedChords ])
            , test "moves a hand by an octave together with a transposition" <|
                \_ ->
                    Adapt.toLevel 1 (withFifths -3 (fittingOnlyWith "leger-lines" [ [ OctaveShift RightHand -1 ] ]))
                        |> Maybe.map .adaptations
                        |> Expect.equal (Just [ OctaveShift RightHand -1, Transposed { semitones = 2, targetFifths = -1 } ])
            , test "does not take the top line above Level 3" <|
                \_ -> Expect.equal Nothing (Adapt.toLevel 4 { withRightChords | patternIds = [ "time-4-4", "quarter-notes", "three-part-chords" ] })
            ]
        , describe "toLevel, for both hands whose right hand alone is in another mode"
            [ describe "when the excerpt is major and its right hand is in the relative minor"
                [ test "keeps the right hand alone, moved by the hand's mode" <|
                    \_ -> Expect.equal (Just [ Transposed { semitones = 3, targetFifths = -1 }, OneHand RightHand ]) (Adapt.toLevel 0 (withHandKey 2 Major ( 2, Minor ) ( 59, 66 )) |> Maybe.map .adaptations)
                , test "expects the hand's key in the target signature" <|
                    \_ -> Expect.equal (Just [ "key-d-minor" ]) (Adapt.toLevel 0 (withHandKey 2 Major ( 2, Minor ) ( 59, 66 )) |> Maybe.map keyPatternIds)
                ]
            , describe "when the excerpt is minor and its right hand is in the relative major"
                [ test "keeps the right hand alone, moved by the hand's mode" <|
                    \_ -> Expect.equal (Just [ Transposed { semitones = -2, targetFifths = 0 }, OneHand RightHand ]) (Adapt.toLevel 0 (withHandKey 2 Minor ( 2, Major ) ( 62, 69 )) |> Maybe.map .adaptations)
                , test "expects the hand's key in the target signature" <|
                    \_ -> Expect.equal (Just [ "key-c-major" ]) (Adapt.toLevel 0 (withHandKey 2 Minor ( 2, Major ) ( 62, 69 )) |> Maybe.map keyPatternIds)
                ]
            , test "moves both hands into a major key, by the excerpt's mode" <|
                \_ -> Expect.equal (Just [ 1 ]) (Adapt.toLevel 3 (withoutHandsTogether (withHandKey -4 Major ( -4, Minor ) ( 66, 73 ))) |> Maybe.map targetFifths)
            ]
        ]


augmentedIds : List String
augmentedIds =
    [ "key-c-major", "time-4-4", "eighth-notes" ]


{-| Four measures of 2/4 in sixteenth notes for the right hand, in C major, with its augmented variant in eighth notes.
-}
inTwoFourWithSixteenths : Candidate
inTwoFourWithSixteenths =
    let
        candidate =
            candidateIn 0 (Just Major)

        hand =
            { handFit | shortestValue = 0.0625, notesPerMeasure = 8, busiestHalfNote = 8 }
    in
    { candidate
        | patternIds = [ "key-c-major", "time-2-4", "sixteenth-notes" ]
        , timeSignature = { beats = 2, beatType = 4 }
        , tempoBpm = 60
        , rightHand = Just hand
        , busiestHalfNote = 8
        , variants =
            [ { adaptations = [ Augmented ]
              , patternIds = augmentedIds
              , handPatternIds = Nothing
              , maxNotesRight = 1
              , maxNotesLeft = 0
              , rightHand = Just { hand | shortestValue = 0.125, busiestHalfNote = 4 }
              , leftHand = Nothing
              , rightRange = candidate.segment.rightRange
              , leftRange = Nothing
              , busiestHalfNote = 4
              , notesPerMeasure = 4
              , longestLeap = 2
              }
            ]
    }


{-| Four measures of 4/4 in which the right hand plays two-note chords, with its top line in quarter notes.
-}
withRightChords : Candidate
withRightChords =
    let
        candidate =
            candidateIn 0 (Just Major)
    in
    { candidate
        | patternIds = candidate.patternIds ++ [ "two-note-chords" ]
        , maxNotesRight = 2
        , variants = [ plainVariant [ TopVoiceOnly ] candidate ]
    }


{-| A variant made by the given adaptations that leaves the candidate's music plain enough for Level 1.
-}
plainVariant : List Adaptation -> Candidate -> Variant
plainVariant adaptations candidate =
    { adaptations = adaptations
    , patternIds = [ "key-c-major", "time-4-4", "quarter-notes" ]
    , handPatternIds = Nothing
    , maxNotesRight = 1
    , maxNotesLeft = 0
    , rightHand = candidate.rightHand
    , leftHand = Nothing
    , rightRange = candidate.segment.rightRange
    , leftRange = Nothing
    , busiestHalfNote = 2
    , notesPerMeasure = 4
    , longestLeap = 2
    }


{-| Four measures of 4/4 in quarter notes for the right hand that fit Level 1 only once the given adaptations are made,
since as written the music has the given pattern of Level 8.
-}
fittingOnlyWith : String -> List (List Adaptation) -> Candidate
fittingOnlyWith patternId adaptations =
    let
        candidate =
            candidateIn 0 (Just Major)
    in
    { candidate
        | patternIds = candidate.patternIds ++ [ patternId ]
        , variants = List.map (\each -> plainVariant each candidate) adaptations
    }


{-| The candidate written in another key signature of the same mode, with the key pattern unchanged.
-}
withFifths : Int -> Candidate -> Candidate
withFifths fifths candidate =
    { candidate | fifths = fifths, key = Maybe.map (\each -> Key.fromSignature each.mode fifths) candidate.key }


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
            candidate.patternIds
    in
    { candidate
        | segment = { segment | leftRange = Just ( 48, 55 ) }
        , patternIds = candidate.patternIds ++ [ "hands-together" ]
        , maxNotesLeft = 1
        , handPatternIds = Just { right = each, left = each }
        , rightHand = Maybe.map (\hand -> { hand | stepwiseShare = rightShare }) candidate.rightHand
        , leftHand = Maybe.map (\hand -> { hand | stepwiseShare = leftShare }) candidate.rightHand
    }


{-| A candidate for both hands in the given key signature and mode whose right hand alone, with the given range, is in the given key.
-}
withHandKey : Int -> Mode -> ( Int, Mode ) -> ( Int, Int ) -> Candidate
withHandKey fifths mode handKey range =
    let
        candidate =
            withRightRange range (withHands 0.1 0.1)

        segment =
            candidate.segment

        keyIds =
            List.filterMap Pattern.keyPatternId [ handKey ]

        handIds =
            keyIds ++ [ "time-4-4", "quarter-notes" ]
    in
    { candidate
        | segment = { segment | leftRange = Nothing }
        , fifths = fifths
        , key = Just (Key.fromSignature mode fifths)
        , patternIds = List.filterMap Pattern.keyPatternId [ ( fifths, mode ) ] ++ [ "time-4-4", "quarter-notes", "hands-together" ]
        , handPatternIds = Just { right = handIds, left = handIds }
    }


withoutHandsTogether : Candidate -> Candidate
withoutHandsTogether candidate =
    { candidate | patternIds = List.filter (\id -> id /= "hands-together") candidate.patternIds }
