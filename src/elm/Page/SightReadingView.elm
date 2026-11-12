module Page.SightReadingView exposing (view)

{-| The view of the sight-reading home.
-}

import Calendar
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.ScalesPanel
import Page.SelectionContext exposing (selectionContext)
import Page.SightReading exposing (Model, Msg(..))
import Page.SightReadingSummary as Summary
import Progress.PracticeDays as PracticeDays
import Session exposing (Session)
import SightReading exposing (SightReading, Sources(..), TempoPreference(..))
import SightReading.ExerciseAttempt as ExerciseAttempt exposing (ExerciseAttempt)
import SightReading.Level as Level
import SightReading.Pattern as Pattern exposing (Kind(..), Pattern)
import SightReading.Request exposing (Request(..))
import SightReading.Select as Select
import SightReading.Standing as Standing exposing (Standing(..))
import Time
import Ui.Aria as Aria
import Ui.Format as Format
import Ui.InstrumentBadge as InstrumentBadge


recentOutcomeCount : Int
recentOutcomeCount =
    5


view : Session -> InstrumentBadge.State -> Model -> Html Msg
view session badge model =
    Html.main_ [ Attr.class "page page-sight-reading" ]
        (Html.header [ Attr.class "page-header" ]
            [ Html.a [ Attr.class "button button-quiet", Attr.href "/" ] [ Html.text "← Home" ]
            , Html.h1 [] [ Html.text "Sight-reading" ]
            , Html.div [ Attr.class "header-actions" ] [ InstrumentBadge.view BadgeMsg session.midi badge ]
            ]
            :: (case session.data.sightReading of
                    Nothing ->
                        [ firstVisit, Page.ScalesPanel.view session ]

                    Just sightReading ->
                        let
                            inReach =
                                Select.patternsInReach (selectionContext session)
                        in
                        [ today session sightReading
                        , Page.ScalesPanel.view session
                        , level session model inReach sightReading
                        , levelCheck session inReach
                        , history session sightReading
                        , options model sightReading
                        ]
               )
        )


firstVisit : Html Msg
firstVisit =
    Html.section [ Attr.class "settings-group" ]
        [ Html.h2 [] [ Html.text "Sight-reading training" ]
        , Html.p [] [ Html.text "Sight-reading is playing music you have never seen before, at a steady pace, without stopping. Each day you read a few short excerpts from real pieces once through, and the app keeps track of which patterns of notation you read well." ]
        , Html.p [] [ Html.text "Choose a level to start at. You can change it at any time." ]
        , Html.ol [ Attr.class "level-list" ] (List.map levelChoice Level.all)
        , placementOffer
        ]


placementOffer : Html Msg
placementOffer =
    Html.div [ Attr.class "placement-offer" ]
        [ Html.p [] [ Html.text "Not sure? Read one exercise per level, starting at the Initial level, until one goes poorly. You start at the last level that went well." ]
        , beginButton "button" Placement "Take the placement"
        ]


levelChoice : Int -> Html Msg
levelChoice n =
    Html.li []
        [ Html.button [ Attr.class "button level-choice", Events.onClick (LevelChosen n) ]
            [ Html.strong [] [ Html.text (Level.name n) ]
            , Html.span [] [ Html.text (Level.description n) ]
            ]
        ]



-- TODAY


today : Session -> SightReading -> Html Msg
today session sightReading =
    let
        done =
            Standing.doneToday session.zone session.now session.data.exerciseAttempts

        doneCount =
            List.length done
    in
    Html.section [ Attr.class "settings-group" ]
        (Html.h2 [] [ Html.text "Today" ]
            :: (if doneCount >= sightReading.dailyGoal then
                    [ Html.p [] [ Html.text "Done for today." ]
                    , Summary.meanScores done |> Maybe.map scoresText |> Maybe.withDefault "" |> Html.text |> List.singleton |> Html.p []
                    , beginButton "button" ExtraExercise "Extra exercise"
                    ]

                else
                    [ Html.p [ Attr.class "today-count" ] [ Html.text (String.fromInt doneCount ++ " of " ++ String.fromInt sightReading.dailyGoal ++ " today") ]
                    , beginButton "button button-primary" DailySet (startLabel doneCount)
                    ]
               )
            ++ [ preparingNote session
               , Html.p [] [ Html.text ("Streak: " ++ days (PracticeDays.streak (Calendar.dayKey session.zone session.now) (Session.practiceDays session)).current) ]
               ]
        )


