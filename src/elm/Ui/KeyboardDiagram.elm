module Ui.KeyboardDiagram exposing (Diagram, growthLeft, isHeldAbove, view, width)

{-| A small picture of the piano keys around the notes to play, used for practice hints.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Ui.Note as Note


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
view : Diagram -> Html msg
view config =
    Html.div
        [ Attr.classList [ ( "keyboard-diagram", True ), ( "diagram-held-above", isHeldAbove config ) ]
        , Attr.attribute "aria-hidden" "true"
        ]
        (keysShown config |> List.map (keyView config))


{-| Whether a key is held above the keys a diagram shows, within an octave of its targets.
-}
isHeldAbove : Diagram -> Bool
isHeldAbove config =
    let
        highestShown =
            keysShown config |> List.maximum |> Maybe.withDefault 0
    in
    List.any (\midi -> midi > highestShown) (nearbyHeld config)


keyView : Diagram -> Int -> Html msg
keyView config midi =
    let
        isTarget =
            List.member midi config.targets

        isHeld =
            List.member midi config.held
    in
    Html.span
        [ Attr.classList
            [ ( "diagram-key", True )
            , ( "key-black", Note.isBlack midi )
            , ( "key-target", isTarget && not isHeld )
            , ( "key-correct", isTarget && isHeld )
            , ( "key-wrong", isHeld && not isTarget )
            ]
        ]
        []


{-| The width of a diagram in pixels, including its border.
-}
width : Diagram -> Float
width config =
    toFloat (List.length (List.filter (not << Note.isBlack) (keysShown config))) * keyWidth + 2


{-| How far, in pixels, a diagram reaches to the left of where it would start without any held keys.
Placing a diagram this much further left keeps its target keys in the same place as held keys come and go.
-}
growthLeft : Diagram -> Float
growthLeft config =
    let
        baseStart =
            keysShown { config | held = [] } |> List.head |> Maybe.withDefault 0
    in
    keysShown config
        |> List.filter (\midi -> midi < baseStart && not (Note.isBlack midi))
        |> List.length
        |> toFloat
        |> (*) keyWidth


keyWidth : Float
keyWidth =
    12


{-| The keys a diagram spans: the targets and any held key within an octave of them, widened to whole
groups of black keys (C to E, F to B), since the groups are what tells one key from another.
-}
keysShown : Diagram -> List Int
keysShown config =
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
