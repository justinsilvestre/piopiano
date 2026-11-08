module Assistant.Fill exposing (adoptAll, fill)

{-| Fills in the details of a piece from what the assistant proposed, without replacing anything
the user typed, or takes on all of the proposals at the user's request.
-}

import Assistant.Reply exposing (Proposal, Proposals)
import Assistant.Words as Words
import Library.Detail as Detail exposing (Detail, Filled)
import Library.FileDetails exposing (FileDetails)
import Library.Genre as Genre
import Library.Piece exposing (Details, Piece)


{-| Fills in each empty detail, and replaces a title, composer, or arranger the file gave only with a
fuller form of the same, such as "Frédéric Chopin" for "Chopin". A detail that differs from the
file's was typed by the user and is kept. Each detail filled in is recorded with where it came from.
-}
fill : FileDetails -> Proposals -> Piece -> Piece
fill fromFile proposals piece =
    let
        title =
            replacement (fromFile.title == "" && piece.title == piece.fileName) fromFile.title piece.title proposals.title

        composer =
            replacement False fromFile.composer piece.composer proposals.composer

        arranger =
            replacement False fromFile.arranger piece.arranger proposals.arranger

        genre =
            unlessSet piece.genre proposals.genre

        finalGenre =
            orCurrent piece.genre genre

        period =
            if finalGenre == Nothing || finalGenre == Just Genre.Classical then
                unlessSet piece.period proposals.period

            else
                Nothing

        filled =
            List.filterMap identity
                [ Maybe.map (filledFrom Detail.Title) title
                , Maybe.map (filledFrom Detail.Composer) composer
                , Maybe.map (filledFrom Detail.Arranger) arranger
                , Maybe.map (filledFrom Detail.Genre) genre
                , Maybe.map (filledFrom Detail.Period) period
                ]
    in
    { piece
        | title = valueOr piece.title title
        , composer = valueOr piece.composer composer
        , arranger = valueOr piece.arranger arranger
        , genre = finalGenre
        , period = orCurrent piece.period period
        , filledByAssistant = List.filter (\entry -> not (List.any (\new -> new.detail == entry.detail) filled)) piece.filledByAssistant ++ filled
    }


{-| Takes on every proposed detail, as when the user chooses to keep all of them.
-}
adoptAll : Proposals -> Details -> Details
adoptAll proposals details =
    { title = valueOr details.title proposals.title
    , composer = valueOr details.composer proposals.composer
    , arranger = valueOr details.arranger proposals.arranger
    , genre = orCurrent details.genre proposals.genre
    , period = orCurrent details.period proposals.period
    }


{-| The proposal, if it may take the place of the current value: when the current value is empty or
stands in for a missing one, or when it is the file's and the proposal is a fuller form of it.
-}
replacement : Bool -> String -> String -> Maybe (Proposal String) -> Maybe (Proposal String)
replacement standsIn fileValue current proposal =
    let
        mayReplace candidate =
            candidate.value /= current && (current == "" || standsIn || (current == fileValue && Words.isFullerForm current candidate.value))
    in
    proposal
        |> Maybe.andThen
            (\candidate ->
                if mayReplace candidate then
                    Just candidate

                else
                    Nothing
            )


unlessSet : Maybe a -> Maybe (Proposal a) -> Maybe (Proposal a)
unlessSet current proposal =
    case current of
        Just _ ->
            Nothing

        Nothing ->
            proposal


orCurrent : Maybe a -> Maybe (Proposal a) -> Maybe a
orCurrent current proposal =
    case proposal of
        Just { value } ->
            Just value

        Nothing ->
            current


valueOr : String -> Maybe (Proposal String) -> String
valueOr current proposal =
    Maybe.map .value proposal |> Maybe.withDefault current


filledFrom : Detail -> Proposal a -> Filled
filledFrom detail proposal =
    { detail = detail, source = proposal.source }
