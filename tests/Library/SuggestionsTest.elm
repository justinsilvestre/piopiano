module Library.SuggestionsTest exposing (suite)

import Dict
import Expect
import Library.Piece exposing (Piece)
import Library.PieceFixtures exposing (openedAt, piece)
import Library.Suggestions as Suggestions
import Progress.AttemptFixtures exposing (learn)
import Progress.PieceProgress as PieceProgress
import Test exposing (Test, describe, test)


{-| Pieces "P0" to "P9", all at Grade 3.
-}
tenPieces : List Piece
tenPieces =
    List.map (\number -> piece ("P" ++ String.fromInt number)) (List.range 0 9)


{-| Lookups for the given day, where each piece has the grade paired with it and the pieces with the given ids are practiced.
-}
lookups : Int -> List ( Piece, Int ) -> List String -> Suggestions.Lookups
lookups day graded practiced =
    { grades = Dict.fromList (List.map (\( each, grade ) -> ( each.id, { grade = grade, harderPassage = Nothing } )) graded)
    , progress = PieceProgress.byPiece (List.map (\pieceId -> learn pieceId 0.5) practiced)
    , day = day
    }


atGrade : Int -> List Piece -> List ( Piece, Int )
atGrade grade =
    List.map (\each -> ( each, grade ))


ids : List Piece -> List String
ids =
    List.map .id


suite : Test
suite =
    describe "Library.Suggestions.suggest"
        [ describe "when choosing pieces"
            [ test "leaves out practiced pieces" <|
                \_ ->
                    Suggestions.suggest (lookups 1 (atGrade 3 [ piece "A", piece "B" ]) [ "a" ]) 3 [ piece "A", piece "B" ]
                        |> ids
                        |> Expect.equal [ "b" ]
            , test "takes pieces at the grade below" <|
                \_ ->
                    Suggestions.suggest (lookups 1 (atGrade 2 [ piece "A" ]) []) 3 [ piece "A" ]
                        |> ids
                        |> Expect.equal [ "a" ]
            , test "leaves out pieces two grades below" <|
                \_ ->
                    Suggestions.suggest (lookups 1 (atGrade 1 [ piece "A" ]) []) 3 [ piece "A" ]
                        |> Expect.equal []
            , test "leaves out pieces above the grade" <|
                \_ ->
                    Suggestions.suggest (lookups 1 (atGrade 4 [ piece "A" ]) []) 3 [ piece "A" ]
                        |> Expect.equal []
            , test "leaves out pieces whose grade is not known" <|
                \_ ->
                    Suggestions.suggest (lookups 1 [] []) 3 [ piece "A" ]
                        |> Expect.equal []
            , test "suggests five pieces at most" <|
                \_ ->
                    Suggestions.suggest (lookups 1 (atGrade 3 tenPieces) []) 3 tenPieces
                        |> List.length
                        |> Expect.equal 5
            ]
        , describe "when ordering pieces"
            [ test "puts opened pieces first, the most recently opened first" <|
                \_ ->
                    let
                        opened =
                            [ piece "Early" |> openedAt 100, piece "Late" |> openedAt 200 ]

                        pieces =
                            tenPieces ++ opened
                    in
                    Suggestions.suggest (lookups 1 (atGrade 3 pieces) []) 3 pieces
                        |> ids
                        |> List.take 2
                        |> Expect.equal [ "late", "early" ]
            , test "gives the same order whatever order the pieces come in" <|
                \_ ->
                    Suggestions.suggest (lookups 1 (atGrade 3 tenPieces) []) 3 (List.reverse tenPieces)
                        |> Expect.equal (Suggestions.suggest (lookups 1 (atGrade 3 tenPieces) []) 3 tenPieces)
            , test "gives another order on another day" <|
                \_ ->
                    Suggestions.suggest (lookups 2 (atGrade 3 tenPieces) []) 3 tenPieces
                        |> Expect.notEqual (Suggestions.suggest (lookups 1 (atGrade 3 tenPieces) []) 3 tenPieces)
            ]
        ]
