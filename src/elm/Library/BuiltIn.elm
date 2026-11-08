module Library.BuiltIn exposing (Choice, Entry, choiceDecoder, choiceOf, encodeChoice, manifestDecoder, toPiece)

{-| The built-in pieces that ship with the app, and what the user has chosen for each of them.

A built-in piece's file is not held in memory: its piece has an empty `musicXml` until it is loaded for opening.

-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Library.Piece exposing (Piece)
import Score.Key as Key exposing (ChosenKey)
import Time


{-| One entry of the manifest. `file` is the name of the compressed MusicXML file shipped with the app.
-}
type alias Entry =
    { id : String
    , file : String
    , title : String
    , composer : String
    , arranger : String
    , license : String
    , source : String
    }


{-| The user's data for a built-in piece, stored under the piece's id.
-}
type alias Choice =
    { id : String
    , chosenKey : Maybe ChosenKey
    , lastOpenedAt : Time.Posix
    }


{-| A built-in piece as a library entry, with the user's choices applied.
-}
toPiece : List Choice -> Entry -> Piece
toPiece choices entry =
    let
        choice =
            List.filter (\candidate -> candidate.id == entry.id) choices |> List.head
    in
    { id = entry.id
    , title = entry.title
    , composer = entry.composer
    , arranger = entry.arranger
    , genre = Nothing
    , period = Nothing
    , fileName = entry.file
    , musicXml = ""
    , chosenKey = Maybe.andThen .chosenKey choice
    , filledByAssistant = []
    , addedAt = Time.millisToPosix 0
    , lastOpenedAt = choice |> Maybe.map .lastOpenedAt |> Maybe.withDefault (Time.millisToPosix 0)
    , edition = Just { file = entry.file, license = entry.license, source = entry.source }
    }


{-| The choices kept from a piece, when it is a built-in one.
-}
choiceOf : Piece -> Maybe Choice
choiceOf piece =
    piece.edition |> Maybe.map (\_ -> { id = piece.id, chosenKey = piece.chosenKey, lastOpenedAt = piece.lastOpenedAt })


manifestDecoder : Decoder (List Entry)
manifestDecoder =
    Decode.list
        (Decode.map7 Entry
            (Decode.field "id" Decode.string)
            (Decode.field "file" Decode.string)
            (Decode.field "title" Decode.string)
            (Decode.field "composer" Decode.string)
            (Decode.oneOf [ Decode.field "arranger" Decode.string, Decode.succeed "" ])
            (Decode.field "license" Decode.string)
            (Decode.field "source" Decode.string)
        )


encodeChoice : Choice -> Encode.Value
encodeChoice choice =
    Encode.object
        (( "id", Encode.string choice.id )
            :: ( "lastOpenedAt", Encode.int (Time.posixToMillis choice.lastOpenedAt) )
            :: (choice.chosenKey |> Maybe.map (\key -> [ ( "chosenKey", Key.encodeChosen key ) ]) |> Maybe.withDefault [])
        )


choiceDecoder : Decoder Choice
choiceDecoder =
    Decode.map3 Choice
        (Decode.field "id" Decode.string)
        (Decode.maybe (Decode.field "chosenKey" Key.chosenDecoder))
        (Decode.field "lastOpenedAt" (Decode.map Time.millisToPosix Decode.int))
