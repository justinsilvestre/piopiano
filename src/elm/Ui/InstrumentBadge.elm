module Ui.InstrumentBadge exposing (Msg(..), State, closed, elementId, view)

{-| The instrument status shown at the top of each screen. Tapping it lists the connected MIDI
inputs, so the user can switch to another one without opening settings. It also points out
inputs that were connected since the user last looked and that they have never chosen.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Midi


type alias State =
    { open : Bool
    , unseen : List Midi.Device
    }


type Msg
    = Toggled
    | Chosen Midi.Device


closed : State
closed =
    { open = False, unseen = [] }


{-| The id of the badge's outermost element, used to tell clicks inside it from clicks elsewhere.
-}
elementId : String
elementId =
    "instrument-badge"


view : (Msg -> msg) -> Midi.State -> State -> Html msg
view toMsg midi state =
    Html.div [ Attr.class "instrument-badge", Attr.id elementId ]
        [ Html.button
            [ Attr.classList
                [ ( "instrument-status", True )
                , ( "instrument-connected", Midi.activeInput midi /= Nothing )
                , ( "instrument-has-new", not (List.isEmpty state.unseen) )
                ]
            , Attr.attribute "aria-expanded" (boolString state.open)
            , Attr.attribute "aria-haspopup" "true"
            , Events.onClick (toMsg Toggled)
            ]
            (Html.text (statusText midi) :: newMarker state.unseen)
        , if state.open then
            Html.div [ Attr.class "instrument-menu" ]
                (menuItems toMsg midi state.unseen ++ [ Html.a [ Attr.class "button button-quiet", Attr.href "/settings" ] [ Html.text "Instrument settings" ] ])

          else
            Html.text ""
        ]


newMarker : List Midi.Device -> List (Html msg)
newMarker unseen =
    case unseen of
        [] ->
            []

        [ device ] ->
            [ Html.span [ Attr.class "instrument-new" ] [ Html.text ("New: " ++ device.name) ] ]

        _ ->
            [ Html.span [ Attr.class "instrument-new" ] [ Html.text (String.fromInt (List.length unseen) ++ " new") ] ]


statusText : Midi.State -> String
statusText midi =
    case ( midi.supported, Midi.activeInput midi ) of
        ( False, _ ) ->
            "No MIDI in this browser"

        ( True, Just device ) ->
            device.name

        ( True, Nothing ) ->
            "No instrument"


menuItems : (Msg -> msg) -> Midi.State -> List Midi.Device -> List (Html msg)
menuItems toMsg midi unseen =
    if List.isEmpty midi.inputs then
        [ Html.p [ Attr.class "instrument-menu-empty" ] [ Html.text "No MIDI input is connected." ] ]

    else
        List.map (inputButton toMsg midi.activeInputId unseen) midi.inputs


inputButton : (Msg -> msg) -> Maybe String -> List Midi.Device -> Midi.Device -> Html msg
inputButton toMsg activeId unseen device =
    Html.button
        [ Attr.classList [ ( "button", True ), ( "button-selected", activeId == Just device.id ) ]
        , Attr.attribute "aria-pressed" (boolString (activeId == Just device.id))
        , Events.onClick (toMsg (Chosen device))
        ]
        (Html.text device.name
            :: (if List.member device unseen then
                    [ Html.span [ Attr.class "instrument-new" ] [ Html.text "New" ] ]

                else
                    []
               )
        )


boolString : Bool -> String
boolString value =
    if value then
        "true"

    else
        "false"