preparingNote : Session -> Html Msg
preparingNote session =
    case Session.piecesWaitingForAnalysis session of
        0 ->
            if Session.isPreparingExercises session then
                Html.p [ Attr.class "preparing-note", Attr.attribute "role" "status" ] [ Html.text "Preparing exercises…" ]

            else
                Html.text ""

        waiting ->
            Html.p [ Attr.class "preparing-note", Attr.attribute "role" "status" ] [ Html.text (Summary.preparingSentence waiting ++ " More exercises will become available as this finishes.") ]


startLabel : Int -> String
startLabel doneCount =
    if doneCount == 0 then
        "Start"

    else
        "Continue"


days : Int -> String
days count =
    if count == 1 then
        "1 day"

    else
        String.fromInt count ++ " days"


scoresText : { a | notes : Float, timing : Maybe Float, flow : Float } -> String
scoresText scores =
    "Notes " ++ Format.percent scores.notes ++ " · Timing " ++ Format.percentOrDash scores.timing ++ " · Flow " ++ Format.percent scores.flow


beginButton : String -> Request -> String -> Html Msg
beginButton classes request label =
    Html.button [ Attr.class classes, Events.onClick (BeginPressed request) ] [ Html.text label ]



-- LEVEL


level : Session -> Model -> List String -> SightReading -> Html Msg
level session model inReach sightReading =
    let
        patterns =
            Pattern.practicedAt sightReading.level

        chips =
            chipsOf session inReach patterns
    in
    Html.section [ Attr.class "settings-group" ]
        (Html.h2 [] [ Html.text (levelHeading sightReading.level) ]
            :: Html.p [] [ Html.text (Level.description sightReading.level) ]
            :: List.concatMap (patternGroup session model chips) [ Keys, TimeAndRhythm, Hands, Chords, Range ]
            ++ omissions sightReading.level
        )


{-| "Initial level" for the first level, and "Level n of 8" for the others.
-}
levelHeading : Int -> String
levelHeading atLevel =
    if atLevel == Level.first then
        "Initial level"

    else
        Level.name atLevel ++ " of " ++ String.fromInt Level.last


{-| The name of the ABRSM grade that a level follows.
-}
gradeName : Int -> String
gradeName atLevel =
    if atLevel == Level.first then
        "Initial Grade"

    else
        "Grade " ++ String.fromInt atLevel


{-| Pairs each pattern with what its chip shows.
While exercises are still being prepared, no pattern is shown as not available yet, because the excerpts that contain it may not be known.
-}
chipsOf : Session -> List String -> List Pattern -> List ( Pattern, Summary.Chip )
chipsOf session inReach patterns =
    let
        isPreparing =
            Session.isPreparingExercises session || Session.piecesWaitingForAnalysis session > 0

        chipOf pattern =
            Summary.chipOf (isPreparing || List.member pattern.id inReach) (Standing.standing pattern.id session.data.exercises session.data.exerciseAttempts)
    in
    List.map (\pattern -> ( pattern, chipOf pattern )) patterns


{-| The level's patterns that ABRSM's parameters include but exercises leave out, with the reason for each.
-}
omissions : Int -> List (Html msg)
omissions atLevel =
    case Pattern.omittedAt atLevel of
        [] ->
            []

        omitted ->
            [ Html.h3 [] [ Html.text "Not practiced" ]
            , Html.p [] [ Html.text ("These are part of ABRSM's " ++ gradeName atLevel ++ " sight-reading, but exercises here leave them out.") ]
            , Html.ul [] (List.map (\( pattern, reason ) -> Html.li [] [ Html.text (pattern.name ++ ": " ++ reason ++ ".") ]) omitted)
            ]


patternGroup : Session -> Model -> List ( Pattern, Summary.Chip ) -> Pattern.Kind -> List (Html Msg)
patternGroup session model chips kind =
    case List.filter (\( pattern, _ ) -> pattern.kind == kind) chips of
        [] ->
            []

        ofKind ->
            [ Html.h3 [] [ Html.text (kindLabel kind) ]
            , Html.div [ Attr.class "pattern-grid" ] (List.map (patternChip model) ofKind)
            , ofKind
                |> List.filter (\( pattern, _ ) -> model.openPatternId == Just pattern.id)
                |> List.head
                |> Maybe.map (patternCard session)
                |> Maybe.withDefault (Html.text "")
            ]


