module Library.Period exposing (Period(..), all, choices, decoder, encode, fromLabel, label)

{-| The period of a classical piece, chosen from a fixed list.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode


type Period
    = Baroque
    | ClassicalPeriod
    | Romantic
    | Modern


all : List Period
all =
    [ Baroque, ClassicalPeriod, Romantic, Modern ]


label : Period -> String
label period =
    case period of
        Baroque ->
            "Baroque"

        ClassicalPeriod ->
            "Classical"

        Romantic ->
            "Romantic"

        Modern ->
            "Modern"


{-| The label with the years the period lasted until, for choosing one.
-}
describe : Period -> String
describe period =
    case period of
        Baroque ->
            "Baroque (until about 1750)"

        ClassicalPeriod ->
            "Classical (until about 1820)"

        Romantic ->
            "Romantic (until about 1900)"

        Modern ->
            "Modern"


{-| The periods to choose from, each with the years it lasted until, after an entry for none with the given label.
-}
choices : String -> List ( String, Maybe Period )
choices noneLabel =
    ( noneLabel, Nothing ) :: List.map (\period -> ( describe period, Just period )) all


{-| Reads a period from its label, as the user and the assistant see it.
-}
fromLabel : String -> Maybe Period
fromLabel text =
    List.filter (\period -> label period == text) all |> List.head


encode : Period -> Encode.Value
encode period =
    Encode.string (label period)


decoder : Decoder Period
decoder =
    Decode.string
        |> Decode.andThen (fromLabel >> Maybe.map Decode.succeed >> Maybe.withDefault (Decode.fail "unknown period"))
