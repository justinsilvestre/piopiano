module Ui.Keyboard exposing (Config, view)

{-| An on-screen piano keyboard, for playing without a MIDI instrument.
Keys report note-on when pressed and note-off when released.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode
import Ui.Note as Note


type alias Config msg =
    { onNoteOn : Int -> msg
    , onNoteOff : Int -> msg
    , lowest : Int
    , highest : Int
    , highlighted : List Int
    }


view : Config msg -> Html msg
view config =
    Html.div [ Attr.class "keyboard", Attr.attribute "data-sticky-footer" "", Attr.attribute "role" "group", Attr.attribute "aria-label" "On-screen piano keyboard" ]
        (List.range config.lowest config.highest |> List.map (key config))


key : Config msg -> Int -> Html msg
key config midi =
    Html.button
        [ Attr.classList [ ( "key", True ), ( "key-black", Note.isBlack midi ), ( "key-lit", List.member midi config.highlighted ) ]
        , Attr.attribute "aria-label" (Note.name midi)
        , Attr.attribute "data-midi" (String.fromInt midi)
        , Events.on "pointerdown" (Decode.succeed (config.onNoteOn midi))
        , Events.on "pointerup" (Decode.succeed (config.onNoteOff midi))
        , Events.on "pointerleave" (Decode.succeed (config.onNoteOff midi))
        ]
        [ Html.span [ Attr.class "key-label" ] [ Html.text (keyLabel midi) ] ]


keyLabel : Int -> String
keyLabel midi =
    if modBy 12 midi == 0 then
        Note.name midi

    else
        ""
