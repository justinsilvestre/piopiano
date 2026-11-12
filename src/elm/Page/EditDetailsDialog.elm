module Page.EditDetailsDialog exposing (focusId, subscriptions, view)

{-| The modal dialog for editing a piece's details. Escape or a press on the backdrop cancels.
-}

import Browser.Events
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Library.Piece exposing (Piece)
import Page.LibraryDetails as LibraryDetails
import Session exposing (Session)


view : Session -> Piece -> LibraryDetails.Model -> Html LibraryDetails.Msg
view session piece form =
    Html.div [ Attr.class "dialog-backdrop" ]
        [ Html.div [ Attr.class "dialog-scrim", Events.onClick LibraryDetails.cancel ] []
        , Html.div
            [ Attr.class "dialog edit-details-dialog"
            , Attr.attribute "role" "dialog"
            , Attr.attribute "aria-modal" "true"
            , Attr.attribute "aria-labelledby" "edit-details-heading"
            ]
            [ Html.h2 [ Attr.id "edit-details-heading" ] [ Html.text "Edit details" ]
            , LibraryDetails.view session piece form
            ]
        ]


{-| The id of the field that takes the focus when the dialog opens.
-}
focusId : String
focusId =
    LibraryDetails.titleFieldId


subscriptions : Sub LibraryDetails.Msg
subscriptions =
    Browser.Events.onKeyDown
        (Decode.field "key" Decode.string
            |> Decode.andThen
                (\key ->
                    if key == "Escape" then
                        Decode.succeed LibraryDetails.cancel

                    else
                        Decode.fail key
                )
        )
