module Ui.GradeLabelTest exposing (suite)

import Expect
import SightReading.PieceGrade as PieceGrade
import Test exposing (Test, describe, test)
import Test.Html.Query as Query
import Test.Html.Selector as Selector
import Ui.GradeLabel as GradeLabel


suite : Test
suite =
    describe "Ui.GradeLabel"
        [ describe "partsText"
            [ test "names a numbered grade by its number" <|
                \_ -> GradeLabel.partsText 2 |> Expect.equal "(parts at 2)"
            , test "names the lowest grade Initial" <|
                \_ -> GradeLabel.partsText 0 |> Expect.equal "(parts at Initial)"
            , test "names the grade beyond Grade 8" <|
                \_ -> GradeLabel.partsText PieceGrade.beyond |> Expect.equal "(parts at Beyond 8)"
            ]
        , describe "inlineText"
            [ test "says the grade is being worked out when it is unknown" <|
                \_ -> GradeLabel.inlineText Nothing |> Expect.equal "Working out grade"
            , test "gives the grade alone when no passage is much harder" <|
                \_ -> GradeLabel.inlineText (Just { grade = 3, harderPassage = Nothing }) |> Expect.equal "Grade 3"
            , test "adds the harder passage's grade after the grade" <|
                \_ ->
                    GradeLabel.inlineText (Just { grade = 3, harderPassage = Just { grade = 5, firstMeasure = 0, lastMeasure = 3, reasons = [] } })
                        |> Expect.equal "Grade 3 (parts at 5)"
            ]
        , describe "inline"
            [ test "shows the grade and the harder passage's grade on one line" <|
                \_ ->
                    GradeLabel.inline (Just { grade = 3, harderPassage = Just { grade = 4, firstMeasure = 0, lastMeasure = 3, reasons = [] } })
                        |> Query.fromHtml
                        |> Query.has [ Selector.text "Grade 3 (parts at 4)" ]
            ]
        ]
