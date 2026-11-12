module Page.PieceDock exposing (view)

{-| The controls docked at the bottom of the score view: the transport joined with the current mode, the hands, the tempo with the metronome, and a menu of less-used settings.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Page.Piece as Piece exposing (Activity(..), Menu(..), Mode(..), Model, Msg(..), ScoreState(..))
import Score.Hand exposing (Hands(..))
import Ui.Aria as Aria


view : Model -> Html Msg
view model =
    Html.div [ Attr.class "piece-dock", Attr.attribute "role" "toolbar", Attr.attribute "aria-label" "Playback" ]
        [ Html.div [ Attr.class "dock-transport" ] (transportButtons model ++ [ modeControl model ])
        , if isOneHanded model.score then
            Html.text ""

          else
            handsControl model
        , tempoControl model
        , moreMenu model
        ]


transportButtons : Model -> List (Html Msg)
transportButtons model =
    case model.activity of
        Listening ->
            [ iconButton "Pause" "icon-pause" PausePressed, iconButton "Stop" "icon-stop" StopPressed ]

        ListenPaused ->
            [ iconButton "Resume" "icon-play" StartPressed, iconButton "Stop" "icon-stop" StopPressed ]

        Learning _ ->
            [ iconButton "Stop" "icon-stop" StopPressed ]

        Performing _ ->
            [ iconButton "Stop" "icon-stop" StopPressed ]

        _ ->
            [ Html.button
                [ Attr.class "dock-button dock-start"
                , Attr.attribute "aria-label" "Start"
                , Attr.title ("Start " ++ Piece.modeLabel model.mode ++ " from the cursor (Space)")
                , Attr.disabled (not (isLoaded model.score))
                , Events.onClick StartPressed
                ]
                [ icon "icon-play" ]
            ]


iconButton : String -> String -> Msg -> Html Msg
iconButton label iconClass msg =
    Html.button [ Attr.class "dock-button", Attr.attribute "aria-label" label, Attr.title label, Events.onClick msg ] [ icon iconClass ]


icon : String -> Html msg
icon iconClass =
    Html.span [ Attr.class ("icon " ++ iconClass), Attr.attribute "aria-hidden" "true" ] []


{-| The button naming the current mode, which opens the menu of modes.
-}
modeControl : Model -> Html Msg
modeControl model =
    Html.div [ Attr.class "menu-anchor", Attr.id (Piece.menuElementId ModeMenu) ]
        [ Html.button
            [ Attr.class "dock-button dock-mode"
            , Aria.expanded (model.openMenu == ModeMenu)
            , Attr.attribute "aria-haspopup" "menu"
            , Attr.attribute "aria-label" ("Mode: " ++ Piece.modeLabel model.mode)
            , Events.onClick (MenuToggled ModeMenu)
            ]
            [ Html.text (Piece.modeLabel model.mode), Html.span [ Attr.class "icon icon-chevron", Attr.attribute "aria-hidden" "true" ] [] ]
        , if model.openMenu == ModeMenu then
            Html.div [ Attr.class "popover popover-up mode-menu", Attr.attribute "role" "menu" ]
                (List.map (modeOption model.mode) [ ( Listen, "the app plays the section" ), ( Learn, "waits for the right notes" ), ( Perform, "steady tempo, scored" ) ])

          else
            Html.text ""
        ]


modeOption : Mode -> ( Mode, String ) -> Html Msg
modeOption current ( mode, description ) =
    Html.button
        [ Attr.classList [ ( "menu-item", True ), ( "menu-item-current", mode == current ) ]
        , Attr.attribute "role" "menuitemradio"
        , Attr.attribute "aria-checked" (boolString (mode == current))
        , Events.onClick (ModeChosen mode)
        ]
        [ Html.span [ Attr.class "menu-item-name" ] [ Html.text (Piece.modeLabel mode) ]
        , Html.span [ Attr.class "menu-item-note" ] [ Html.text description ]
        ]


handsControl : Model -> Html Msg
handsControl model =
    Html.div [ Attr.class "segmented", Attr.attribute "role" "group", Attr.attribute "aria-label" "Hands" ]
        (List.map (handsButton model.hands) [ ( LeftOnly, "Left" ), ( Both, "Both" ), ( RightOnly, "Right" ) ])


handsButton : Hands -> ( Hands, String ) -> Html Msg
handsButton current ( hands, label ) =
    Html.button
        [ Attr.classList [ ( "button", True ), ( "button-selected", current == hands ) ]
        , Aria.pressed (current == hands)
        , Events.onClick (HandsChosen hands)
        ]
        [ Html.text label ]


{-| The tempo as a percentage of the written tempo, with the metronome joined to it, since it clicks at that tempo.
-}
tempoControl : Model -> Html Msg
tempoControl model =
    Html.div [ Attr.class "segmented stepper", Attr.attribute "role" "group", Attr.attribute "aria-label" "Tempo" ]
        [ Html.button [ Attr.class "button", Attr.attribute "aria-label" "Slower", Attr.disabled (model.tempoPercent <= 20), Events.onClick (TempoChanged (model.tempoPercent - 5)) ] [ Html.text "−" ]
        , Html.span [ Attr.class "stepper-value", Attr.attribute "aria-live" "polite" ] [ Html.text (String.fromInt model.tempoPercent ++ "%") ]
        , Html.button [ Attr.class "button", Attr.attribute "aria-label" "Faster", Attr.disabled (model.tempoPercent >= 150), Events.onClick (TempoChanged (model.tempoPercent + 5)) ] [ Html.text "+" ]
        , Html.button
            [ Attr.classList [ ( "button", True ), ( "button-icon", True ), ( "button-selected", model.metronome ) ]
            , Aria.pressed model.metronome
            , Attr.attribute "aria-label" "Metronome"
            , Attr.title "Metronome"
            , Events.onClick MetronomeToggled
            ]
            [ icon "icon-metronome" ]
        ]


{-| Settings changed now and then: the on-screen keyboard and the zoom, with a way to the sound settings.
-}
moreMenu : Model -> Html Msg
moreMenu model =
    Html.div [ Attr.class "menu-anchor dock-more", Attr.id (Piece.menuElementId MoreMenu) ]
        [ Html.button [ Attr.class "button", Aria.expanded (model.openMenu == MoreMenu), Events.onClick (MenuToggled MoreMenu) ] [ Html.text "More" ]
        , if model.openMenu == MoreMenu then
            Html.div [ Attr.class "popover popover-up popover-end more-menu" ]
                [ Html.button
                    [ Attr.class "menu-row"
                    , Attr.attribute "role" "switch"
                    , Attr.attribute "aria-checked" (boolString model.keyboardShown)
                    , Events.onClick KeyboardToggled
                    ]
                    [ Html.span [ Attr.class "menu-row-label" ] [ Html.text "On-screen keyboard" ]
                    , Html.span [ Attr.classList [ ( "switch", True ), ( "switch-on", model.keyboardShown ) ], Attr.attribute "aria-hidden" "true" ] []
                    ]
                , Html.div [ Attr.class "menu-row" ]
                    [ Html.span [ Attr.class "menu-row-label" ] [ Html.text "Zoom" ]
                    , Html.div [ Attr.class "segmented stepper", Attr.attribute "role" "group", Attr.attribute "aria-label" "Zoom" ]
                        [ Html.button [ Attr.class "button", Attr.attribute "aria-label" "Zoom out", Attr.disabled (model.zoomPercent <= 40), Events.onClick (ZoomChanged (model.zoomPercent - 10)) ] [ Html.text "−" ]
                        , Html.span [ Attr.class "stepper-value" ] [ Html.text (String.fromInt model.zoomPercent ++ "%") ]
                        , Html.button [ Attr.class "button", Attr.attribute "aria-label" "Zoom in", Attr.disabled (model.zoomPercent >= 200), Events.onClick (ZoomChanged (model.zoomPercent + 10)) ] [ Html.text "+" ]
                        ]
                    ]
                , Html.a [ Attr.class "menu-row", Attr.href "/settings" ]
                    [ Html.span [ Attr.class "menu-row-label" ] [ Html.text "Sound settings" ]
                    , Html.span [ Attr.class "menu-row-note" ] [ Html.text "›" ]
                    ]
                ]

          else
            Html.text ""
        ]


boolString : Bool -> String
boolString value =
    if value then
        "true"

    else
        "false"


isLoaded : ScoreState -> Bool
isLoaded score =
    case score of
        Loaded _ ->
            True

        _ ->
            False


{-| Whether every note of the loaded score belongs to the same hand.
-}
isOneHanded : ScoreState -> Bool
isOneHanded score =
    case score of
        Loaded info ->
            case List.concatMap .notes info.steps of
                first :: rest ->
                    List.all (\note -> note.hand == first.hand) rest

                [] ->
                    False

        _ ->
            False
