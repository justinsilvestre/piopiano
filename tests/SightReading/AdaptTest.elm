module SightReading.AdaptTest exposing (suite)

import Expect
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
    { segment = { firstMeasure = 0, lastMeasure = 3, hasPickup = False, rightRange = Just ( 60, 67 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, closure = 1 }
    , patternIds = List.filterMap identity [ Pattern.keySignaturePatternId fifths ] ++ [ "time-4-4", "quarter-notes" ]
    , timeSignature = { beats = 4, beatType = 4 }
    , fifths = fifths
    , key = Maybe.map (\each -> Key.fromSignature each fifths) mode
    , maxNotesRight = 1
    , maxNotesLeft = 0
    , tempoBpm = 100
    , handPatternIds = Nothing
    , maxLegerLines = 0
    , isTrebleOverBass = True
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
        ]
