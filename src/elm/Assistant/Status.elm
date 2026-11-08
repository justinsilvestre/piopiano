module Assistant.Status exposing (Connection(..), Purpose(..), Status(..), connectionDecoder)

{-| Where the app stands with the assistant: the result of checking the connection, and the progress
of a request about one piece.
-}

import Assistant.Reply exposing (Proposals)
import Json.Decode as Decode exposing (Decoder)
import Library.Declared exposing (Declared)


type Connection
    = Reachable (List String)
    | Unreachable String
    | PasswordRefused


{-| Why the assistant is asked about a piece: to fill in the details of a piece just added, or to
propose details the user can keep or not.
-}
type Purpose
    = FillIn
    | Propose


{-| `Reading` waits for the text the file declares, which is then sent to the assistant in `Asking`.
-}
type Status
    = Reading Purpose
    | Asking Purpose Declared
    | Failed Purpose
    | Proposed Proposals


connectionDecoder : Decoder Connection
connectionDecoder =
    Decode.field "status" Decode.string
        |> Decode.andThen
            (\status ->
                case status of
                    "reachable" ->
                        Decode.map Reachable (Decode.field "models" (Decode.list Decode.string))

                    "refused" ->
                        Decode.succeed PasswordRefused

                    _ ->
                        Decode.map Unreachable (Decode.field "reason" Decode.string)
            )
