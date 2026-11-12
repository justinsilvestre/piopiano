module Library.FacetsTest exposing (suite)

import Dict
import Expect
import Library.Facets as Facets exposing (Condition(..), Facet(..), Index, Selection, Source(..))
import Library.Genre exposing (Genre(..))
import Library.Period exposing (Period(..))
import Library.Piece exposing (Piece)
import Library.PieceFixtures exposing (builtIn, by, collection, inGenre, inPeriod, piece)
import SightReading.PieceGrade as PieceGrade
import Test exposing (Test, describe, test)


song : Piece
song =
    piece "Song" |> by "Ann Lee" |> inGenre Pop


sketch : Piece
sketch =
    piece "Sketch" |> by "Ann Lee"


minuet : Piece
minuet =
    piece "Minuet" |> by "Johann Sebastian Bach" |> inGenre Classical |> inPeriod Baroque |> builtIn


march : Piece
march =
    piece "March" |> by "Johann Sebastian Bach" |> inGenre Classical |> inPeriod Baroque |> builtIn


etude : Piece
etude =
    piece "Etude" |> by "Carl Czerny" |> inGenre Classical |> inPeriod Romantic |> builtIn


library : Index
library =
    Facets.index
        [ collection "First" [ minuet, march ], collection "Studies" [ etude ] ]
        (Dict.fromList
            [ ( "song", { grade = 1, harderPassage = Nothing } )
            , ( "minuet", { grade = 1, harderPassage = Nothing } )
            , ( "march", { grade = 2, harderPassage = Just { grade = 4, firstMeasure = 0, lastMeasure = 3, reasons = [] } } )
            , ( "etude", { grade = 3, harderPassage = Nothing } )
            ]
        )
        [ song, sketch, minuet, march, etude ]


none : Selection
none =
    Facets.none


titles : Selection -> List String
titles selection =
    Facets.matching selection library |> List.map .title


