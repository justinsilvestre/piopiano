module Progress.Attempt exposing (Attempt, Mode(..), decoder, encode, forSection, modeLabel)

{-| One recorded run through a section in Practice or Play mode.
`accuracy` is the share of notes played correctly. `timing`, recorded only in Play mode, is the share of those that were in time.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.Hand as Hand exposing (Hands)
import Time


type alias Attempt =
    { id : String
    , pieceId : String
    , sectionId : String
    , mode : Mode
    , hands : Hands
    , tempoPercent : Int
    , accuracy : Float
    , timing : Maybe Float
    , wrongNotes : Int
    , stepsPlayed : Int
    , startedAt : Time.Posix
    , durationMs : Int
    }


type Mode
    = PracticeMode
    | PlayMode


modeLabel : Mode -> String
modeLabel mode =
    case mode of
        PracticeMode ->
            "Practice"

        PlayMode ->
            "Play"


forSection : String -> List Attempt -> List Attempt
forSection sectionId attempts =
    List.filter (\attempt -> attempt.sectionId == sectionId) attempts
        |> List.sortBy (.startedAt >> Time.posixToMillis >> negate)


encode : Attempt -> Encode.Value
encode attempt =
    Encode.object
        ([ ( "id", Encode.string attempt.id )
         , ( "pieceId", Encode.string attempt.pieceId )
         , ( "sectionId", Encode.string attempt.sectionId )
         , ( "mode", Encode.string (modeToString attempt.mode) )
         , ( "hands", Hand.encodeHands attempt.hands )
         , ( "tempoPercent", Encode.int attempt.tempoPercent )
         , ( "accuracy", Encode.float attempt.accuracy )
         , ( "wrongNotes", Encode.int attempt.wrongNotes )
         , ( "stepsPlayed", Encode.int attempt.stepsPlayed )
         , ( "startedAt", Encode.int (Time.posixToMillis attempt.startedAt) )
         , ( "durationMs", Encode.int attempt.durationMs )
         ]
            ++ (attempt.timing |> Maybe.map (\timing -> [ ( "timing", Encode.float timing ) ]) |> Maybe.withDefault [])
        )


decoder : Decoder Attempt
decoder =
    Decode.succeed Attempt
        |> field "id" Decode.string
        |> field "pieceId" Decode.string
        |> field "sectionId" Decode.string
        |> field "mode" modeDecoder
        |> field "hands" Hand.handsDecoder
        |> field "tempoPercent" Decode.int
        |> field "accuracy" Decode.float
        |> Decode.map2 (|>) (Decode.maybe (Decode.field "timing" Decode.float))
        |> field "wrongNotes" Decode.int
        |> field "stepsPlayed" Decode.int
        |> field "startedAt" (Decode.map Time.millisToPosix Decode.int)
        |> field "durationMs" Decode.int


field : String -> Decoder a -> Decoder (a -> b) -> Decoder b
field name valueDecoder =
    Decode.map2 (|>) (Decode.field name valueDecoder)


modeToString : Mode -> String
modeToString mode =
    case mode of
        PracticeMode ->
            "practice"

        PlayMode ->
            "play"


modeDecoder : Decoder Mode
modeDecoder =
    Decode.string
        |> Decode.andThen
            (\value ->
                case value of
                    "practice" ->
                        Decode.succeed PracticeMode

                    "play" ->
                        Decode.succeed PlayMode

                    _ ->
                        Decode.fail ("Unknown mode: " ++ value)
            )
