module Page.TrainingHeader exposing (view)

{-| The header of the sight-reading home and the scales home: a link back to Home, the page's title, and the page's actions.
-}

import Html exposing (Html)
import Html.Attributes as Attr


view : String -> List (Html msg) -> Html msg
view title actions =
    Html.header [ Attr.class "training-header" ]
        [ Html.a [ Attr.class "button button-quiet training-back", Attr.href "/" ] [ Html.text "← Home" ]
        , Html.h1 [ Attr.class "training-title" ] [ Html.text title ]
        , Html.div [ Attr.class "training-actions" ] actions
        ]