suite : Test
suite =
    describe "Library.Facets"
        [ describe "matching"
            [ test "keeps every piece in the given order when nothing is chosen" <|
                \_ -> titles none |> Expect.equal [ "Song", "Sketch", "Minuet", "March", "Etude" ]
            , test "finds the user's own pieces" <|
                \_ -> titles { none | source = Just Yours } |> Expect.equal [ "Song", "Sketch" ]
            , test "finds the built-in pieces" <|
                \_ -> titles { none | source = Just BuiltIn } |> Expect.equal [ "Minuet", "March", "Etude" ]
            , test "finds the pieces of a known grade, leaving out those whose grade is not known" <|
                \_ -> titles { none | grade = Just 1 } |> Expect.equal [ "Song", "Minuet" ]
            , test "finds the pieces of a period" <|
                \_ -> titles { none | period = Just Baroque } |> Expect.equal [ "Minuet", "March" ]
            , test "finds the pieces of a genre" <|
                \_ -> titles { none | genre = Just Pop } |> Expect.equal [ "Song" ]
            , test "finds the pieces of a composer as written" <|
                \_ -> titles { none | composer = Just "Johann Sebastian Bach" } |> Expect.equal [ "Minuet", "March" ]
            , test "finds the pieces that contain the search" <|
                \_ -> titles { none | search = "czer" } |> Expect.equal [ "Etude" ]
            , test "leaves out pieces with harder passages when asked" <|
                \_ -> titles { none | leaveOutHarderPassages = True } |> Expect.equal [ "Song", "Sketch", "Minuet", "Etude" ]
            ]
        , describe "counts"
            [ test "counts each source with the other facets applied" <|
                \_ ->
                    (Facets.counts { none | grade = Just 1 } library).sources
                        |> Expect.equal [ ( Nothing, 2 ), ( Just Yours, 1 ), ( Just BuiltIn, 1 ) ]
            , test "counts every grade in order, ignoring the chosen grade" <|
                \_ ->
                    (Facets.counts { none | source = Just BuiltIn, grade = Just 3 } library).grades
                        |> Expect.equal (List.map (\grade -> ( grade, Dict.get grade (Dict.fromList [ ( 1, 1 ), ( 2, 1 ), ( 3, 1 ) ]) |> Maybe.withDefault 0 )) (List.range 0 PieceGrade.beyond))
            , test "counts grades without the pieces left out for harder passages" <|
                \_ ->
                    (Facets.counts { none | leaveOutHarderPassages = True } library).grades
                        |> List.filter (Tuple.first >> (==) 2)
                        |> Expect.equal [ ( 2, 0 ) ]
            , test "counts every period in order" <|
                \_ ->
                    (Facets.counts { none | composer = Just "Johann Sebastian Bach" } library).periods
                        |> Expect.equal [ ( Baroque, 2 ), ( ClassicalPeriod, 0 ), ( Romantic, 0 ), ( Modern, 0 ) ]
            , test "counts every genre in order" <|
                \_ ->
                    (Facets.counts { none | source = Just Yours } library).genres
                        |> Expect.equal [ ( Classical, 0 ), ( Jazz, 0 ), ( Pop, 1 ), ( FilmAndGame, 0 ), ( Folk, 0 ), ( Exercise, 0 ) ]
            , test "counts every composer by family name, with the search applied" <|
                \_ ->
                    (Facets.counts { none | search = "minuet" } library).composers
                        |> Expect.equal [ ( "Johann Sebastian Bach", 1 ), ( "Carl Czerny", 0 ), ( "Ann Lee", 0 ) ]
            , test "counts composers ignoring the chosen composer" <|
                \_ ->
                    (Facets.counts { none | composer = Just "Carl Czerny" } library).composers
                        |> Expect.equal [ ( "Johann Sebastian Bach", 2 ), ( "Carl Czerny", 1 ), ( "Ann Lee", 2 ) ]
            ]
        , describe "hiddenForUnknownGrade"
            [ test "counts the matching pieces whose grade is not known" <|
                \_ -> Facets.hiddenForUnknownGrade { none | grade = Just 1 } library |> Expect.equal 1
            , test "is 0 with no grade chosen" <|
                \_ -> Facets.hiddenForUnknownGrade none library |> Expect.equal 0
            , test "applies the other facets" <|
                \_ -> Facets.hiddenForUnknownGrade { none | grade = Just 1, source = Just BuiltIn } library |> Expect.equal 0
            , test "leaves out built-in pieces" <|
                \_ ->
                    Facets.index [] Dict.empty [ sketch, minuet ]
                        |> Facets.hiddenForUnknownGrade { none | grade = Just 1 }
                        |> Expect.equal 1
            ]
        , describe "summary"
            [ test "counts the matching pieces and their collections" <|
                \_ -> Facets.summary none library |> Expect.equal { pieces = 5, collections = 2 }
            , test "counts only the collections of matching pieces" <|
                \_ -> Facets.summary { none | composer = Just "Johann Sebastian Bach" } library |> Expect.equal { pieces = 2, collections = 1 }
            ]
        , describe "relaxations"
            [ test "counts the matches with each condition dropped" <|
                \_ ->
                    Facets.relaxations { none | search = "lee", genre = Just Classical } library
                        |> Expect.equal [ ( Searched, 3 ), ( Chosen GenreFacet, 2 ) ]
            , test "drops the harder passages choice with the grade" <|
                \_ ->
                    Facets.relaxations { none | grade = Just 2, leaveOutHarderPassages = True } library
                        |> Expect.equal [ ( Chosen GradeFacet, 5 ), ( LeftOutHarderPassages, 1 ) ]
            ]
        , describe "relax"
            [ test "drops the search" <|
                \_ -> Facets.relax Searched { none | search = "ann" } |> Expect.equal none
            ]
        , describe "clear"
            [ test "clears the facet's choice" <|
                \_ -> Facets.clear ComposerFacet { none | composer = Just "Carl Czerny" } |> Expect.equal none
            , test "stops leaving out harder passages along with the grade" <|
                \_ -> Facets.clear GradeFacet { none | grade = Just 2, leaveOutHarderPassages = True } |> Expect.equal none
            ]
        , describe "isNarrowed"
            [ test "is false when nothing is chosen" <|
                \_ -> Facets.isNarrowed { none | search = "  " } |> Expect.equal False
            , test "is true with a chip chosen" <|
                \_ -> Facets.isNarrowed { none | source = Just Yours } |> Expect.equal True
            , test "is true with a search" <|
                \_ -> Facets.isNarrowed { none | search = "bach" } |> Expect.equal True
            ]
        ]
