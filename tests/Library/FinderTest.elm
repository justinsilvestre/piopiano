module Library.FinderTest exposing (suite)

import Dict exposing (Dict)
import Expect
import Library.Finder as Finder exposing (Criteria, Order(..))
import Library.Genre as Genre
import Library.Piece exposing (Piece)
import SightReading.PieceGrade exposing (PieceGrade)
import Test exposing (Test, describe, test)
import Time


piece : String -> String -> Int -> Piece
piece title composer lastOpenedAt =
    { id = String.toLower title, title = title, composer = composer, arranger = "", genre = Nothing, period = Nothing, fileName = "", musicXml = "", chosenKey = Nothing, filledByAssistant = [], addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix lastOpenedAt, edition = Nothing }


minuet : Piece
minuet =
    piece "Minuet" "Johann Sebastian Bach" 0


arabesque : Piece
arabesque =
    let
        plain =
            piece "Arabesque" "Friedrich Burgmüller" 300
    in
    { plain | genre = Just Genre.Classical }


gymnopedie : Piece
gymnopedie =
    piece "Gymnopédie" "Erik Satie" 200


etude : Piece
etude =
    piece "Etude" "Carl Czerny" 0


pieces : List Piece
pieces =
    [ minuet, arabesque, gymnopedie, etude ]


grades : Dict String PieceGrade
grades =
    Dict.fromList [ ( "minuet", gradeOnly 2 ), ( "arabesque", gradeOnly 4 ), ( "gymnopédie", { grade = 2, harderPassage = Just { grade = 5, firstMeasure = 8, lastMeasure = 11, patternIds = [] } } ) ]


gradeOnly : Int -> PieceGrade
gradeOnly grade =
    { grade = grade, harderPassage = Nothing }


inSetOrder : Criteria
inSetOrder =
    Finder.initial SetOrder


titles : Criteria -> List String
titles criteria =
    Finder.find grades criteria pieces |> List.map .title


suite : Test
suite =
    describe "Library.Finder"
        [ describe "find"
            [ test "keeps the given order of the set when nothing is chosen" <|
                \_ ->
                    titles inSetOrder
                        |> Expect.equal [ "Minuet", "Arabesque", "Gymnopédie", "Etude" ]
            , test "finds the pieces whose title contains the search" <|
                \_ ->
                    titles { inSetOrder | search = "gym" }
                        |> Expect.equal [ "Gymnopédie" ]
            , test "finds the pieces of the chosen composer" <|
                \_ ->
                    titles { inSetOrder | composer = Just "Carl Czerny" }
                        |> Expect.equal [ "Etude" ]
            , test "finds the pieces of the chosen grade" <|
                \_ ->
                    titles { inSetOrder | grade = Just 2 }
                        |> Expect.equal [ "Minuet", "Gymnopédie" ]
            , test "finds the pieces that match the search, every filter, and the order together" <|
                \_ ->
                    titles { inSetOrder | search = "e", grade = Just 2, order = ByTitle }
                        |> Expect.equal [ "Gymnopédie", "Minuet" ]
            , test "finds the pieces of the chosen genre" <|
                \_ ->
                    titles { inSetOrder | genre = Just Genre.Classical }
                        |> Expect.equal [ "Arabesque" ]
            , test "leaves out the pieces with harder passages when asked" <|
                \_ ->
                    titles { inSetOrder | grade = Just 2, leaveOutHarderPassages = True }
                        |> Expect.equal [ "Minuet" ]
            ]
        , describe "arrange"
            [ test "orders pieces by grade, easiest first, with unknown grades last" <|
                \_ ->
                    titles { inSetOrder | order = ByGrade }
                        |> Expect.equal [ "Minuet", "Gymnopédie", "Arabesque", "Etude" ]
            , test "orders pieces by title" <|
                \_ ->
                    titles { inSetOrder | order = ByTitle }
                        |> Expect.equal [ "Arabesque", "Etude", "Gymnopédie", "Minuet" ]
            , test "orders pieces by the composer's family name" <|
                \_ ->
                    titles { inSetOrder | order = ByComposer }
                        |> Expect.equal [ "Minuet", "Arabesque", "Etude", "Gymnopédie" ]
            , test "orders the most recently opened first, then those never opened by title" <|
                \_ ->
                    titles { inSetOrder | order = RecentFirst }
                        |> Expect.equal [ "Arabesque", "Gymnopédie", "Etude", "Minuet" ]
            ]
        , describe "hiddenForUnknownGrade"
            [ test "counts the pieces left out only because their grade is not known" <|
                \_ ->
                    Finder.hiddenForUnknownGrade grades { inSetOrder | grade = Just 2 } pieces
                        |> Expect.equal 1
            , test "counts none when no grade is chosen" <|
                \_ ->
                    Finder.hiddenForUnknownGrade grades inSetOrder pieces
                        |> Expect.equal 0
            , test "does not count a piece of unknown grade that the other filters leave out" <|
                \_ ->
                    Finder.hiddenForUnknownGrade grades { inSetOrder | grade = Just 2, composer = Just "Erik Satie" } pieces
                        |> Expect.equal 0
            ]
        , describe "clear"
            [ test "returns to the order the list was first shown in" <|
                \_ ->
                    Finder.clear { inSetOrder | search = "minuet", order = ByTitle }
                        |> Expect.equal inSetOrder
            ]
        , describe "isNarrowed"
            [ test "is false when only the order was changed" <|
                \_ ->
                    Finder.isNarrowed { inSetOrder | order = ByTitle }
                        |> Expect.equal False
            , test "is true when a search is typed" <|
                \_ ->
                    Finder.isNarrowed { inSetOrder | search = "minuet" }
                        |> Expect.equal True
            ]
        ]