patternChip : Model -> ( Pattern, Summary.Chip ) -> Html Msg
patternChip model ( pattern, chip ) =
    Html.button
        [ Attr.class ("pattern-chip " ++ chipClass chip)
        , Aria.expanded (model.openPatternId == Just pattern.id)
        , Events.onClick (PatternToggled pattern.id)
        ]
        [ Html.span [ Attr.class "pattern-chip-name" ] [ Html.text pattern.name ]
        , Html.span [ Attr.class "pattern-chip-standing" ]
            [ Html.span [ Attr.attribute "aria-hidden" "true" ] [ Html.text (chipIcon chip ++ " ") ]
            , Html.text (chipLabel chip)
            ]
        ]


patternCard : Session -> ( Pattern, Summary.Chip ) -> Html Msg
patternCard session ( pattern, chip ) =
    let
        outcomes =
            Standing.recentOutcomes pattern.id recentOutcomeCount session.data.exercises session.data.exerciseAttempts
    in
    Html.div [ Attr.class "pattern-card" ]
        [ Html.h4 [] [ Html.text pattern.name ]
        , Html.p [] [ Html.text pattern.explanation ]
        , if chip == Summary.NotAvailableYet then
            Html.p [] [ Html.text "Too few excerpts of the pieces available for sight-reading contain this pattern for it to be introduced yet." ]

          else
            Html.text ""
        , Html.div [ Attr.class "outcome-dots", Attr.attribute "role" "group", Attr.attribute "aria-label" "Recent exercises, most recent first" ]
            (List.map (outcomeDot session.zone) outcomes)
        , Html.p [] [ Html.text (Summary.outcomesSentence (List.map .share outcomes)) ]
        , beginButton "button button-primary" (PatternPractice pattern.id) "Practice this pattern"
        ]


outcomeDot : Time.Zone -> { attempt : ExerciseAttempt, share : Float } -> Html Msg
outcomeDot zone { attempt, share } =
    Html.button
        [ Attr.class ("outcome-dot " ++ shareClass share)
        , Attr.attribute "aria-label" ("Exercise on " ++ Format.date zone attempt.startedAt ++ ": " ++ Format.percent share ++ " of the pattern's notes right")
        , Events.onClick (BeginPressed (ViewAttempt attempt.id))
        ]
        [ Html.text (Format.percent share) ]


shareClass : Float -> String
shareClass share =
    if share >= 0.9 then
        "share-good"

    else if share >= 0.7 then
        "share-fair"

    else
        "share-poor"


kindLabel : Pattern.Kind -> String
kindLabel kind =
    case kind of
        Keys ->
            "Keys"

        TimeAndRhythm ->
            "Time and rhythm"

        Hands ->
            "Hands"

        Chords ->
            "Chords"

        Range ->
            "Range"


chipClass : Summary.Chip -> String
chipClass chip =
    case chip of
        Summary.ShowsStanding ComingUp ->
            "standing-coming-up"

        Summary.ShowsStanding BeingWorkedOn ->
            "standing-worked-on"

        Summary.ShowsStanding ReadWell ->
            "standing-read-well"

        Summary.NotAvailableYet ->
            "standing-not-available"


chipIcon : Summary.Chip -> String
chipIcon chip =
    case chip of
        Summary.ShowsStanding ComingUp ->
            "○"

        Summary.ShowsStanding BeingWorkedOn ->
            "◐"

        Summary.ShowsStanding ReadWell ->
            "●"

        Summary.NotAvailableYet ->
            "–"


chipLabel : Summary.Chip -> String
chipLabel chip =
    case chip of
        Summary.ShowsStanding ComingUp ->
            "coming up"

        Summary.ShowsStanding BeingWorkedOn ->
            "working on"

        Summary.ShowsStanding ReadWell ->
            "read well"

        Summary.NotAvailableYet ->
            "not available yet"



-- LEVEL CHECK


levelCheck : Session -> List String -> Html Msg
levelCheck session inReach =
    if Standing.isLevelCheckUnlocked inReach session.data.exercises session.data.exerciseAttempts then
        Html.section [ Attr.class "settings-group" ]
            [ Html.h2 [] [ Html.text "Level check" ]
            , Html.p [] [ Html.text "You read three new exercises at the full length and difficulty of your level, one after another; with 85% of the notes right and 85% in time on average, you move up a level." ]
            , beginButton "button button-primary" LevelCheck "Take the level check"
            ]

    else
        Html.text ""



-- HISTORY


