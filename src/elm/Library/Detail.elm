module Library.Detail exposing (Detail(..), Filled, Source(..), decoder, encode)

{-| The details of a piece the assistant can fill in, and where it found each one.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode


type Detail
    = Title
    | Composer
    | Arranger
    | Genre
    | Period


type Source
    = FromFile
    | FromFileName
    | FromKnownWork


{-| A detail the assistant filled in, which the user has not yet reviewed.
-}
type alias Filled =
    { detail : Detail
    , source : Source
    }


label : Detail -> String
label detail =
    case detail of
        Title ->
            "title"

        Composer ->
            "composer"

        Arranger ->
            "arranger"

        Genre ->
            "genre"

        Period ->
            "period"


encode : Filled -> Encode.Value
encode filled =
    Encode.object
        [ ( "detail", Encode.string (label filled.detail) )
        , ( "source", Encode.string (sourceKey filled.source) )
        ]


decoder : Decoder Filled
decoder =
    Decode.map2 Filled
        (Decode.field "detail" (keyed detailKeys))
        (Decode.field "source" (keyed sourceKeys))


sourceKey : Source -> String
sourceKey source =
    case source of
        FromFile ->
            "file"

        FromFileName ->
            "file name"

        FromKnownWork ->
            "known work"


detailKeys : List ( String, Detail )
detailKeys =
    List.map (\detail -> ( label detail, detail )) [ Title, Composer, Arranger, Genre, Period ]


sourceKeys : List ( String, Source )
sourceKeys =
    List.map (\source -> ( sourceKey source, source )) [ FromFile, FromFileName, FromKnownWork ]


keyed : List ( String, a ) -> Decoder a
keyed pairs =
    Decode.string
        |> Decode.andThen
            (\key ->
                case List.filter (\( candidate, _ ) -> candidate == key) pairs of
                    ( _, value ) :: _ ->
                        Decode.succeed value

                    [] ->
                        Decode.fail ("unknown value " ++ key)
            )
