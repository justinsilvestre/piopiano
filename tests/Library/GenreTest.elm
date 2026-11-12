module Library.GenreTest exposing (suite)

import Expect
import Library.Genre as Genre exposing (Genre(..))
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Library.Genre"
        [ describe "mostCommonFirst"
            [ test "gives each genre once" <|
                \_ -> Genre.mostCommonFirst [ Folk, Folk, Folk ] |> Expect.equal [ Folk ]
            , test "puts the most common genre first" <|
                \_ -> Genre.mostCommonFirst [ Classical, Folk, Folk ] |> Expect.equal [ Folk, Classical ]
            , test "keeps equally common genres in their usual order" <|
                \_ -> Genre.mostCommonFirst [ Folk, Classical ] |> Expect.equal [ Classical, Folk ]
            , test "gives nothing for no genres" <|
                \_ -> Genre.mostCommonFirst [] |> Expect.equal []
            ]
        ]
