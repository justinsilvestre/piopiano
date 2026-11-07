module Library.Piece exposing (Piece, decoder, encode, matches, sortByRecency)

{-| One entry in the library: a MusicXML score and the user's metadata for it.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.Key as Key exposing (ChosenKey)
import Time


type alias Piece =
    { id : String
    , title : String
    , composer : String
    , fileName : String
    , musicXml : String
    , chosenKey : Maybe ChosenKey
    , addedAt : Time.Posix
    , lastOpenedAt : Time.Posix
    }


{-| Whether a search string appears in the title or composer, ignoring case.
-}
matches : String -> Piece -> Bool
matches query piece =
    let
        needle =
            String.toLower (String.trim query)
    in
    needle == "" || String.contains needle (String.toLower (piece.title ++ " " ++ piece.composer))


sortByRecency : List Piece -> List Piece
sortByRecency =
    List.sortBy (.lastOpenedAt >> Time.posixToMillis >> negate)


{-| Encodes a piece, leaving out the key the user chose when they have not chosen one.
-}
encode : Piece -> Encode.Value
encode piece =
    Encode.object
        ([ ( "id", Encode.string piece.id )
         , ( "title", Encode.string piece.title )
         , ( "composer", Encode.string piece.composer )
         , ( "fileName", Encode.string piece.fileName )
         , ( "musicXml", Encode.string piece.musicXml )
         , ( "addedAt", Encode.int (Time.posixToMillis piece.addedAt) )
         , ( "lastOpenedAt", Encode.int (Time.posixToMillis piece.lastOpenedAt) )
         ]
            ++ chosenKeyField piece.chosenKey
        )


chosenKeyField : Maybe ChosenKey -> List ( String, Encode.Value )
chosenKeyField chosen =
    chosen |> Maybe.map (\key -> [ ( "chosenKey", Key.encodeChosen key ) ]) |> Maybe.withDefault []


{-| Decodes a piece. A piece stored before the user could choose its key, or without a choice, has no chosen key.
-}
decoder : Decoder Piece
decoder =
    Decode.map8 Piece
        (Decode.field "id" Decode.string)
        (Decode.field "title" Decode.string)
        (Decode.field "composer" Decode.string)
        (Decode.field "fileName" Decode.string)
        (Decode.field "musicXml" Decode.string)
        (Decode.maybe (Decode.field "chosenKey" Key.chosenDecoder))
        (Decode.field "addedAt" posixDecoder)
        (Decode.field "lastOpenedAt" posixDecoder)


posixDecoder : Decoder Time.Posix
posixDecoder =
    Decode.map Time.millisToPosix Decode.int
