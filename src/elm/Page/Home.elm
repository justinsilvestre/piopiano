module Page.Home exposing (Effect(..), Model, Msg, init, subscriptions, update, view)

{-| The first screen: the user's pieces, today's training, the practice calendar, and pieces suggested at the user's grade.
On a first visit, with nothing added, opened, or practiced, a welcome takes the place of the list and the suggestions.
-}

import Bridge.Outgoing as Outgoing
import Calendar
import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Library.HomeList as HomeList
import Library.Piece exposing (Piece)
import Library.Suggestions as Suggestions
import Page.HomeCalendar as HomeCalendar
import Page.HomeMenu as HomeMenu
import Page.HomeModel as HomeModel exposing (Menu(..), Msg(..))
import Page.HomePieces as HomePieces
import Page.HomeSuggestions as HomeSuggestions
import Page.HomeTraining as HomeTraining
import Page.HomeWelcome as HomeWelcome
import Page.LibraryPieceRow as PieceRow
import Page.OwnPieceRow exposing (Rows)
import Page.OwnPieces as OwnPieces
import Progress.GradeEstimate as GradeEstimate
import Progress.PieceProgress as PieceProgress
import Session exposing (Session)
import Settings exposing (Settings)


type alias Model =
    HomeModel.Model


type alias Msg =
    HomeModel.Msg


{-| `SaveSettings` keeps the settings with the list or the suggestion grade the user chose.
-}
type Effect
    = SaveSettings Settings
    | OwnPieceEffect OwnPieces.Effect


init : Model
init =
    HomeModel.init


{-| Updates Home, given the current settings.
-}
update : Settings -> Msg -> Model -> ( Model, Cmd Msg, List Effect )
update settings msg model =
    case msg of
        OwnMsg ownMsg ->
            let
                ( own, cmd, effects ) =
                    OwnPieces.update ownMsg model.own
            in
            ( { model | own = own }, Cmd.map OwnMsg cmd, List.map OwnPieceEffect effects )

        MenuToggled menu ->
            ( { model
                | openMenu =
                    if model.openMenu == Just menu then
                        Nothing

                    else
                        Just menu
              }
            , Cmd.none
            , []
            )

        MenuClosed ->
            ( { model | openMenu = Nothing }, Cmd.none, [] )

        ListChosen list ->
            ( { model | openMenu = Nothing, pages = 1 }, Cmd.none, [ SaveSettings { settings | homeList = list } ] )

        GradeChosen grade ->
            ( { model | openMenu = Nothing }, Cmd.none, [ SaveSettings { settings | suggestionGrade = grade } ] )

        MorePressed ->
            ( { model | pages = model.pages + 1 }, Cmd.none, [] )

        ImportPressed ->
            ( model, Outgoing.pickScores, [] )


subscriptions : Model -> Sub Msg
subscriptions model =
    Sub.batch
        [ OwnPieces.subscriptions model.own |> Sub.map OwnMsg
        , case model.openMenu of
            Just ListMenu ->
                HomeMenu.subscriptions HomePieces.listMenuId MenuClosed

            Just GradeMenu ->
                HomeMenu.subscriptions HomeSuggestions.gradeMenuId MenuClosed

            Nothing ->
                Sub.none
        ]


view : Session -> Model -> Html Msg
view session model =
    let
        grades =
            Session.pieceGrades session

        progress =
            PieceProgress.byPiece session.data.attempts

        pieces =
            Session.pieces session

        arranged =
            HomeList.arrange progress session.data.settings.homeList pieces

        isFirstVisit =
            List.isEmpty arranged.pieces && List.isEmpty session.data.pieces && Dict.isEmpty progress
    in
    Html.main_ [ Attr.class "page page-home" ]
        [ Html.h1 [ Attr.class "visually-hidden" ] [ Html.text "Home" ]
        , if isFirstVisit then
            Html.div [ Attr.class "home-first-visit" ]
                [ HomeWelcome.view session grades
                , HomeTraining.view session
                ]

          else
            let
                rows =
                    { session = session, found = PieceRow.context session grades progress, own = model.own }
            in
            Html.div [ Attr.class "home-layout" ]
                [ HomePieces.view rows model arranged
                , Html.div [ Attr.class "home-side" ]
                    [ HomeTraining.view session
                    , HomeCalendar.view session
                    ]
                , HomeSuggestions.view rows model (suggested rows pieces)
                ]
        , OwnPieces.dialog session model.own |> Html.map OwnMsg
        ]


suggested : Rows -> List Piece -> HomeSuggestions.Suggested
suggested rows pieces =
    let
        session =
            rows.session

        estimate =
            GradeEstimate.estimate session.now rows.found.grades (Maybe.map .level session.data.scales) session.data.attempts

        setting =
            session.data.settings.suggestionGrade

        lookups =
            { grades = rows.found.grades, progress = rows.found.progress, day = Calendar.dayNumber (Calendar.dayKey session.zone session.now) }
    in
    { setting = setting, estimate = estimate, pieces = Suggestions.suggest lookups (HomeSuggestions.gradeInUse setting estimate) pieces }
