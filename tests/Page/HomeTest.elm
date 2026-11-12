module Page.HomeTest exposing (suite)

import Expect
import Library.HomeList exposing (HomeList(..))
import Page.Home as Home exposing (Effect(..))
import Page.HomeModel exposing (Menu(..), Msg(..))
import Settings exposing (SuggestionGrade(..))
import Test exposing (Test, describe, test)


effectsOf : Msg -> List Effect
effectsOf msg =
    Home.update Settings.default msg Home.init |> (\( _, _, effects ) -> effects)


modelAfter : List Msg -> Home.Model
modelAfter msgs =
    List.foldl (\msg model -> Home.update Settings.default msg model |> (\( next, _, _ ) -> next)) Home.init msgs


suite : Test
suite =
    describe "Page.Home.update"
        [ test "saves the chosen list with the settings" <|
            \_ ->
                effectsOf (ListChosen BestScores)
                    |> Expect.equal [ SaveSettings (Settings.default |> (\settings -> { settings | homeList = BestScores })) ]
        , test "saves the chosen suggestion grade with the settings" <|
            \_ ->
                effectsOf (GradeChosen (ChosenGrade 4))
                    |> Expect.equal [ SaveSettings (Settings.default |> (\settings -> { settings | suggestionGrade = ChosenGrade 4 })) ]
        , test "closes the menu once a list is chosen" <|
            \_ -> (modelAfter [ MenuToggled ListMenu, ListChosen RecentlyOpened ]).openMenu |> Expect.equal Nothing
        , test "shows another page of pieces" <|
            \_ -> (modelAfter [ MorePressed, MorePressed ]).pages |> Expect.equal 3
        , test "starts again at one page when another list is chosen" <|
            \_ -> (modelAfter [ MorePressed, ListChosen RecentlyOpened ]).pages |> Expect.equal 1
        ]
