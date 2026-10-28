module Score.Hand exposing (Hand(..), Hands(..), decoder, encodeHands, handsDecoder, handsLabel, includes, other)

{-| Which hand plays a note, and which hands the user has chosen to listen to or practice.
The right hand plays the top staff of a piano score; the left hand plays the rest.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode


type Hand
    = RightHand
    | LeftHand


type Hands
    = Both
    | RightOnly
    | LeftOnly


includes : Hands -> Hand -> Bool
includes hands hand =
    case ( hands, hand ) of
        ( Both, _ ) ->
            True

        ( RightOnly, RightHand ) ->
            True

        ( LeftOnly, LeftHand ) ->
            True

        _ ->
            False


{-| The hands not covered by a selection, which the app plays on the user's behalf.
-}
other : Hands -> Maybe Hands
other hands =
    case hands of
        Both ->
            Nothing

        RightOnly ->
            Just LeftOnly

        LeftOnly ->
            Just RightOnly


handsLabel : Hands -> String
handsLabel hands =
    case hands of
        Both ->
            "Both hands"

        RightOnly ->
            "Right hand"

        LeftOnly ->
            "Left hand"


decoder : Decoder Hand
decoder =
    Decode.string
        |> Decode.andThen
            (\value ->
                case value of
                    "right" ->
                        Decode.succeed RightHand

                    "left" ->
                        Decode.succeed LeftHand

                    _ ->
                        Decode.fail ("Unknown hand: " ++ value)
            )


encodeHands : Hands -> Encode.Value
encodeHands hands =
    Encode.string (handsToString hands)


handsDecoder : Decoder Hands
handsDecoder =
    Decode.string
        |> Decode.andThen
            (\value ->
                case handsFromString value of
                    Just hands ->
                        Decode.succeed hands

                    Nothing ->
                        Decode.fail ("Unknown hands: " ++ value)
            )


handsToString : Hands -> String
handsToString hands =
    case hands of
        Both ->
            "both"

        RightOnly ->
            "right"

        LeftOnly ->
            "left"


handsFromString : String -> Maybe Hands
handsFromString value =
    case value of
        "both" ->
            Just Both

        "right" ->
            Just RightOnly

        "left" ->
            Just LeftOnly

        _ ->
            Nothing
