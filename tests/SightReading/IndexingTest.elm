module SightReading.IndexingTest exposing (suite)

import Expect
import MeasureFixtures exposing (Bar, chords, measuresOf, stepsOf)
import Score.Measure exposing (Measure)
import Score.Step exposing (Step)
import SightReading.Analysis as Analysis
import SightReading.Indexing as Indexing exposing (Indexing)
import SightReading.Pattern as Pattern
import SightReading.PieceIndex as PieceIndex exposing (PieceIndex)
import Test exposing (Test, describe, test)


finish : Indexing -> PieceIndex
finish indexing =
    case Indexing.continue Pattern.present indexing of
        Indexing.Unfinished next ->
            finish next

        Indexing.Finished pieceIndex ->
            pieceIndex


{-| A piece long enough to take several turns to fit, of running quarter notes in C over a held bass note.
-}
bars : List Bar
bars =
    List.repeat 64 (chords [ ( ( 0, 1 ), [ 64 ], [ 48 ] ), ( ( 1, 1 ), [ 65 ], [ 48 ] ), ( ( 2, 1 ), [ 67 ], [ 48 ] ), ( ( 3, 1 ), [ 65 ], [ 48 ] ) ])


measures : List Measure
measures =
    measuresOf bars


steps : List Step
steps =
    stepsOf bars


suite : Test
suite =
    describe "SightReading.Indexing"
        [ test "gives the same index as working it out at once" <|
            \_ ->
                finish (Indexing.begin "piece" measures steps)
                    |> Expect.equal (PieceIndex.ofAnalysis (Analysis.analyse Pattern.present "piece" measures steps))
        , test "names the piece it is indexing" <|
            \_ ->
                Indexing.begin "piece" measures steps
                    |> Indexing.pieceIdOf
                    |> Expect.equal "piece"
        ]
