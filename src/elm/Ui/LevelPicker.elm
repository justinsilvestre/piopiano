module Ui.LevelPicker exposing (Choice, view)

{-| A list of levels to start training at, each a button with the level's name and a one-line description.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events


type alias Choice =
    { level : Int
    , name : String
    , description : String
    }


view : (Int -> msg) -> List Choice -> Html msg
view onChoose choices =
    Html.ol [ Attr.class "level-picker" ] (List.map (choice onChoose) choices)


choice : (Int -> msg) -> Choice -> Html msg
choice onChoose { level, name, description } =
    Html.li []
        [ Html.button [ Attr.type_ "button", Attr.class "level-picker-choice", Events.onClick (onChoose level) ]
            [ Html.strong [ Attr.class "level-picker-name" ] [ Html.text name ]
            , Html.span [ Attr.class "level-picker-description" ] [ Html.text description ]
            , Html.span [ Attr.class "icon icon-chevron level-picker-arrow", Attr.attribute "aria-hidden" "true" ] []
            ]
        ]
