module Page.LibraryDetails exposing (Effect(..), Model, Msg, cancel, init, titleFieldId, update, view)

{-| The form for editing a piece's details in the library. It shows which details the assistant
filled in, and lets the user ask the assistant and keep any of its proposals.
-}

import Assistant.Fill as Fill
import Assistant.Reply exposing (Proposal, Proposals)
import Assistant.Status exposing (Purpose(..), Status(..))
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Detail as Detail exposing (Detail, Source)
import Library.Genre as Genre
import Library.Period as Period
import Library.Piece as Piece exposing (Piece)
import Session exposing (Session)
import Settings.Assistant as Assistant
import Ui.Choice as Choice


type alias Model =
    { id : String
    , details : Piece.Details
    }


type Msg
    = Changed Piece.Details
    | Submitted
    | Cancelled
    | AskPressed


{-| `Close` ends editing without saving.
-}
type Effect
    = Save String Piece.Details
    | Close String
    | Ask String


{-| The message that cancels editing.
-}
cancel : Msg
cancel =
    Cancelled


{-| The id of the title field.
-}
titleFieldId : String
titleFieldId =
    fieldId "Title"


fieldId : String -> String
fieldId name =
    "edit-details-" ++ String.toLower name


init : Piece -> Model
init piece =
    { id = piece.id, details = { title = piece.title, composer = piece.composer, arranger = piece.arranger, genre = piece.genre, period = piece.period } }


{-| Returns the form, or nothing once it is closed.
-}
update : Msg -> Model -> ( Maybe Model, List Effect )
update msg model =
    case msg of
        Changed details ->
            ( Just { model | details = details }, [] )

        Submitted ->
            ( Nothing, [ Save model.id model.details ] )

        Cancelled ->
            ( Nothing, [ Close model.id ] )

        AskPressed ->
            ( Just model, [ Ask model.id ] )


view : Session -> Piece -> Model -> Html Msg
view session piece model =
    let
        details =
            model.details

        proposals =
            case Session.assistantStatus piece.id session of
                Just (Proposed proposed) ->
                    proposed

                _ ->
                    noProposals

        field detail control suggestion =
            Html.div [ Attr.class "details-field" ] [ control, filledNote piece detail, suggestion ]
    in
    Html.form [ Attr.class "details-form", Events.onSubmit Submitted ]
        [ field Detail.Title (textInput "Title" details.title (\title -> { details | title = title })) (textOffer details.title proposals.title (\title -> { details | title = title }))
        , field Detail.Composer (textInput "Composer" details.composer (\composer -> { details | composer = composer })) (textOffer details.composer proposals.composer (\composer -> { details | composer = composer }))
        , field Detail.Arranger (textInput "Arranger" details.arranger (\arranger -> { details | arranger = arranger })) (textOffer details.arranger proposals.arranger (\arranger -> { details | arranger = arranger }))
        , field Detail.Genre
            (Choice.view "Genre" (Genre.choices "None") details.genre (\genre -> Changed { details | genre = genre }))
            (choiceOffer Genre.label details.genre proposals.genre (\genre -> { details | genre = Just genre }))
        , if details.genre == Nothing || details.genre == Just Genre.Classical then
            field Detail.Period
                (Choice.view "Period" (Period.choices "None") details.period (\period -> Changed { details | period = period }))
                (choiceOffer Period.label details.period proposals.period (\period -> { details | period = Just period }))

          else
            Html.text ""
        , assistantControls session piece model
        , Html.div [ Attr.class "button-row" ]
            [ Html.button [ Attr.class "button button-primary", Attr.type_ "submit" ] [ Html.text "Save" ]
            , Html.button [ Attr.class "button", Attr.type_ "button", Events.onClick Cancelled ] [ Html.text "Cancel" ]
            ]
        ]


noProposals : Proposals
noProposals =
    { title = Nothing, composer = Nothing, arranger = Nothing, genre = Nothing, period = Nothing }


textInput : String -> String -> (String -> Piece.Details) -> Html Msg
textInput name value change =
    Html.label [] [ Html.text name, Html.input [ Attr.id (fieldId name), Attr.value value, Events.onInput (change >> Changed) ] [] ]


filledNote : Piece -> Detail -> Html msg
filledNote piece detail =
    case List.filter (\filled -> filled.detail == detail) piece.filledByAssistant of
        filled :: _ ->
            Html.span [ Attr.class "filled-note" ] [ Html.text ("Filled in by the assistant " ++ Detail.describeSource filled.source) ]

        [] ->
            Html.text ""


textOffer : String -> Maybe (Proposal String) -> (String -> Piece.Details) -> Html Msg
textOffer current proposal use =
    case proposal of
        Just { value, source } ->
            if value /= current then
                offer value source (use value)

            else
                Html.text ""

        Nothing ->
            Html.text ""


choiceOffer : (a -> String) -> Maybe a -> Maybe (Proposal a) -> (a -> Piece.Details) -> Html Msg
choiceOffer toLabel current proposal use =
    case proposal of
        Just { value, source } ->
            if Just value /= current then
                offer (toLabel value) source (use value)

            else
                Html.text ""

        Nothing ->
            Html.text ""


offer : String -> Source -> Piece.Details -> Html Msg
offer shown source used =
    Html.span [ Attr.class "suggestion" ]
        [ Html.text ("Suggested " ++ Detail.describeSource source ++ ": " ++ shown)
        , Html.button [ Attr.class "button button-quiet", Attr.type_ "button", Attr.attribute "aria-label" ("Use " ++ shown), Events.onClick (Changed used) ] [ Html.text "Use" ]
        ]


{-| Asking the assistant, and what came of it. Hidden while the assistant is off.
-}
assistantControls : Session -> Piece -> Model -> Html Msg
assistantControls session piece model =
    if not (Assistant.isReady session.data.settings.assistant) then
        Html.text ""

    else
        Html.div [ Attr.class "button-row assistant-controls", Attr.attribute "role" "status" ]
            (case Session.assistantStatus piece.id session of
                Just (Reading _) ->
                    [ Html.text "Asking the assistant…" ]

                Just (Asking _ _) ->
                    [ Html.text "Asking the assistant…" ]

                Just (Failed Propose) ->
                    [ Html.text "The assistant could not be reached, or its reply could not be used."
                    , button "Try again" AskPressed
                    ]

                Just (Proposed proposals) ->
                    if Fill.adoptAll proposals model.details == model.details then
                        [ Html.text "The assistant has nothing to add." ]

                    else
                        [ button "Use all suggestions" (Changed (Fill.adoptAll proposals model.details)) ]

                _ ->
                    [ button "Ask the assistant" AskPressed ]
            )


button : String -> Msg -> Html Msg
button label msg =
    Html.button [ Attr.class "button", Attr.type_ "button", Events.onClick msg ] [ Html.text label ]
