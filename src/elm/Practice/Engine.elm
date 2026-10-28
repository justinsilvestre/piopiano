module Practice.Engine exposing (Engine, Event(..), Summary, accuracy, currentStep, isFinished, jumpTo, noteOn, pendingMidis, playedMidis, start)

{-| The state machine behind Practice mode. It waits at a step until every required key of the
chosen hands has been pressed, then moves to the next step that requires a key.
It knows nothing about MIDI devices, sound, or the screen; it reports what happened as an `Event`.
-}

import Array exposing (Array)
import Score.Hand exposing (Hands)
import Score.Step as Step exposing (Step)
import Set exposing (Set)


type Engine
    = Engine State


type alias State =
    { steps : Array Step
    , hands : Hands
    , position : Int
    , pending : Set Int
    , played : Set Int
    , correctCount : Int
    , wrongCount : Int
    , completed : Int
    }


type Event
    = Advanced { from : Int, to : Int, passed : List Step }
    | ChordInProgress
    | WrongNote Int
    | Finished Summary
    | Ignored


type alias Summary =
    { accuracy : Float
    , wrongCount : Int
    , stepsCompleted : Int
    , hands : Hands
    }


start : Hands -> List Step -> Engine
start hands steps =
    let
        array =
            Array.fromList steps
    in
    Engine (at (firstRequiringFrom hands 0 array) { steps = array, hands = hands, position = 0, pending = Set.empty, played = Set.empty, correctCount = 0, wrongCount = 0, completed = 0 })


{-| Moves to the first step at or after the given position that requires a key.
Progress so far is kept.
-}
jumpTo : Int -> Engine -> Engine
jumpTo position (Engine state) =
    Engine (at (firstRequiringFrom state.hands position state.steps) state)


noteOn : Int -> Engine -> ( Engine, Event )
noteOn midi (Engine state) =
    if isFinished (Engine state) then
        ( Engine state, Ignored )

    else if Set.member midi state.pending then
        acceptNote midi state

    else if Set.member midi state.played then
        ( Engine state, ChordInProgress )

    else
        ( Engine { state | wrongCount = state.wrongCount + 1 }, WrongNote midi )


acceptNote : Int -> State -> ( Engine, Event )
acceptNote midi state =
    let
        accepted =
            { state | pending = Set.remove midi state.pending, played = Set.insert midi state.played, correctCount = state.correctCount + 1 }
    in
    if Set.isEmpty accepted.pending then
        advance accepted

    else
        ( Engine accepted, ChordInProgress )


advance : State -> ( Engine, Event )
advance state =
    let
        next =
            firstRequiringFrom state.hands (state.position + 1) state.steps

        advanced =
            at next { state | completed = state.completed + 1 }
    in
    if next >= Array.length state.steps then
        ( Engine advanced, Finished (summary advanced) )

    else
        ( Engine advanced, Advanced { from = state.position, to = next, passed = Array.toList (Array.slice state.position next state.steps) } )


at : Int -> State -> State
at position state =
    { state
        | position = position
        , pending = Array.get position state.steps |> Maybe.map (Step.requiredMidis state.hands >> Set.fromList) |> Maybe.withDefault Set.empty
        , played = Set.empty
    }


firstRequiringFrom : Hands -> Int -> Array Step -> Int
firstRequiringFrom hands position steps =
    case Array.get position steps of
        Nothing ->
            Array.length steps

        Just step ->
            if List.isEmpty (Step.requiredMidis hands step) then
                firstRequiringFrom hands (position + 1) steps

            else
                position


summary : State -> Summary
summary state =
    { accuracy = accuracyOf state, wrongCount = state.wrongCount, stepsCompleted = state.completed, hands = state.hands }


accuracyOf : State -> Float
accuracyOf state =
    if state.correctCount + state.wrongCount == 0 then
        1

    else
        toFloat state.correctCount / toFloat (state.correctCount + state.wrongCount)


isFinished : Engine -> Bool
isFinished (Engine state) =
    state.position >= Array.length state.steps


currentStep : Engine -> Maybe Step
currentStep (Engine state) =
    Array.get state.position state.steps


pendingMidis : Engine -> List Int
pendingMidis (Engine state) =
    Set.toList state.pending


playedMidis : Engine -> List Int
playedMidis (Engine state) =
    Set.toList state.played


accuracy : Engine -> Float
accuracy (Engine state) =
    accuracyOf state
