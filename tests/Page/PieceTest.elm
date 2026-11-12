module Page.PieceTest exposing (suite)

import Dict
import Expect
import Fixtures exposing (note, step)
import Library.Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import Midi
import Page.Piece as Piece exposing (Activity(..), Effect(..), Mode(..), Model, Msg(..))
import Practice.Engine exposing (Timing(..))
import Score.Hand exposing (Hand(..))
import Session exposing (Session)
import Set
import Settings
import Test exposing (Test, describe, test)
import Time


session : Session
session =
    { data = { pieces = [], builtInChoices = [], sections = [], attempts = [], exercises = [], exerciseAttempts = [], scaleAttempts = [], sightReading = Nothing, scales = Nothing, settings = Settings.default }
    , midi = Midi.unavailable
    , now = Time.millisToPosix 1000000
    , zone = Time.utc
    , heldKeys = []
    , assistantPassword = Nothing
    , assistant = Dict.empty
    , deviceAnalyses = Dict.empty
    , builtIns = []
    , collections = []
    , shippedAnalysed = Set.empty
    , builtInGrades = Dict.empty
    , deviceGrades = Dict.empty
    , builtInIndex = Session.NotRead
    }


piece : Piece
piece =
    { id = "piece"
    , title = "Piece"
    , composer = ""
    , arranger = ""
    , genre = Nothing
    , period = Nothing
    , fileName = ""
    , musicXml = "<score-partwise/>"
    , chosenKey = Nothing
    , filledByAssistant = []
    , addedAt = Time.millisToPosix 0
    , lastOpenedAt = Time.millisToPosix 0
    , edition = Nothing
    }


{-| A section covering both measures of the loaded score.
-}
section : Section
section =
    Section.wholePiece "section" 1 2


{-| Two measures of quarter notes in the right hand.
-}
loaded : (Piece -> Model) -> Model
loaded open =
    let
        steps =
            List.map (\index -> step index (toFloat index * 0.25) [ note RightHand (60 + index) ]) (List.range 0 7)

        ( model, _, _ ) =
            Piece.update session (ScoreLoaded { steps = steps, measures = [], firstMeasure = 1, lastMeasure = 2 }) (open piece)
    in
    model


{-| The effects of the last of the messages, each sent to the model the one before left.
-}
effectsAfter : List Msg -> Model -> List Effect
effectsAfter messages model =
    List.foldl (\msg ( current, _ ) -> Piece.update session msg current |> (\( next, _, effects ) -> ( next, effects ))) ( model, [] ) messages
        |> Tuple.second


effectsAfterPlaying : Model -> List Effect
effectsAfterPlaying model =
    let
        ( playing, _, _ ) =
            Piece.update session StartPressed { model | mode = Perform }

        ( _, _, effects ) =
            Piece.onPlaybackEnded session playing
    in
    effects


sectionForm : Maybe Section -> Piece.SectionForm
sectionForm editing =
    { editing = editing, suggestion = Nothing, name = "A", start = "1", end = "2", chosenKey = Nothing, error = Nothing }


{-| Each effect that stores something, and how to bring it about.
-}
storingCases : List ( String, Model -> List Effect )
storingCases =
    [ ( "RecordAttempt", effectsAfterPlaying )
    , ( "CreateSection", effectsAfter [ SectionFormChanged (sectionForm Nothing), SectionFormSubmitted ] )
    , ( "CreateSections", effectsAfter [ DividePressed section, MeasureTapped 2 Nothing, DivisionFinished ] )
    , ( "UpdateSection", effectsAfter [ SectionFormChanged (sectionForm (Just section)), SectionFormSubmitted ] )
    , ( "UpdatePiece", effectsAfter [ PieceKeyChosen Nothing ] )
    , ( "DeleteSection", effectsAfter [ DeleteSectionPressed "section", DeleteSectionConfirmed "section" ] )
    ]


effectName : Effect -> String
effectName effect =
    case effect of
        RecordAttempt _ ->
            "RecordAttempt"

        CreateSection _ ->
            "CreateSection"

        CreateSections _ ->
            "CreateSections"

        UpdateSection _ ->
            "UpdateSection"

        UpdatePiece _ ->
            "UpdatePiece"

        DeleteSection _ ->
            "DeleteSection"

        KeyPressed _ ->
            "KeyPressed"

        KeyReleased _ ->
            "KeyReleased"

        BadgeChanged _ ->
            "BadgeChanged"

        ModeRemembered _ ->
            "ModeRemembered"

        WholeRunFinished _ ->
            "WholeRunFinished"


{-| The names of the effects of a Learn run that plays every note of the loaded score from the cursor on.
-}
effectNamesAfterLearning : Model -> List String
effectNamesAfterLearning model =
    List.foldl
        (\midi ( current, _ ) -> Piece.onNoteOn session Untimed midi current |> (\( next, _, effects ) -> ( next, effects )))
        ( after [ StartPressed ] { model | mode = Learn }, [] )
        (List.range (60 + model.cursor) 67)
        |> Tuple.second
        |> List.map effectName


