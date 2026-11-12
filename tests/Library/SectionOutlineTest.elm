module Library.SectionOutlineTest exposing (suite)

import Expect
import Library.Section exposing (Section)
import Library.SectionOutline as SectionOutline
import Test exposing (Test, describe, test)
import Time


section : String -> Int -> Int -> Section
section id start end =
    { id = id, pieceId = "p", name = id, startMeasure = start, endMeasure = end, chosenKey = Nothing, createdAt = Time.millisToPosix 0, updatedAt = Time.millisToPosix 0 }


whole : Section
whole =
    section "p" 1 32


sections : List Section
sections =
    [ section "middle" 17 24
    , section "first" 1 16
    , section "opening" 1 8
    , section "second" 17 32
    , section "nine" 9 16
    , section "bridge" 14 18
    ]


rows : List ( String, Int )
rows =
    SectionOutline.rows (SectionOutline.build whole sections)
        |> List.map (\row -> ( row.section.id, row.depth ))


suite : Test
suite =
    describe "Library.SectionOutline"
        [ describe "rows"
            [ test "lists each section under the smallest section containing it, in order of their measures" <|
                \_ ->
                    rows
                        |> Expect.equal
                            [ ( "p", 0 )
                            , ( "first", 1 )
                            , ( "opening", 2 )
                            , ( "nine", 2 )
                            , ( "bridge", 1 )
                            , ( "second", 1 )
                            , ( "middle", 2 )
                            ]
            , test "keeps two sections with the same measures at the same level" <|
                \_ ->
                    SectionOutline.rows (SectionOutline.build whole [ section "a" 1 8, section "b" 1 8 ])
                        |> List.map .depth
                        |> Expect.equal [ 0, 1, 1 ]
            ]
        , describe "next"
            [ test "gives the next section at the same level" <|
                \_ ->
                    SectionOutline.next "opening" (SectionOutline.build whole sections)
                        |> Maybe.map .id
                        |> Expect.equal (Just "nine")
            , test "gives the next section at the level above after the last one at its level" <|
                \_ ->
                    SectionOutline.next "nine" (SectionOutline.build whole sections)
                        |> Maybe.map .id
                        |> Expect.equal (Just "bridge")
            , test "gives nothing after the last section of the piece" <|
                \_ ->
                    SectionOutline.next "middle" (SectionOutline.build whole sections)
                        |> Expect.equal Nothing
            , test "gives nothing after the whole piece" <|
                \_ ->
                    SectionOutline.next "p" (SectionOutline.build whole sections)
                        |> Expect.equal Nothing
            ]
        ]
