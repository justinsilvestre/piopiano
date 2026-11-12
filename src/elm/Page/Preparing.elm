module Page.Preparing exposing (Progress, progress, view)

{-| The dialog shown while the user's own pieces are prepared, which keeps the rest of the app out of reach until they are ready.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import List.Extra
import Ui.Format as Format


{-| The title of the piece being prepared and how many pieces are left, counting it.
-}
type alias Progress =
    { current : String
    , left : Int
    }


{-| The progress of preparing the waiting pieces, given the id of the piece under analysis, if any, or `Nothing` when no piece is waiting.
-}
progress : Maybe String -> List { a | id : String, title : String } -> Maybe Progress
progress analysingId waiting =
    case waiting of
        [] ->
            Nothing

        first :: _ ->
            let
                current =
                    analysingId
                        |> Maybe.andThen (\id -> List.Extra.find (\piece -> piece.id == id) waiting)
                        |> Maybe.withDefault first
            in
            Just { current = current.title, left = List.length waiting }


view : Progress -> Html msg
view { current, left } =
    Html.div [ Attr.class "preparing-backdrop" ]
        [ Html.div
            [ Attr.class "preparing"
            , Attr.attribute "role" "dialog"
            , Attr.attribute "aria-modal" "true"
            , Attr.attribute "aria-labelledby" "preparing-heading"
            ]
            [ Html.h2 [ Attr.id "preparing-heading" ] [ Html.text "Preparing your pieces" ]
            , Html.p [] [ Html.text current ]
            , Html.node "progress" [ Attr.attribute "aria-label" "Preparing" ] []
            , Html.p [ Attr.class "preparing-note" ] [ Html.text (Format.quantity left "piece" "pieces" ++ " left") ]
            ]
        ]
