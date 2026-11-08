module Settings.Assistant exposing (Assistant, decoder, default, encode, isReady)

{-| How the app reaches the assistant: the user's own language model server. The password is kept
apart from these settings, so that it never enters a bundle.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode


type alias Assistant =
    { enabled : Bool
    , serverUrl : String
    , username : String
    , model : String
    , fillNewPieces : Bool
    }


default : Assistant
default =
    { enabled = False, serverUrl = "", username = "", model = "", fillNewPieces = False }


{-| Whether the assistant is turned on and has a server and a model to ask.
-}
isReady : Assistant -> Bool
isReady assistant =
    assistant.enabled && not (String.isEmpty (String.trim assistant.serverUrl)) && not (String.isEmpty assistant.model)


encode : Assistant -> Encode.Value
encode assistant =
    Encode.object
        [ ( "enabled", Encode.bool assistant.enabled )
        , ( "serverUrl", Encode.string assistant.serverUrl )
        , ( "username", Encode.string assistant.username )
        , ( "model", Encode.string assistant.model )
        , ( "fillNewPieces", Encode.bool assistant.fillNewPieces )
        ]


decoder : Decoder Assistant
decoder =
    Decode.map5 Assistant
        (Decode.field "enabled" Decode.bool)
        (Decode.field "serverUrl" Decode.string)
        (Decode.field "username" Decode.string)
        (Decode.field "model" Decode.string)
        (Decode.field "fillNewPieces" Decode.bool)
