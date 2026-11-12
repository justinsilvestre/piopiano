module Library.SortTest exposing (suite)

import Dict exposing (Dict)
import Expect
import Library.Collection exposing (Collection)
import Library.Genre exposing (Genre(..))
import Library.Piece exposing (Piece)
import Library.PieceFixtures exposing (arrangedBy, builtIn, by, collection, inGenre, openedAt, piece)
import Library.Sort as Sort exposing (Credit(..), Lookups, Sort(..))
import Progress.Attempt exposing (Attempt)
import Progress.AttemptFixtures exposing (atDay, learn, perform)
import Progress.PieceProgress as PieceProgress
import SightReading.PieceGrade exposing (PieceGrade)
import Test exposing (Test, describe, test)


song : Piece
song =
    piece "Song" |> by "Ann Lee" |> openedAt 300


sketch : Piece
sketch =
    piece "Sketch"


minuet : Piece
minuet =
    piece "Minuet" |> by "Johann Sebastian Bach" |> builtIn


march : Piece
march =
    piece "March" |> by "Johann Sebastian Bach" |> builtIn


etude : Piece
etude =
    piece "Etude" |> by "Carl Czerny" |> inGenre Exercise |> builtIn


waltz : Piece
waltz =
    piece "Waltz" |> by "Friedrich Burgmüller" |> inGenre Classical |> builtIn


noel : Piece
noel =
    piece "Noel" |> by "Traditional" |> arrangedBy "Ann Lee" |> builtIn


carol : Piece
carol =
    piece "Carol" |> by "Anonymous" |> arrangedBy "Ann Lee" |> builtIn |> openedAt 500


collections : List Collection
collections =
    [ collection "First" [ minuet, march ], collection "Studies" [ etude, waltz ], collection "Carols" [ noel, carol ] ]


library : List Piece
library =
    [ carol, waltz, song, minuet, noel, sketch, etude, march ]


practice : List Attempt
practice =
    [ learn "march" 0.5 |> atDay 2, learn "etude" 0.9 |> atDay 5, perform "waltz" 0.9 |> atDay 1 ]


grades : Dict String PieceGrade
grades =
    Dict.fromList
        [ ( "minuet", { grade = 2, harderPassage = Nothing } )
        , ( "march", { grade = 1, harderPassage = Just { grade = 3, firstMeasure = 0, lastMeasure = 3, reasons = [] } } )
        , ( "etude", { grade = 1, harderPassage = Nothing } )
        ]


lookupsWith : List Attempt -> Lookups
lookupsWith attempts =
    Sort.lookups collections grades (PieceProgress.byPiece attempts) library


titles : Sort -> List Piece -> List String
titles sort list =
    Sort.pieces (lookupsWith practice) sort list |> List.map .title


groupIds : Sort -> List Piece -> List String
groupIds sort matching =
    Sort.collections (lookupsWith practice) sort matching |> List.map (.collection >> .id)


groupOf : String -> List Piece -> Maybe Sort.Group
groupOf collectionId matching =
    Sort.collections (lookupsWith practice) SetOrder matching
        |> List.filter (.collection >> .id >> (==) collectionId)
        |> List.head


perfectLearn : String -> Attempt
perfectLearn pieceId =
    let
        run =
            learn pieceId 1
    in
    { run | wrongNotes = 0 }


