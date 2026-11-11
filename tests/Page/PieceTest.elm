module Page.PieceTest exposing (suite)

import Dict
import Expect
import Fixtures exposing (note, step)
import Library.Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import Midi
import Page.Piece as Piece exposing (Effect(..), Model, Msg(..))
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
            Piece.update session PlayModePressed model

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
    , ( "CreateSections", effectsAfter [ DividePressed section, MeasureTapped 2, DivisionFinished ] )
    , ( "UpdateSection", effectsAfter [ SectionFormChanged (sectionForm (Just section)), SectionFormSubmitted ] )
    , ( "UpdatePiece", effectsAfter [ PieceKeyChosen Nothing ] )
    , ( "DeleteSection", effectsAfter [ DeleteSectionPressed "section" ] )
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


suite : Test
suite =
    describe "Page.Piece"
        [ describe "for a generated piece"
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
        , describe "for a library piece"
            (List.map
                (\( name, effectsOf ) ->
                    test ("asks for " ++ name) <|
                        \_ -> effectsOf (loaded Piece.init) |> List.map effectName |> List.member name |> Expect.equal True
                )
                storingCases
            )
        ]
