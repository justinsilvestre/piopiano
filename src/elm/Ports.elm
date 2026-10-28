port module Ports exposing (receive, send)

{-| The two ports through which Elm talks to the bridges. Every message is a tagged JSON object;
`Bridge.Outgoing` builds the ones sent and `Bridge.Incoming` decodes the ones received.
-}

import Json.Decode
import Json.Encode


port send : Json.Encode.Value -> Cmd msg


port receive : (Json.Decode.Value -> msg) -> Sub msg
