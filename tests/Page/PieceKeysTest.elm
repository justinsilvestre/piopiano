module Page.PieceKeysTest exposing (suite)

import Expect
import Fixtures exposing (note, step)
import Page.PieceKeys as PieceKeys
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Key, Letter(..))
import Score.KeyFinding as KeyFinding
import Score.KeySignature exposing (Mode(..))
import Score.Step as Step exposing (Step)
import Test exposing (Test, describe, test)


key : Letter -> Int -> Mode -> Key
key letter alteration mode =
    { tonic = { letter = letter, alteration = alteration }, mode = mode }


steps : List Step
steps =
    List.map (\index -> step index (toFloat index * 0.25) [ note RightHand (60 + modBy 12 (index * 7)) ]) (List.range 0 15)


suite : Test
suite =
    describe "Page.PieceKeys"
        [ describe "ofRange"
            [ test "gives the key of a remembered range as worked out from its measures" <|
                \_ ->
                    PieceKeys.workOut steps [ ( 2, 3 ) ]
                        |> PieceKeys.ofRange steps ( 2, 3 )
                        |> Expect.equal (KeyFinding.ofSteps (Step.inSectionOnce 2 3 steps))
            , test "works out the key of a range it has not remembered" <|
                \_ ->
                    PieceKeys.ofRange steps ( 1, 2 ) PieceKeys.empty
                        |> Expect.equal (KeyFinding.ofSteps (Step.inSectionOnce 1 2 steps))
            ]
        , describe "ofPiece"
            [ test "gives the key worked out for the whole piece" <|
                \_ ->
                    PieceKeys.workOut steps []
                        |> PieceKeys.ofPiece
                        |> Expect.equal (KeyFinding.ofPiece steps)
            ]
        , describe "isKeyChange"
            [ test "is true for a section in another key" <|
                \_ ->
                    PieceKeys.isKeyChange (Just (key G 0 Major)) (Just (key E 0 Minor))
                        |> Expect.equal True
            , test "is false for a section in the piece's key" <|
                \_ ->
                    PieceKeys.isKeyChange (Just (key G 0 Major)) (Just (key G 0 Major))
                        |> Expect.equal False
            , test "is false for the same key spelled another way" <|
                \_ ->
                    PieceKeys.isKeyChange (Just (key F 1 Major)) (Just (key G -1 Major))
                        |> Expect.equal False
            , test "is false when the piece has no key" <|
                \_ ->
                    PieceKeys.isKeyChange Nothing (Just (key E 0 Minor))
                        |> Expect.equal False
            , test "is false when the section has no key" <|
                \_ ->
                    PieceKeys.isKeyChange (Just (key G 0 Major)) Nothing
                        |> Expect.equal False
            ]
        ]
