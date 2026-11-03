module Page.PieceHints exposing (view)

{-| The hints shown beside the cursor while practicing.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Page.Piece exposing (Activity(..), CursorBox, Model)
import Practice.Engine as Engine
import Score.Hand exposing (Hand(..))
import Session exposing (Session)
import Ui.KeyboardDiagram as KeyboardDiagram
import Ui.Note as Note


{-| A small piece of keyboard beside the cursor for each hand the user keeps missing, showing the
keys of the current step and the keys being held right now. It sits to the left of the cursor, over
music already played: the right hand's in the upper half of the line, the left hand's in the lower
half. At the start of a line, where there is no room, it sits above the music for the right hand and
below it for the left.
-}
view : Session -> Model -> Html msg
view session model =
    case ( model.activity, model.cursorBox ) of
        ( Practicing practice, Just box ) ->
            Html.div [] (List.map (hintKeyboard box) (Engine.hints session.heldKeys practice.engine))

        _ ->
            Html.text ""


hintKeyboard : CursorBox -> Engine.Hint -> Html msg
hintKeyboard box hint =
    let
        baseWidth =
            KeyboardDiagram.width { targets = hint.midis, held = [], growsUpward = False } + hintChrome

        fitsBeside =
            box.left - baseWidth - hintMargin >= 0

        content =
            { targets = hint.midis, held = hint.held, growsUpward = not fitsBeside }
    in
    Html.div
        (Attr.attribute "role" "note"
            :: Attr.attribute "aria-label" (handName hint.hand ++ " hand: " ++ String.join ", " (List.map Note.name hint.midis))
            :: Attr.style "left" (px (hintLeft box baseWidth - KeyboardDiagram.growthLeft content))
            :: hintPlacement fitsBeside hint.hand box
        )
        [ KeyboardDiagram.view content ]


{-| Where the left edge of a hint goes when no keys are held: ending just before the cursor when it fits
there, centred on the cursor otherwise. Held keys outside the hint's own range widen it outward from
this position, so its target keys never move. Beside the cursor it widens only to the left, away from
the music it would otherwise cover.
-}
hintLeft : CursorBox -> Float -> Float
hintLeft box baseWidth =
    if box.left - baseWidth - hintMargin >= 0 then
        box.left - hintMargin - baseWidth

    else
        box.left - baseWidth / 2


hintPlacement : Bool -> Hand -> CursorBox -> List (Html.Attribute msg)
hintPlacement fitsBeside hand box =
    let
        middle =
            (box.top + box.bottom) / 2
    in
    case ( fitsBeside, hand ) of
        ( True, RightHand ) ->
            [ Attr.class "hint hint-up", Attr.style "top" (px (middle - hintGap)) ]

        ( True, LeftHand ) ->
            [ Attr.class "hint", Attr.style "top" (px (middle + hintGap)) ]

        ( False, RightHand ) ->
            [ Attr.class "hint hint-up", Attr.style "top" (px (max 0 box.top)) ]

        ( False, LeftHand ) ->
            [ Attr.class "hint", Attr.style "top" (px box.bottom) ]


{-| Half the space between the right-hand and left-hand hints when both sit beside the cursor.
-}
hintGap : Float
hintGap =
    3


{-| The space between a hint and the cursor.
-}
hintMargin : Float
hintMargin =
    6


{-| The width a hint adds around its keyboard: padding and border on both sides.
-}
hintChrome : Float
hintChrome =
    10


handName : Hand -> String
handName hand =
    case hand of
        RightHand ->
            "Right"

        LeftHand ->
            "Left"


px : Float -> String
px value =
    String.fromFloat value ++ "px"
