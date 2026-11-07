module Ui.Outside exposing (whenOutside)

{-| Telling DOM events that happen outside an element from those inside it.
-}

import Json.Decode as Decode exposing (Decoder)


{-| Succeeds with a message when the element in the given field of an event, such as `target`
or `relatedTarget`, lies outside the element with the given id. A missing element counts as outside.
-}
whenOutside : String -> String -> msg -> Decoder msg
whenOutside field id msg =
    Decode.field field (isInside id)
        |> Decode.andThen
            (\inside ->
                if inside then
                    Decode.fail "inside"

                else
                    Decode.succeed msg
            )


isInside : String -> Decoder Bool
isInside id =
    Decode.oneOf
        [ Decode.field "id" Decode.string
            |> Decode.andThen
                (\elementId ->
                    if elementId == id then
                        Decode.succeed True

                    else
                        Decode.field "parentNode" (Decode.lazy (\_ -> isInside id))
                )
        , Decode.succeed False
        ]
