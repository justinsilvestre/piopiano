module Page.HomeSuggestionsTest exposing (suite)

import Expect
import Page.HomeSuggestions as HomeSuggestions
import Settings exposing (SuggestionGrade(..))
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "Page.HomeSuggestions"
        [ describe "gradeOptions"
            [ test "offers the worked-out grade first" <|
                \_ ->
                    HomeSuggestions.gradeOptions 3
                        |> List.head
                        |> Expect.equal (Just ( "Worked out for me (Grade 3)", WorkedOut ))
            , test "offers every grade from Initial to Beyond 8 after it" <|
                \_ ->
                    HomeSuggestions.gradeOptions 3
                        |> List.drop 1
                        |> List.map Tuple.first
                        |> Expect.equal [ "Initial", "Grade 1", "Grade 2", "Grade 3", "Grade 4", "Grade 5", "Grade 6", "Grade 7", "Grade 8", "Beyond 8" ]
            ]
        , describe "gradeInUse"
            [ test "takes the worked-out grade when the grade is worked out" <|
                \_ -> HomeSuggestions.gradeInUse WorkedOut { grade = 4 } |> Expect.equal 4
            , test "takes the chosen grade when the user chose one" <|
                \_ -> HomeSuggestions.gradeInUse (ChosenGrade 2) { grade = 4 } |> Expect.equal 2
            ]
        ]
