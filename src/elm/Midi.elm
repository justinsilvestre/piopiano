module Midi exposing (Device, State, decoder, unavailable)

{-| What the app knows about MIDI devices, as reported by the MIDI bridge.
-}

import Json.Decode as Decode exposing (Decoder)


type alias State =
    { supported : Bool
    , inputs : List Device
    , outputs : List Device
    , activeInputId : Maybe String
    , error : Maybe String
    }


type alias Device =
    { id : String
    , name : String
    }


unavailable : State
unavailable =
    { supported = False, inputs = [], outputs = [], activeInputId = Nothing, error = Nothing }


decoder : Decoder State
decoder =
    Decode.map5 State
        (Decode.field "supported" Decode.bool)
        (Decode.field "inputs" (Decode.list deviceDecoder))
        (Decode.field "outputs" (Decode.list deviceDecoder))
        (Decode.field "activeInputId" (Decode.nullable Decode.string))
        (Decode.field "error" (Decode.nullable Decode.string))


deviceDecoder : Decoder Device
deviceDecoder =
    Decode.map2 Device (Decode.field "id" Decode.string) (Decode.field "name" Decode.string)