suite : Test
suite =
    describe "Library.Sort"
        [ describe "label"
            [ test "names every sort" <|
                \_ ->
                    List.map Sort.label Sort.all
                        |> Expect.equal [ "Collection order", "Recently practiced", "Recently opened", "Best scores", "Grade", "Title", "Composer" ]
            ]
        , describe "creditName"
            [ test "names the composer" <|
                \_ -> Sort.creditName (ComposedBy "Clara Schumann") |> Expect.equal "Clara Schumann"
            , test "names the arranger" <|
                \_ -> Sort.creditName (ArrangedBy "Ana Ruiz") |> Expect.equal "Ana Ruiz"
            ]
        , describe "pieces"
            [ test "in the order of the set puts the user's own pieces first, then built-in pieces by collection" <|
                \_ ->
                    titles SetOrder library
                        |> Expect.equal [ "Song", "Sketch", "Minuet", "March", "Etude", "Waltz", "Noel", "Carol" ]
            , test "by recent practice puts the latest first and pieces never practiced after them in set order" <|
                \_ ->
                    titles RecentlyPracticed library
                        |> Expect.equal [ "Etude", "March", "Waltz", "Song", "Sketch", "Minuet", "Noel", "Carol" ]
            , test "by recent opening puts the latest first and pieces never opened after them in set order" <|
                \_ ->
                    titles RecentlyOpened library
                        |> Expect.equal [ "Carol", "Song", "Sketch", "Minuet", "March", "Etude", "Waltz", "Noel" ]
            , test "by best score puts the highest first, Perform before Learn, and pieces with no score after them" <|
                \_ ->
                    titles BestScores library
                        |> Expect.equal [ "Waltz", "Etude", "March", "Song", "Sketch", "Minuet", "Noel", "Carol" ]
            , test "by best score puts a perfect run before an equal one that is not" <|
                \_ ->
                    Sort.pieces (lookupsWith [ perform "minuet" 1, perfectLearn "march" ]) BestScores [ minuet, march ]
                        |> List.map .title
                        |> Expect.equal [ "March", "Minuet" ]
            , test "by grade puts the easiest first, a harder passage after none, and unknown grades last" <|
                \_ ->
                    titles Grade library
                        |> Expect.equal [ "Etude", "March", "Minuet", "Song", "Sketch", "Waltz", "Noel", "Carol" ]
            , test "by title ignores case" <|
                \_ ->
                    titles Title [ piece "banana", piece "Cherry", piece "apple" ]
                        |> Expect.equal [ "apple", "banana", "Cherry" ]
            , test "by composer sorts by family name" <|
                \_ ->
                    titles Composer [ minuet, etude, carol ]
                        |> Expect.equal [ "Carol", "Minuet", "Etude" ]
            ]
        , describe "collections"
            [ test "gives one group for each collection with a matching piece, in the order of the set" <|
                \_ ->
                    groupIds SetOrder [ etude, song, minuet ]
                        |> Expect.equal [ "first", "studies" ]
            , test "sorts each group's pieces" <|
                \_ ->
                    Sort.collections (lookupsWith practice) Title library
                        |> List.filter (.collection >> .id >> (==) "first")
                        |> List.concatMap (.pieces >> List.map .title)
                        |> Expect.equal [ "March", "Minuet" ]
            , test "counts every present piece of the collection in the total" <|
                \_ ->
                    groupOf "first" [ minuet ]
                        |> Maybe.map .total
                        |> Expect.equal (Just 2)
            , test "counts the matching pieces with progress as practiced" <|
                \_ ->
                    groupOf "studies" library
                        |> Maybe.map .practiced
                        |> Expect.equal (Just 2)
            , test "names the genres of the collection's pieces" <|
                \_ ->
                    groupOf "studies" library
                        |> Maybe.map .genres
                        |> Expect.equal (Just [ Classical, Exercise ])
            , test "credits the composer every piece has" <|
                \_ ->
                    groupOf "first" library
                        |> Maybe.andThen .sharedCredit
                        |> Expect.equal (Just (ComposedBy "Johann Sebastian Bach"))
            , test "credits the arranger every piece has when the composers differ" <|
                \_ ->
                    groupOf "carols" library
                        |> Maybe.andThen .sharedCredit
                        |> Expect.equal (Just (ArrangedBy "Ann Lee"))
            , test "credits no one when the pieces not matching differ" <|
                \_ ->
                    groupOf "studies" [ etude ]
                        |> Maybe.andThen .sharedCredit
                        |> Expect.equal Nothing
            , test "by recent practice orders groups by their latest piece, those not practiced last" <|
                \_ ->
                    groupIds RecentlyPracticed library
                        |> Expect.equal [ "studies", "first", "carols" ]
            , test "by best score orders groups by their best piece" <|
                \_ ->
                    groupIds BestScores [ march, waltz, noel ]
                        |> Expect.equal [ "studies", "first", "carols" ]
            , test "by recent opening orders groups by their latest piece, those not opened last in set order" <|
                \_ ->
                    groupIds RecentlyOpened library
                        |> Expect.equal [ "carols", "first", "studies" ]
            , test "by grade orders groups by their easiest piece" <|
                \_ ->
                    groupIds Grade [ minuet, etude, noel ]
                        |> Expect.equal [ "studies", "first", "carols" ]
            , test "by title orders groups by the collection's title" <|
                \_ ->
                    groupIds Title library
                        |> Expect.equal [ "carols", "first", "studies" ]
            , test "by composer orders groups by their first composer" <|
                \_ ->
                    groupIds Composer library
                        |> Expect.equal [ "carols", "first", "studies" ]
            ]
        ]
