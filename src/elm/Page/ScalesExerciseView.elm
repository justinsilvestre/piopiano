module Page.ScalesExerciseView exposing (view)

{-| The view of the scales exercise screen, `Page.ScalesExercise`.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.ScalesExercise exposing (Model, Msg(..))
import Scales.Item as Item
import Session exposing (Session)


view : Session -> Model -> Html Msg
view _ model =
    Html.main_ [ Attr.class "page page-scales-exercise" ]
        [ Html.h1 [] [ Html.text (model.run |> Maybe.map (.item >> Item.name) |> Maybe.withDefault "Scales") ]
        , Html.button [ Attr.class "button", Events.onClick DonePressed ] [ Html.text "Done" ]
        ]