history : Session -> SightReading -> Html Msg
history session sightReading =
    Html.section [ Attr.class "settings-group" ]
        [ Html.h2 [] [ Html.text "History" ]
        , Html.ol [ Attr.class "streak-calendar", Attr.attribute "aria-label" "The last four weeks" ]
            (List.map (calendarDay session.zone) (Summary.calendar session.zone session.now sightReading.dailyGoal session.data.exerciseAttempts))
        , case Summary.recentEntries session.data.exercises session.data.exerciseAttempts of
            [] ->
                Html.p [ Attr.class "history-empty" ] [ Html.text "No exercises yet." ]

            entries ->
                Html.ul [ Attr.class "exercise-history" ] (List.map (historyEntry session) entries)
        ]


calendarDay : Time.Zone -> Summary.Day -> Html Msg
calendarDay zone { day, isComplete } =
    Html.li
        [ Attr.classList [ ( "calendar-day", True ), ( "calendar-day-complete", isComplete ) ]
        , Attr.attribute "aria-label"
            (Format.date zone day
                ++ (if isComplete then
                        ": set completed"

                    else
                        ""
                   )
            )
        ]
        [ Html.text
            (if isComplete then
                "✓"

             else
                String.fromInt (Time.toDay zone day)
            )
        ]


historyEntry : Session -> Summary.Entry -> Html Msg
historyEntry session { exercise, attempt } =
    Html.li []
        [ Html.button [ Attr.class "exercise-entry", Events.onClick (BeginPressed (ViewAttempt attempt.id)) ]
            [ Html.span [ Attr.class "piece-title" ] [ Html.text (Summary.sourceText (Session.pieces session) exercise) ]
            , Html.span [ Attr.class "piece-composer" ]
                [ Html.text (String.join " · " (Format.date session.zone attempt.startedAt :: kindNote attempt.kind ++ [ scoresText attempt ])) ]
            , if List.isEmpty exercise.adaptations then
                Html.text ""

              else
                Html.span [ Attr.class "piece-category" ] [ Html.text (String.join ", " (List.map (Summary.adaptationText exercise.patternIds) exercise.adaptations)) ]
            ]
        ]


kindNote : ExerciseAttempt.Kind -> List String
kindNote kind =
    case kind of
        ExerciseAttempt.Repeat ->
            [ "repeat" ]

        ExerciseAttempt.Stretch ->
            [ "stretch" ]

        ExerciseAttempt.LevelCheck ->
            [ "level check" ]

        ExerciseAttempt.Placement ->
            [ "placement" ]

        _ ->
            []



-- OPTIONS


options : Model -> SightReading -> Html Msg
options model sightReading =
    Html.section [ Attr.class "sight-reading-options" ]
        [ Html.button [ Attr.class "button", Aria.expanded model.optionsOpen, Events.onClick OptionsToggled ] [ Html.text "Options" ]
        , if model.optionsOpen then
            Html.div [ Attr.class "settings-group" ]
                [ segmented "Daily set size" (List.map (\n -> ( String.fromInt n, { sightReading | dailyGoal = n } )) [ 3, 5, 8 ]) sightReading
                , segmented "Tempo" [ ( "Relaxed", { sightReading | tempoPreference = Relaxed } ), ( "As written", { sightReading | tempoPreference = AsWritten } ) ] sightReading
                , segmented "Sources" [ ( "Own pieces only", { sightReading | sources = OwnPieces } ), ( "Own and built-in pieces", { sightReading | sources = OwnAndBuiltIn } ) ] sightReading
                , levelSelect sightReading.level
                , placementOffer
                ]

          else
            Html.text ""
        ]


{-| A row of buttons, each giving the options a different value; the button whose options match the current ones is shown as chosen.
-}
segmented : String -> List ( String, SightReading ) -> SightReading -> Html Msg
segmented label choices current =
    Html.div [ Attr.class "option-row" ]
        [ Html.span [] [ Html.text label ]
        , Html.div [ Attr.class "segmented", Attr.attribute "role" "group", Attr.attribute "aria-label" label ]
            (List.map
                (\( choiceLabel, choice ) ->
                    Html.button
                        [ Attr.classList [ ( "button", True ), ( "button-selected", choice == current ) ]
                        , Aria.pressed (choice == current)
                        , Events.onClick (OptionsChanged choice)
                        ]
                        [ Html.text choiceLabel ]
                )
                choices
            )
        ]


levelSelect : Int -> Html Msg
levelSelect current =
    Html.label []
        [ Html.text "Level"
        , Html.select [ Events.onInput (String.toInt >> Maybe.withDefault current >> LevelChosen) ]
            (List.map
                (\n -> Html.option [ Attr.value (String.fromInt n), Attr.selected (n == current) ] [ Html.text (Level.name n) ])
                Level.all
            )
        ]
