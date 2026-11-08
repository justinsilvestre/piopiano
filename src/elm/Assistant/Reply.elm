module Assistant.Reply exposing (Context, Proposal, Proposals, read)

{-| Reads the assistant's reply and checks each detail before the app uses it. A detail that fails a
check is left out, never corrected.
-}

import Assistant.Words as Words
import Json.Decode as Decode exposing (Decoder)
import Library.CreditText as CreditText
import Library.Detail exposing (Source(..))
import Library.Genre as Genre exposing (Genre)
import Library.Period as Period exposing (Period)


type alias Proposal a =
    { value : a
    , source : Source
    }


type alias Proposals =
    { title : Maybe (Proposal String)
    , composer : Maybe (Proposal String)
    , arranger : Maybe (Proposal String)
    , genre : Maybe (Proposal Genre)
    , period : Maybe (Proposal Period)
    }


{-| What the checks need to know about the piece: the title it has now, the title its file declares,
and the file's rights lines.
-}
type alias Context =
    { title : String
    , fileTitle : String
    , rights : List String
    }


{-| Reads the reply's JSON text, keeping only the details that pass the checks.
-}
read : Context -> String -> Result Decode.Error Proposals
read context content =
    Decode.decodeString replyDecoder content |> Result.map (check context)


{-| A detail as the assistant gave it, before any checks.
-}
type alias Raw =
    { value : String, source : Source }


type alias RawReply =
    { title : Maybe Raw
    , composer : Maybe Raw
    , arranger : Maybe Raw
    , genre : Maybe Raw
    , period : Maybe Raw
    }


replyDecoder : Decoder RawReply
replyDecoder =
    Decode.map5 RawReply
        (rawField "title")
        (rawField "composer")
        (rawField "arranger")
        (rawField "genre")
        (rawField "period")


{-| A detail with a value. A value without a source is treated as the least certain kind.
-}
rawField : String -> Decoder (Maybe Raw)
rawField name =
    Decode.maybe (Decode.field name (Decode.field "value" (Decode.nullable Decode.string)))
        |> Decode.andThen
            (\value ->
                Decode.maybe (Decode.at [ name, "source" ] Decode.string)
                    |> Decode.map (\source -> Maybe.andThen identity value |> Maybe.map (\present -> { value = present, source = sourceFrom source }))
            )


sourceFrom : Maybe String -> Source
sourceFrom source =
    case source of
        Just "file" ->
            FromFile

        Just "file name" ->
            FromFileName

        _ ->
            FromKnownWork


check : Context -> RawReply -> Proposals
check context raw =
    let
        title =
            raw.title |> Maybe.andThen (plainText 150) |> Maybe.andThen (keepsCatalogueNumbers context.fileTitle)

        genre =
            raw.genre |> Maybe.andThen (parsed Genre.fromLabel)

        isClassical =
            Maybe.map .value genre == Just Genre.Classical || genre == Nothing
    in
    { title = title
    , composer =
        raw.composer
            |> Maybe.andThen (plainText 100)
            |> Maybe.andThen (notRightsHolder context.rights)
            |> Maybe.andThen (hasBasis (context.title :: List.map .value (List.filterMap identity [ title ])))
    , arranger = raw.arranger |> Maybe.andThen (plainText 100) |> Maybe.andThen (notRightsHolder context.rights)
    , genre = genre
    , period =
        if isClassical then
            raw.period |> Maybe.andThen (parsed Period.fromLabel)

        else
            Nothing
    }


{-| Accepts a single line of ordinary text of reasonable length that is not a placeholder.
-}
plainText : Int -> Raw -> Maybe (Proposal String)
plainText limit raw =
    let
        value =
            String.join " " (String.words (String.map spaceFor raw.value))
    in
    if String.isEmpty value || String.length value > limit || String.any (\char -> String.contains (String.fromChar char) "<>{}[]\\|") value || String.contains "://" value || CreditText.isPlaceholder value then
        Nothing

    else
        Just { value = value, source = raw.source }


spaceFor : Char -> Char
spaceFor char =
    if char == '\u{00A0}' || char == '\u{202F}' then
        ' '

    else
        char


parsed : (String -> Maybe a) -> Raw -> Maybe (Proposal a)
parsed fromLabel raw =
    fromLabel raw.value |> Maybe.map (\value -> { value = value, source = raw.source })


keepsCatalogueNumbers : String -> Proposal String -> Maybe (Proposal String)
keepsCatalogueNumbers fileTitle proposal =
    if List.all (\number -> List.member number (Words.catalogueNumbers proposal.value)) (Words.catalogueNumbers fileTitle) then
        Just proposal

    else
        Nothing


notRightsHolder : List String -> Proposal String -> Maybe (Proposal String)
notRightsHolder rights proposal =
    if List.any (\line -> String.contains (String.join " " (Words.words proposal.value)) (String.join " " (Words.words line))) rights then
        Nothing

    else
        Just proposal


{-| Drops a composer the assistant knows only from recognizing the work when a title names nothing
but a common form, such as "Prelude in E minor".
-}
hasBasis : List String -> Proposal String -> Maybe (Proposal String)
hasBasis titles proposal =
    if proposal.source == FromKnownWork && List.any Words.isGenericTitle titles then
        Nothing

    else
        Just proposal
