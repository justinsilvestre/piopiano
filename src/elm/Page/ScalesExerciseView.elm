module Page.ScalesExerciseView exposing (view)

{-| The view of the scales exercise screen, `Page.ScalesExercise`: a one-line header, what to play, the score once it has been played, and the result.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Html.Keyed as Keyed
import Json.Decode as Decode
import Json.Encode as Encode
import Page.PiecePlay as PiecePlay
import Page.ScalesExercise exposing (Model, Msg(..), Verdict)
import Page.ScalesExerciseRun as ScalesExerciseRun exposing (Phase(..), Run)
import Play.Engine as Engine
import Scales.Item as Item exposing (Hands(..), Motion(..), Range(..))
import Scales.Level as Level
import Scales.Request exposing (Request(..))
import Scales.Requirements as Requirements
import Score.Hand exposing (Hand(..))
import Score.Step as Step
import Session exposing (Session)
import Ui.Format as Format


{-| Notation is drawn larger than in the score view, as on the sight-reading exercise screen.
-}
zoomPercent : Int
zoomPercent =
    130


view : Session -> Model -> Html Msg
view session model =
    Html.main_ [ Attr.class "page page-exercise page-scales-exercise" ]
        (case ( model.run, model.verdict ) of
            ( _, Just verdict ) ->
                [ verdictView session verdict ]

            ( Just run, Nothing ) ->
                header model run
                    :: noticeLine model.notice
                    :: phaseControls run
                    :: notation model run
                    :: results model run

            ( Nothing, Nothing ) ->
                [ noticeLine model.notice
                , Html.p [ Attr.class "empty-state" ] [ Html.text (emptyMessage session model.request) ]
                , Html.button [ Attr.class "button", Events.onClick DonePressed ] [ Html.text "Back to scales" ]
                ]
        )


emptyMessage : Session -> Request -> String
emptyMessage session request =
    case ( session.data.scales, request ) of
        ( Nothing, _ ) ->
            "Choose a scales level first."

        ( Just _, DailySet ) ->
            "Today's scales set is done."

        ( Just _, LevelCheck ) ->
            "This level has nothing to check."

        ( Just _, PlayItem _ ) ->
            "This scale or arpeggio could not be found."

        ( Just _, Practice _ ) ->
            "This scale or arpeggio could not be found."


noticeLine : Maybe String -> Html Msg
noticeLine notice =
    case notice of
        Just text ->
            Html.p [ Attr.class "exercise-notice", Attr.attribute "role" "status" ] [ Html.text text ]

        Nothing ->
            Html.text ""



-- HEADER


header : Model -> Run -> Html Msg
header model run =
    Html.header [ Attr.class "exercise-header", Attr.attribute "data-sticky-header" "" ]
        [ Html.p [ Attr.class "exercise-header-text" ] [ Html.text (String.join " · " (headerParts model)) ]
        , case run.phase of
            Playing _ ->
                Html.button [ Attr.class "button button-quiet", Events.onClick StopPressed ] [ Html.text "Stop" ]

            _ ->
                Html.button [ Attr.class "button button-quiet", Events.onClick DonePressed ] [ Html.text (leaveText model.request) ]
        ]


{-| A practice sitting is stopped rather than left, since it is a series of runs.
-}
leaveText : Request -> String
leaveText request =
    case request of
        Practice _ ->
            "Stop"

        _ ->
            "Leave"


headerParts : Model -> List String
headerParts model =
    let
        position =
            if model.total > 1 then
                [ runPrefix model.request ++ String.fromInt model.position ++ " of " ++ String.fromInt model.total ]

            else
                []
    in
    position ++ [ requestText model.request, Level.name model.level ]


runPrefix : Request -> String
runPrefix request =
    case request of
        Practice _ ->
            "Run "

        _ ->
            ""


requestText : Request -> String
requestText request =
    case request of
        DailySet ->
            "Today's scales"

        LevelCheck ->
            "Scales level check"

        PlayItem _ ->
            "From memory"

        Practice _ ->
            "From memory"



-- PHASES


phaseControls : Run -> Html Msg
phaseControls run =
    case run.phase of
        Rendering ->
            Html.p [ Attr.class "loading" ] [ Html.text "Preparing the exercise…" ]

        Ready ->
            readyCard run

        Playing play ->
            Html.p [ Attr.class "exercise-status", Attr.attribute "aria-live" "polite" ]
                [ Html.text
                    (if PiecePlay.countingIn play then
                        "Count-in…"

                     else
                        "Playing"
                    )
                ]

        Finished _ ->
            Html.text ""


{-| What to play, without its notation, and the button that starts the count-in.
-}
readyCard : Run -> Html Msg
readyCard run =
    Html.div [ Attr.class "pattern-card exercise-introduction" ]
        [ Html.h2 [] [ Html.text (Item.name run.item) ]
        , Html.p [] [ Html.text (String.join " · " [ handsText run.item.hands, rangeText run.item.range, tempoText run ]) ]
        , Html.p [] [ Html.text "Play it from memory, up and back down, in time with the click. A measure of clicks counts you in." ]
        , Html.button [ Attr.class "button button-primary", Events.onClick StartPressed ] [ Html.text "Start" ]
        ]


handsText : Hands -> String
handsText hands =
    case hands of
        OneHand RightHand ->
            "Right hand"

        OneHand LeftHand ->
            "Left hand"

        Together Similar _ ->
            "Hands together"

        Together Contrary _ ->
            "Hands together, in contrary motion"


rangeText : Range -> String
rangeText range =
    case range of
        Fifth ->
            "Over a fifth"

        Octaves 1 ->
            "One octave"

        Octaves 2 ->
            "Two octaves"

        Octaves 3 ->
            "Three octaves"

        Octaves 4 ->
            "Four octaves"

        Octaves count ->
            String.fromInt count ++ " octaves"


{-| The click's speed, with a quarter-note beat up to Level 4 and a half-note beat from Level 5.
The beat is named in words, since common fonts lack the half-note symbol.
-}
tempoText : Run -> String
tempoText run =
    let
        beat =
            if run.level <= 4 then
                "Quarter note"

            else
                "Half note"
    in
    beat ++ " = " ++ String.fromInt (ScalesExerciseRun.tempoBpm run)



-- NOTATION


{-| The item's score, mounted from the start so that it reports its steps, but kept invisible until the run is finished, since the item is played from memory.
While hidden it takes no height, so that the page cannot be scrolled to an empty area.
It is keyed by the item's position, so that each item gets a fresh score.
-}
notation : Model -> Run -> Html Msg
notation model run =
    let
        isShown =
            case run.phase of
                Finished _ ->
                    True

                _ ->
                    False
    in
    Keyed.node "div"
        [ Attr.class "score-area exercise-score"
        , Attr.style "visibility"
            (if isShown then
                "visible"

             else
                "hidden"
            )
        , Attr.style "height"
            (if isShown then
                "auto"

             else
                "0"
            )
        , Attr.style "overflow"
            (if isShown then
                "visible"

             else
                "hidden"
            )
        , Attr.attribute "aria-hidden"
            (if isShown then
                "false"

             else
                "true"
            )
        ]
        [ ( String.fromInt model.position
          , Html.node "score-sheet"
                [ Attr.property "xml" (Encode.string run.musicXml)
                , Attr.attribute "zoom" (String.fromInt zoomPercent)
                , Attr.attribute "cursor-index" (String.fromInt (cursorOf run.phase))
                , Attr.attribute "cursor-state" "idle"
                , Attr.property "marks" (encodeMarks run.phase)
                , Events.on "score-loaded" (Decode.map ScoreLoaded (Decode.at [ "detail", "steps" ] Step.listDecoder))
                , Events.on "score-error" (Decode.succeed ScoreFailed)
                ]
                []
          )
        ]


{-| The step the hidden cursor is at. It follows the playback, so that the score sheet learns where every step's note heads are,
and stays on the last step reached once the run is finished, where the marks of that step belong.
Its state stays idle, so that it never scrolls the page.
-}
cursorOf : Phase -> Int
cursorOf phase =
    case phase of
        Playing play ->
            PiecePlay.cursorIndex play |> Maybe.withDefault 0

        Finished done ->
            PiecePlay.cursorIndex done.play |> Maybe.withDefault 0

        _ ->
            0


encodeMarks : Phase -> Encode.Value
encodeMarks phase =
    case phase of
        Finished done ->
            encodeStepMarks (PiecePlay.marks done.play) (PiecePlay.earlierMarks done.play)

        _ ->
            encodeStepMarks { correct = [], wrong = [], missed = [] } []


encodeStepMarks : Engine.Marks -> List PiecePlay.EarlierMarks -> Encode.Value
encodeStepMarks current earlier =
    Encode.object
        (stepMarksFields current
            ++ [ ( "earlier", Encode.list (\each -> Encode.object (( "index", Encode.int each.index ) :: stepMarksFields each.marks)) earlier ) ]
        )


stepMarksFields : Engine.Marks -> List ( String, Encode.Value )
stepMarksFields marks =
    [ ( "correct", Encode.list Encode.int marks.correct )
    , ( "wrong", Encode.list Encode.int marks.wrong )
    , ( "missed", Encode.list Encode.int marks.missed )
    ]



-- RESULT


results : Model -> Run -> List (Html Msg)
results model run =
    case run.phase of
        Finished done ->
            [ Html.section [ Attr.class "exercise-result", Attr.attribute "aria-label" "Result" ]
                [ Html.dl [ Attr.class "exercise-scores" ]
                    [ score "Notes" "exercise-score-notes" (Just done.summary.notes)
                    , score "Timing" "exercise-score-timing" done.summary.timing
                    ]
                ]
            , resultButtons model run
            ]

        _ ->
            []


score : String -> String -> Maybe Float -> Html Msg
score label class share =
    Html.div [ Attr.class "exercise-score" ]
        [ Html.dt [] [ Html.text label ]
        , Html.dd [ Attr.class class ] [ Html.text (Format.percentOrDash share) ]
        ]


{-| Going on, and outside a level check, playing it again or practicing it with its score.
A practice sitting offers one more run only after its last run.
-}
resultButtons : Model -> Run -> Html Msg
resultButtons model run =
    Html.div [ Attr.class "button-row" ]
        (Html.button [ Attr.class "button button-primary", Events.onClick NextPressed ] [ Html.text (nextText model) ]
            :: (case ( model.request, model.upcoming ) of
                    ( LevelCheck, _ ) ->
                        []

                    ( Practice _, [] ) ->
                        [ Html.button [ Attr.class "button", Events.onClick OnceMorePressed ] [ Html.text "Once more" ]
                        , scoreButton run
                        ]

                    ( Practice _, _ ) ->
                        [ scoreButton run ]

                    _ ->
                        [ Html.button [ Attr.class "button", Events.onClick AgainPressed ] [ Html.text "Go again" ]
                        , scoreButton run
                        ]
               )
        )


scoreButton : Run -> Html Msg
scoreButton run =
    Html.button [ Attr.class "button", Events.onClick (OpenItemPressed (Item.id run.item)) ] [ Html.text "Practice with the score" ]


nextText : Model -> String
nextText model =
    case ( model.upcoming, model.request ) of
        ( _ :: _, Practice _ ) ->
            "Next run"

        ( _ :: _, _ ) ->
            "Next"

        ( [], LevelCheck ) ->
            "See the result"

        ( [], _ ) ->
            "Done"



-- VERDICT


verdictView : Session -> Verdict -> Html Msg
verdictView session verdict =
    Html.section [ Attr.class "exercise-verdict" ]
        (if verdict.passed then
            [ Html.h1 [] [ Html.text "Scales level check passed" ]
            , Html.p [] [ Html.text ("Your scales level is now " ++ Level.name (Maybe.withDefault 0 (Maybe.map .level session.data.scales)) ++ ".") ]
            , doneButton
            ]

         else
            [ Html.h1 [] [ Html.text "Scales level check not passed yet" ]
            , Html.p [] [ Html.text "Keep playing your daily scales, and take the check again once every scale and arpeggio of your level is played well again." ]
            , if List.isEmpty verdict.fellShort then
                Html.text ""

              else
                Html.div []
                    [ Html.h2 [] [ Html.text "Fell short" ]
                    , Html.ul [] (List.map (\itemId -> Html.li [] [ Html.text (itemName itemId) ]) verdict.fellShort)
                    ]
            , doneButton
            ]
        )


doneButton : Html Msg
doneButton =
    Html.button [ Attr.class "button button-primary", Events.onClick DonePressed ] [ Html.text "Done" ]


{-| The name of the item with the given id, or the id itself when no level asks for it.
-}
itemName : String -> String
itemName itemId =
    Requirements.find itemId |> Maybe.map Item.name |> Maybe.withDefault itemId
