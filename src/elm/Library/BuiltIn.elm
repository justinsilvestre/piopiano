module Library.BuiltIn exposing (Choice, Entry, choiceDecoder, choiceOf, encodeChoice, manifestDecoder, toPiece, toPieces)

{-| The built-in pieces that ship with the app, and what the user has chosen for each of them.

A built-in piece's file is not held in memory: its piece has an empty `musicXml` until it is loaded for opening.

-}

import Dict
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Library.Genre as Genre exposing (Genre)
import Library.Period as Period exposing (Period)
import Library.Piece exposing (Piece)
import Score.Key as Key exposing (ChosenKey)
import Time


{-| One entry of the manifest. `file` is the name of the compressed MusicXML file shipped with the app.
An entry may leave out its genre and period.
-}
type alias Entry =
    { id : String
    , file : String
    , title : String
    , composer : String
    , arranger : String
    , license : String
    , source : String
    , genre : Maybe Genre
    , period : Maybe Period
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
    withChoice (List.filter (\candidate -> candidate.id == entry.id) choices |> List.head) entry


{-| Every built-in piece as a library entry, with the user's choices applied.
-}
toPieces : List Choice -> List Entry -> List Piece
toPieces choices entries =
    let
        choicesById =
            Dict.fromList (List.map (\choice -> ( choice.id, choice )) choices)
    in
    List.map (\entry -> withChoice (Dict.get entry.id choicesById) entry) entries


withChoice : Maybe Choice -> Entry -> Piece
withChoice choice entry =
    { id = entry.id
    , title = entry.title
    , composer = entry.composer
    , arranger = entry.arranger
    , genre = entry.genre
    , period = entry.period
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
        (Decode.succeed Entry
            |> andMap (Decode.field "id" Decode.string)
            |> andMap (Decode.field "file" Decode.string)
            |> andMap (Decode.field "title" Decode.string)
            |> andMap (Decode.field "composer" Decode.string)
            |> andMap (Decode.oneOf [ Decode.field "arranger" Decode.string, Decode.succeed "" ])
            |> andMap (Decode.field "license" Decode.string)
            |> andMap (Decode.field "source" Decode.string)
            |> andMap (Decode.maybe (Decode.field "genre" Genre.decoder))
            |> andMap (Decode.maybe (Decode.field "period" Period.decoder))
        )


andMap : Decoder a -> Decoder (a -> b) -> Decoder b
andMap =
    Decode.map2 (|>)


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
