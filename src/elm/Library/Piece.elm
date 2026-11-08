module Library.Piece exposing (Details, Edition, Piece, decoder, encode, inCategory, isBuiltIn, matches, setDetails, sortByRecency)

{-| One entry in the library: a MusicXML score and the user's metadata for it.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Library.Detail as Detail exposing (Filled)
import Library.Genre as Genre exposing (Genre)
import Library.Period as Period exposing (Period)
import Score.Key as Key exposing (ChosenKey)
import Time


{-| `filledByAssistant` lists the details the assistant filled in that the user has not yet reviewed.
`edition` is present only for a built-in piece, which ships with the app rather than being added by the user.
-}
type alias Piece =
    { id : String
    , title : String
    , composer : String
    , arranger : String
    , genre : Maybe Genre
    , period : Maybe Period
    , fileName : String
    , musicXml : String
    , chosenKey : Maybe ChosenKey
    , filledByAssistant : List Filled
    , addedAt : Time.Posix
    , lastOpenedAt : Time.Posix
    , edition : Maybe Edition
    }


{-| Where a built-in piece's edition comes from: its file shipped with the app, its license, and the address of its source.
-}
type alias Edition =
    { file : String
    , license : String
    , source : String
    }


isBuiltIn : Piece -> Bool
isBuiltIn piece =
    piece.edition /= Nothing


{-| The details the user can edit.
-}
type alias Details =
    { title : String
    , composer : String
    , arranger : String
    , genre : Maybe Genre
    , period : Maybe Period
    }


{-| Applies details the user has reviewed. Only a classical piece, or one without a genre, keeps a period.
-}
setDetails : Details -> Piece -> Piece
setDetails details piece =
    { piece
        | title = String.trim details.title
        , composer = String.trim details.composer
        , arranger = String.trim details.arranger
        , genre = details.genre
        , period =
            if details.genre == Nothing || details.genre == Just Genre.Classical then
                details.period

            else
                Nothing
        , filledByAssistant = []
    }


{-| Whether a search string appears in the title, composer, or arranger, ignoring case.
-}
matches : String -> Piece -> Bool
matches query piece =
    let
        needle =
            String.toLower (String.trim query)
    in
    needle == "" || String.contains needle (String.toLower (String.join " " [ piece.title, piece.composer, piece.arranger ]))


{-| Whether a piece has the chosen genre and period, where `Nothing` stands for any.
-}
inCategory : Maybe Genre -> Maybe Period -> Piece -> Bool
inCategory genre period piece =
    (genre == Nothing || genre == piece.genre) && (period == Nothing || period == piece.period)


sortByRecency : List Piece -> List Piece
sortByRecency =
    List.sortBy (.lastOpenedAt >> Time.posixToMillis >> negate)


{-| Encodes a piece added by the user, leaving out the details it does not have.
-}
encode : Piece -> Encode.Value
encode piece =
    Encode.object
        ([ ( "id", Encode.string piece.id )
         , ( "title", Encode.string piece.title )
         , ( "composer", Encode.string piece.composer )
         , ( "arranger", Encode.string piece.arranger )
         , ( "fileName", Encode.string piece.fileName )
         , ( "musicXml", Encode.string piece.musicXml )
         , ( "filledByAssistant", Encode.list Detail.encode piece.filledByAssistant )
         , ( "addedAt", Encode.int (Time.posixToMillis piece.addedAt) )
         , ( "lastOpenedAt", Encode.int (Time.posixToMillis piece.lastOpenedAt) )
         ]
            ++ optionalField "genre" Genre.encode piece.genre
            ++ optionalField "period" Period.encode piece.period
            ++ optionalField "chosenKey" Key.encodeChosen piece.chosenKey
        )


optionalField : String -> (a -> Encode.Value) -> Maybe a -> List ( String, Encode.Value )
optionalField name encodeValue value =
    value |> Maybe.map (\present -> [ ( name, encodeValue present ) ]) |> Maybe.withDefault []


{-| Decodes a piece. A piece stored before these details existed has no arranger, genre, period,
or chosen key, and nothing filled in by the assistant.
-}
decoder : Decoder Piece
decoder =
    Decode.succeed Piece
        |> andMap (Decode.field "id" Decode.string)
        |> andMap (Decode.field "title" Decode.string)
        |> andMap (Decode.field "composer" Decode.string)
        |> andMap (withDefault "" (Decode.field "arranger" Decode.string))
        |> andMap (Decode.maybe (Decode.field "genre" Genre.decoder))
        |> andMap (Decode.maybe (Decode.field "period" Period.decoder))
        |> andMap (Decode.field "fileName" Decode.string)
        |> andMap (Decode.field "musicXml" Decode.string)
        |> andMap (Decode.maybe (Decode.field "chosenKey" Key.chosenDecoder))
        |> andMap (withDefault [] (Decode.field "filledByAssistant" (Decode.list Detail.decoder)))
        |> andMap (Decode.field "addedAt" posixDecoder)
        |> andMap (Decode.field "lastOpenedAt" posixDecoder)
        |> andMap (Decode.succeed Nothing)


andMap : Decoder a -> Decoder (a -> b) -> Decoder b
andMap =
    Decode.map2 (|>)


withDefault : a -> Decoder a -> Decoder a
withDefault fallback field =
    Decode.oneOf [ field, Decode.succeed fallback ]


posixDecoder : Decoder Time.Posix
posixDecoder =
    Decode.map Time.millisToPosix Decode.int