{-| The model after each of the messages in turn.
-}
after : List Msg -> Model -> Model
after messages model =
    List.foldl (\msg current -> Piece.update session msg current |> (\( next, _, _ ) -> next)) model messages


{-| A library piece in the given mode, with the cursor moved to the second measure, which starts at step 4.
-}
atSecondMeasure : Mode -> Model
atSecondMeasure mode =
    after [ ModeChosen mode, MeasureTapped 2 Nothing ] (loaded Piece.init)


isIdle : Model -> Bool
isIdle model =
    model.activity == Idle


suite : Test
suite =
    describe "Page.Piece"
        [ describe "when a mode starts"
            (List.map
                (\mode ->
                    test ("begins " ++ Piece.modeLabel mode ++ " at the cursor") <|
                        \_ -> after [ StartPressed ] (atSecondMeasure mode) |> .cursor |> Expect.equal 4
                )
                [ Listen, Learn, Perform ]
            )
        , describe "when a run is stopped"
            (List.map
                (\mode ->
                    test ("returns the cursor to where " ++ Piece.modeLabel mode ++ " began") <|
                        \_ ->
                            after [ StartPressed ] (atSecondMeasure mode)
                                |> Piece.onPlaybackPosition 6
                                |> after [ StopPressed ]
                                |> .cursor
                                |> Expect.equal 4
                )
                [ Listen, Learn, Perform ]
            )
        , describe "when listening is paused"
            [ test "keeps the cursor where it stopped" <|
                \_ ->
                    after [ StartPressed ] (atSecondMeasure Listen)
                        |> Piece.onPlaybackPosition 6
                        |> after [ PausePressed ]
                        |> .cursor
                        |> Expect.equal 6
            , test "returns to where listening began when stopped afterwards" <|
                \_ ->
                    after [ StartPressed ] (atSecondMeasure Listen)
                        |> Piece.onPlaybackPosition 6
                        |> after [ PausePressed, StartPressed, StopPressed ]
                        |> .cursor
                        |> Expect.equal 4
            ]
        , describe "when another mode is chosen during a run"
            [ test "stops the run" <|
                \_ -> after [ StartPressed, ModeChosen Listen ] (atSecondMeasure Learn) |> isIdle |> Expect.equal True
            , test "records nothing" <|
                \_ -> effectsAfter [ StartPressed, ModeChosen Listen ] (atSecondMeasure Perform) |> List.map effectName |> List.member "RecordAttempt" |> Expect.equal False
            ]
        , describe "when a section is deleted"
            [ test "asks first, storing nothing" <|
                \_ -> effectsAfter [ DeleteSectionPressed "section" ] (loaded Piece.init) |> List.map effectName |> Expect.equal []
            ]
        , describe "for a generated piece"
            (List.map
                (\( name, effectsOf ) ->
                    test ("asks for no " ++ name) <|
                        \_ -> effectsOf (loaded Piece.initGenerated) |> List.map effectName |> List.member name |> Expect.equal False
                )
                storingCases
                ++ [ test "still passes on a key pressed on the screen" <|
                        \_ -> effectsAfter [ ScreenKeyPressed 60 ] (loaded Piece.initGenerated) |> List.map effectName |> Expect.equal [ "KeyPressed" ]
                   ]
            )
        , describe "when a run through the whole score of a generated piece reaches its end"
            [ test "reports it for a Perform run" <|
                \_ -> effectsAfterPlaying (loaded Piece.initGenerated) |> List.map effectName |> List.member "WholeRunFinished" |> Expect.equal True
            , test "reports it for a Learn run" <|
                \_ -> effectNamesAfterLearning (loaded Piece.initGenerated) |> List.member "WholeRunFinished" |> Expect.equal True
            ]
        , describe "when a run begun partway through a generated piece reaches its end"
            [ test "does not report a whole run for a Perform run" <|
                \_ -> effectsAfterPlaying (after [ MeasureTapped 2 Nothing ] (loaded Piece.initGenerated)) |> List.map effectName |> List.member "WholeRunFinished" |> Expect.equal False
            , test "does not report a whole run for a Learn run" <|
                \_ -> effectNamesAfterLearning (after [ MeasureTapped 2 Nothing ] (loaded Piece.initGenerated)) |> List.member "WholeRunFinished" |> Expect.equal False
            ]
        , describe "for a library piece"
            (List.map
                (\( name, effectsOf ) ->
                    test ("asks for " ++ name) <|
                        \_ -> effectsOf (loaded Piece.init) |> List.map effectName |> List.member name |> Expect.equal True
                )
                storingCases
            )
        ]
