module Scales exposing (Scales, decoder, defaultDailyGoal, encode)

{-| The user's scales level and options, stored once the user has chosen a level.
The level is an `Int` from 0 (Initial) to 8, independent of the sight-reading level.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Time


{-| `levelSetAt` is when the level was last chosen or changed, which decides which record wins when bundles are merged.
`dailyGoal` is no longer used, and is kept only so that stored records stay valid.
-}
type alias Scales =
    { level : Int
    , levelSetAt : Time.Posix
    , dailyGoal : Int
    }


defaultDailyGoal : Int
defaultDailyGoal =
    3


encode : Scales -> Encode.Value
encode scales =
    Encode.object
        [ ( "level", Encode.int scales.level )
        , ( "levelSetAt", Encode.int (Time.posixToMillis scales.levelSetAt) )
        , ( "dailyGoal", Encode.int scales.dailyGoal )
        ]


{-| A record without a daily goal decodes with the default one.
-}
decoder : Decoder Scales
decoder =
    Decode.map3 Scales
        (Decode.field "level" Decode.int)
        (Decode.field "levelSetAt" (Decode.map Time.millisToPosix Decode.int))
        (Decode.oneOf [ Decode.field "dailyGoal" Decode.int, Decode.succeed defaultDailyGoal ])
