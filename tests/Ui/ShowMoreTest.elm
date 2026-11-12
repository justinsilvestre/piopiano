module Ui.ShowMoreTest exposing (suite)

import Html exposing (Html)
import Test exposing (Test, describe, test)
import Test.Html.Query as Query
import Test.Html.Selector as Selector
import Ui.ShowMore as ShowMore


shown : Int -> Html ()
shown count =
    ShowMore.view () "pieces" { shown = count, total = 10 }


suite : Test
suite =
    describe "Ui.ShowMore"
        [ describe "when part of the list is shown"
            [ test "offers to show more" <|
                \_ -> shown 6 |> Query.fromHtml |> Query.has [ Selector.tag "button", Selector.containing [ Selector.text "Show more" ] ]
            , test "says how much of the list is shown" <|
                \_ -> shown 6 |> Query.fromHtml |> Query.has [ Selector.text "Showing 6 of 10 pieces" ]
            ]
        , describe "when the whole list is shown"
            [ test "leaves out the button" <|
                \_ -> Html.div [] [ shown 10 ] |> Query.fromHtml |> Query.hasNot [ Selector.tag "button" ]
            ]
        ]
