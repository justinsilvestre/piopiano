module Page.HomeSuggestions exposing (Suggested, gradeInUse, gradeMenuId, gradeOptions, view)

{-| Home's suggestions: pieces the user has not practiced around their grade, under a heading whose grade is a menu.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Facets as Facets
import Library.Piece exposing (Piece)
import Page.HomeMenu as HomeMenu
import Page.HomeModel exposing (Menu(..), Model, Msg(..))
import Page.OwnPieceRow as OwnPieceRow exposing (Rows)
import Progress.GradeEstimate exposing (Signal(..))
import Route exposing (Route(..))
import Settings exposing (SuggestionGrade(..))
import SightReading.PieceGrade as PieceGrade


{-| The grade setting, the grade worked out for the user, and the pieces suggested at the grade in use.
-}
type alias Suggested =
    { setting : SuggestionGrade
    , estimate : { grade : Int, signal : Signal }
    , pieces : List Piece
    }


gradeMenuId : String
gradeMenuId =
    "home-grade-menu"


view : Rows -> Model -> Suggested -> Html Msg
view rows model suggested =
    let
        grade =
            gradeInUse suggested.setting suggested.estimate
    in
    Html.section [ Attr.class "home-suggestions", Attr.attribute "aria-labelledby" "home-suggestions-heading" ]
        [ Html.div [ Attr.class "home-suggestions-heading" ]
            [ Html.h2 [ Attr.id "home-suggestions-heading", Attr.class "home-heading" ] [ Html.text "Suggested for you" ]
            , Html.div [ Attr.class "home-suggestions-around" ]
                [ Html.text "Pieces you haven't practiced yet, around"
                , HomeMenu.view { id = gradeMenuId, label = gradeName grade, onToggle = MenuToggled GradeMenu }
                    (List.map (\( label, setting ) -> { label = label, isChosen = setting == suggested.setting, onChoose = GradeChosen setting })
                        (gradeOptions suggested.estimate.grade)
                    )
                    (model.openMenu == Just GradeMenu)
                ]
            ]
        , if suggested.setting == WorkedOut && suggested.estimate.signal == NoSignal then
            Html.p [ Attr.class "home-suggestions-note" ] [ Html.text "Showing beginner pieces for now. Choose your grade if you're further along." ]

          else
            Html.text ""
        , Html.div [ Attr.class "home-suggestions-panel" ]
            [ Html.ul [ Attr.class "piece-rows", Attr.attribute "aria-label" "Suggested pieces" ]
                (List.map (OwnPieceRow.row rows True >> Html.map OwnMsg) suggested.pieces)
            , Html.div [ Attr.class "home-suggestions-footer" ]
                [ Html.a [ Attr.class "home-suggestions-more", Attr.href (Route.toPath (LibraryRoute (atGrade grade))) ]
                    [ Html.text ("More at " ++ gradeName grade ++ " in the library") ]
                , Html.span [ Attr.class "home-suggestions-own" ] [ Html.text "Have a score of your own?" ]
                , Html.button [ Attr.type_ "button", Attr.class "button", Events.onClick ImportPressed ] [ Html.text "Add pieces" ]
                ]
            ]
        ]


{-| The grade suggestions are made at: the one the user chose, or else the one worked out for them.
-}
gradeInUse : SuggestionGrade -> { a | grade : Int } -> Int
gradeInUse setting estimate =
    case setting of
        WorkedOut ->
            estimate.grade

        ChosenGrade grade ->
            grade


atGrade : Int -> Route.LibraryQuery
atGrade grade =
    let
        query =
            Route.defaultQuery

        none =
            Facets.none
    in
    { query | selection = { none | grade = Just grade } }


{-| The grade menu's choices, given the grade worked out for the user: "Match my playing (Grade 3)", then every grade from Initial to Beyond 8.
-}
gradeOptions : Int -> List ( String, SuggestionGrade )
gradeOptions workedOut =
    ( "Match my playing (" ++ gradeName workedOut ++ ")", WorkedOut )
        :: List.map (\grade -> ( gradeName grade, ChosenGrade grade )) (List.range 0 PieceGrade.beyond)


{-| A grade's short name, as on the Library's grade chips: "Initial", "Grade 3", or "Beyond 8".
-}
gradeName : Int -> String
gradeName grade =
    if grade >= PieceGrade.beyond then
        "Beyond 8"

    else
        PieceGrade.label grade
