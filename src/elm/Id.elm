module Id exposing (generator)

{-| Random identifiers for user data. They are 32 hexadecimal digits, long enough that records
created on different devices never collide when bundles are merged.
-}

import Random exposing (Generator)


generator : Generator String
generator =
    Random.list 32 hexDigit
        |> Random.map String.fromList


hexDigit : Generator Char
hexDigit =
    Random.int 0 15
        |> Random.map (\n -> Maybe.withDefault '0' (String.uncons (String.slice n (n + 1) "0123456789abcdef") |> Maybe.map Tuple.first))
