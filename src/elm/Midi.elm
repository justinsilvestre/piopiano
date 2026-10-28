module Midi exposing (Device, State, activeInput, decoder, newInputs, preferredInput, unavailable)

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


{-| The input to listen to: the connected input the user chose most recently, given the names of
the inputs they have chosen, most recent first. Without any such input, the first one connected.
-}
preferredInput : List String -> State -> Maybe Device
preferredInput preferredNames state =
    let
        rank device =
            preferredNames
                |> List.indexedMap Tuple.pair
                |> List.filter (\( _, name ) -> name == device.name)
                |> List.head
                |> Maybe.map Tuple.first
                |> Maybe.withDefault (List.length preferredNames)
    in
    state.inputs
        |> List.indexedMap (\position device -> ( ( rank device, position ), device ))
        |> List.sortBy Tuple.first
        |> List.head
        |> Maybe.map Tuple.second


activeInput : State -> Maybe Device
activeInput state =
    List.filter (\device -> Just device.id == state.activeInputId) state.inputs |> List.head


{-| Inputs connected now that were not connected before.
-}
newInputs : State -> State -> List Device
newInputs before after =
    List.filter (\device -> not (List.member device.id (List.map .id before.inputs))) after.inputs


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
