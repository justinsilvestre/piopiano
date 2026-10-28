module Ui.Keyboard exposing (Config, Diagram, diagram, diagramGrowthLeft, diagramWidth, isHeldAbove, view)

{-| An on-screen piano keyboard, for playing without a MIDI instrument.
Keys report note-on when pressed and note-off when released.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Json.Decode as Decode


type alias Config msg =
    { onNoteOn : Int -> msg
    , onNoteOff : Int -> msg
    , lowest : Int
    , highest : Int
    , highlighted : List Int
    }


view : Config msg -> Html msg
view config =
    Html.div [ Attr.class "keyboard", Attr.attribute "data-sticky-footer" "", Attr.attribute "role" "group", Attr.attribute "aria-label" "On-screen piano keyboard" ]
        (List.range config.lowest config.highest |> List.map (key config))


key : Config msg -> Int -> Html msg
key config midi =
    Html.button
        [ Attr.classList [ ( "key", True ), ( "key-black", isBlack midi ), ( "key-lit", List.member midi config.highlighted ) ]
        , Attr.attribute "aria-label" (noteName midi)
        , Attr.attribute "data-midi" (String.fromInt midi)
        , Events.on "pointerdown" (Decode.succeed (config.onNoteOn midi))
        , Events.on "pointerup" (Decode.succeed (config.onNoteOff midi))
        , Events.on "pointerleave" (Decode.succeed (config.onNoteOff midi))
        ]
        [ Html.span [ Attr.class "key-label" ] [ Html.text (keyLabel midi) ] ]


{-| What a keyboard diagram shows: the keys to press, and the keys being held down right now.
A diagram that may not grow upward, for example because the music to its right must stay visible,
does not add keys above its range for held keys; it marks its upper edge instead.
-}
type alias Diagram =
    { targets : List Int
    , held : List Int
    , growsUpward : Bool
    }


{-| A small picture of the keys around the target keys. Targets are marked; held keys are marked as
correct when they are targets and as wrong otherwise, so the user can compare what they play with
what they should play. It cannot be played.
-}
diagram : Diagram -> Html msg
diagram config =
    Html.div
        [ Attr.classList [ ( "keyboard-diagram", True ), ( "diagram-held-above", isHeldAbove config ) ]
        , Attr.attribute "aria-hidden" "true"
        ]
        (diagramKeys config |> List.map (diagramKey config))


{-| Whether a key is held above the keys a diagram shows, within an octave of its targets.
-}
isHeldAbove : Diagram -> Bool
isHeldAbove config =
    let
        highestShown =
            diagramKeys config |> List.maximum |> Maybe.withDefault 0
    in
    List.any (\midi -> midi > highestShown) (nearbyHeld config)


diagramKey : Diagram -> Int -> Html msg
diagramKey config midi =
    let
        isTarget =
            List.member midi config.targets

        isHeld =
            List.member midi config.held
    in
    Html.span
        [ Attr.classList
            [ ( "diagram-key", True )
            , ( "key-black", isBlack midi )
            , ( "key-target", isTarget && not isHeld )
            , ( "key-correct", isTarget && isHeld )
            , ( "key-wrong", isHeld && not isTarget )
            ]
        ]
        []


{-| The width of a diagram in pixels, including its border.
-}
diagramWidth : Diagram -> Float
diagramWidth config =
    toFloat (List.length (List.filter (not << isBlack) (diagramKeys config))) * diagramKeyWidth + 2


{-| How far, in pixels, a diagram reaches to the left of where it would start without any held keys.
Placing a diagram this much further left keeps its target keys in the same place as held keys come and go.
-}
diagramGrowthLeft : Diagram -> Float
diagramGrowthLeft config =
    let
        baseStart =
            diagramKeys { config | held = [] } |> List.head |> Maybe.withDefault 0
    in
    diagramKeys config
        |> List.filter (\midi -> midi < baseStart && not (isBlack midi))
        |> List.length
        |> toFloat
        |> (*) diagramKeyWidth


diagramKeyWidth : Float
diagramKeyWidth =
    12


{-| The keys a diagram spans: the targets and any held key within an octave of them, widened to whole
groups of black keys (C to E, F to B), since the groups are what tells one key from another.
-}
diagramKeys : Diagram -> List Int
diagramKeys config =
    let
        lowestTarget =
            List.minimum config.targets |> Maybe.withDefault 60

        highestTarget =
            List.maximum config.targets |> Maybe.withDefault 60

        lowest =
            List.minimum (lowestTarget :: nearbyHeld config) |> Maybe.withDefault lowestTarget

        highest =
            if config.growsUpward then
                List.maximum (highestTarget :: nearbyHeld config) |> Maybe.withDefault highestTarget

            else
                highestTarget
    in
    List.range (groupStartAtOrBelow lowest) (groupEndAtOrAbove highest)


{-| The held keys within an octave of a diagram's targets, which the diagram takes into account.
-}
nearbyHeld : Diagram -> List Int
nearbyHeld config =
    let
        lowestTarget =
            List.minimum config.targets |> Maybe.withDefault 60

        highestTarget =
            List.maximum config.targets |> Maybe.withDefault 60
    in
    List.filter (\midi -> midi >= lowestTarget - 12 && midi <= highestTarget + 12) config.held


{-| The nearest C or F at or below a key.
-}
groupStartAtOrBelow : Int -> Int
groupStartAtOrBelow midi =
    if List.member (modBy 12 midi) [ 0, 5 ] then
        midi

    else
        groupStartAtOrBelow (midi - 1)


{-| The nearest E or B at or above a key.
-}
groupEndAtOrAbove : Int -> Int
groupEndAtOrAbove midi =
    if List.member (modBy 12 midi) [ 4, 11 ] then
        midi

    else
        groupEndAtOrAbove (midi + 1)


keyLabel : Int -> String
keyLabel midi =
    if modBy 12 midi == 0 then
        noteName midi

    else
        ""


isBlack : Int -> Bool
isBlack midi =
    List.member (modBy 12 midi) [ 1, 3, 6, 8, 10 ]


noteName : Int -> String
noteName midi =
    let
        names =
            [ "C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B" ]
    in
    (List.drop (modBy 12 midi) names |> List.head |> Maybe.withDefault "?")
        ++ String.fromInt (midi // 12 - 1)
