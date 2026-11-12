module Page.LibraryRowNote exposing (Note(..), which)

{-| Which note about the assistant, if any, a user's own piece shows on its row.
-}

import Assistant.Status exposing (Purpose(..), Status(..))


type Note
    = NoNote
    | Filling
    | CouldNotFill { canRetry : Bool }
    | NeedsReview


{-| `hasFilledDetails` tells whether the assistant filled in details that the user has not yet reviewed.
-}
which : { assistantReady : Bool, status : Maybe Status, hasFilledDetails : Bool } -> Note
which { assistantReady, status, hasFilledDetails } =
    case status of
        Just (Reading FillIn) ->
            Filling

        Just (Asking FillIn _) ->
            Filling

        Just (Failed FillIn) ->
            CouldNotFill { canRetry = assistantReady }

        _ ->
            if hasFilledDetails then
                NeedsReview

            else
                NoNote
