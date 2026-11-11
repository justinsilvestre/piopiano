module Page.ScalesPanel exposing (view)

{-| The scales panel of the sight-reading home, links only: the scales level, today's progress, and a button to start or continue today's set, or to choose a scales level.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Route exposing (Route(..))
import Session exposing (Session)


view : Session -> Html msg
view _ =
    Html.a [ Attr.class "button", Attr.href (Route.toPath ScalesRoute) ] [ Html.text "Scales and arpeggios" ]
