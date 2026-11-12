module Library.Genre exposing (Genre(..), all, choices, decoder, encode, fromLabel, label, mostCommonFirst)

{-| The kind of music a piece is, chosen from a fixed list.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode


type Genre
    = Classical
    | Jazz
    | Pop
    | FilmAndGame
    | Folk
    | Exercise


all : List Genre
all =
    [ Classical, Jazz, Pop, FilmAndGame, Folk, Exercise ]


label : Genre -> String
label genre =
    case genre of
        Classical ->
            "Classical"

        Jazz ->
            "Jazz"

        Pop ->
            "Pop"

        FilmAndGame ->
            "Film and game"

        Folk ->
            "Folk"

        Exercise ->
            "Exercise"


{-| Each genre among the given ones once, the most common first. Genres equally common keep the order of `all`.
-}
mostCommonFirst : List Genre -> List Genre
mostCommonFirst genres =
    let
        count genre =
            List.length (List.filter ((==) genre) genres)
    in
    List.filter (\genre -> count genre > 0) all
        |> List.sortBy (count >> negate)


{-| The genres to choose from, after an entry for none with the given label.
-}
choices : String -> List ( String, Maybe Genre )
choices noneLabel =
    ( noneLabel, Nothing ) :: List.map (\genre -> ( label genre, Just genre )) all


{-| Reads a genre from its label, as the user and the assistant see it.
-}
fromLabel : String -> Maybe Genre
fromLabel text =
    List.filter (\genre -> label genre == text) all |> List.head


encode : Genre -> Encode.Value
encode genre =
    Encode.string (label genre)


decoder : Decoder Genre
decoder =
    Decode.string
        |> Decode.andThen (fromLabel >> Maybe.map Decode.succeed >> Maybe.withDefault (Decode.fail "unknown genre"))
