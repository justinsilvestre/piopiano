module Practice.Engine exposing (Engine, Event(..), Hint, Summary, Timing(..), accuracy, chordWindowMillis, currentStep, expire, forgetWrongNotes, hints, isFinished, jumpTo, noteOff, noteOn, pendingMidis, playedMidis, start)

{-| The state machine behind Practice mode. It waits at a step until every required key of the
chosen hands is down at once, or was let go only a moment before the last one was struck,
then moves to the next step that requires a key.
It knows nothing about MIDI devices, sound, or the screen; it reports what happened as an `Event`.
-}

import Array exposing (Array)
import Dict exposing (Dict)
import Score.Hand exposing (Hand(..), Hands)
import Score.Step as Step exposing (Step)
import Set exposing (Set)
import Time


{-| How long, in milliseconds, a key of a step still counts after it is let go, so that keys struck
slightly apart still count as played together.
-}
chordWindowMillis : Int
chordWindowMillis =
    200


{-| How many wrong notes near one hand's keys at a step make the engine offer a hint for that hand.
-}
wrongNotesBeforeHint : Int
wrongNotesBeforeHint =
    2


type Engine
    = Engine State


type alias State =
    { steps : Array Step
    , hands : Hands
    , position : Int
    , required : Set Int
    , played : Dict Int Press
    , wrongNear : { right : Int, left : Int }
    , correctCount : Int
    , wrongCount : Int
    , completed : Int
    }


{-| When a key was struck or let go. Keys without a time, such as taps on the on-screen keyboard,
stay counted until the step is complete, so that a chord can be tapped one key at a time.
-}
type Timing
    = Timed Time.Posix
    | Untimed


{-| The state of a key of the current step that has been struck.
-}
type Press
    = Held
    | ReleasedAt Time.Posix
    | Tapped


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


{-| The keys of the current step for the hand the user keeps missing, and the keys held down
right now that are taken to be played by that hand.
-}
type alias Hint =
    { hand : Hand
    , midis : List Int
    , held : List Int
    }


start : Hands -> List Step -> Engine
start hands steps =
    let
        array =
            Array.fromList steps
    in
    Engine
        (at (firstRequiringFrom hands 0 array)
            { steps = array
            , hands = hands
            , position = 0
            , required = Set.empty
            , played = Dict.empty
            , wrongNear = noWrongNotes
            , correctCount = 0
            , wrongCount = 0
            , completed = 0
            }
        )


{-| Moves to the first step at or after the given position that requires a key.
Progress so far is kept.
-}
jumpTo : Int -> Engine -> Engine
jumpTo position (Engine state) =
    Engine (at (firstRequiringFrom state.hands position state.steps) state)


noteOn : Timing -> Int -> Engine -> ( Engine, Event )
noteOn timing midi (Engine state) =
    if isFinished (Engine state) then
        ( Engine state, Ignored )

    else if Set.member midi state.required then
        acceptNote timing midi (expireBefore timing state)

    else if isSoundingFromEarlierStep midi state then
        ( Engine state, Ignored )

    else
        ( Engine (countWrongNote midi state), WrongNote midi )


{-| Records that a key was let go. A key struck with a time keeps counting for `chordWindowMillis`
after it is let go; a key struck without a time keeps counting until the step is complete.
-}
noteOff : Timing -> Int -> Engine -> Engine
noteOff timing midi (Engine state) =
    case ( timing, Dict.get midi state.played ) of
        ( Timed time, Just Held ) ->
            Engine { state | played = Dict.insert midi (ReleasedAt time) state.played }

        _ ->
            Engine state


{-| Stops counting the wrong notes played at the current step towards a hint, so that hints go away
and come back only after as many wrong notes as before. They still count against the accuracy.
-}
forgetWrongNotes : Engine -> Engine
forgetWrongNotes (Engine state) =
    Engine { state | wrongNear = noWrongNotes }


{-| Forgets keys let go too long ago to form a chord with keys struck now.
-}
expire : Time.Posix -> Engine -> Engine
expire now (Engine state) =
    Engine (expireBefore (Timed now) state)


expireBefore : Timing -> State -> State
expireBefore timing state =
    case timing of
        Untimed ->
            state

        Timed now ->
            { state | played = Dict.filter (\_ struck -> isWithinWindow now struck) state.played }


isWithinWindow : Time.Posix -> Press -> Bool
isWithinWindow now press =
    case press of
        ReleasedAt time ->
            Time.posixToMillis now - Time.posixToMillis time <= chordWindowMillis

        _ ->
            True


acceptNote : Timing -> Int -> State -> ( Engine, Event )
acceptNote timing midi state =
    let
        press =
            case timing of
                Timed _ ->
                    Held

                Untimed ->
                    Tapped

        accepted =
            { state | played = Dict.insert midi press state.played }
    in
    if Dict.size accepted.played == Set.size accepted.required then
        advance { accepted | correctCount = accepted.correctCount + Set.size accepted.required }

    else
        ( Engine accepted, ChordInProgress )


countWrongNote : Int -> State -> State
countWrongNote midi state =
    let
        wrongNear =
            state.wrongNear
    in
    { state
        | wrongCount = state.wrongCount + 1
        , wrongNear =
            case handOf midi state of
                Just RightHand ->
                    { wrongNear | right = wrongNear.right + 1 }

                Just LeftHand ->
                    { wrongNear | left = wrongNear.left + 1 }

                Nothing ->
                    wrongNear
    }


{-| The hand a key is taken to belong to at the current step. A key the step requires belongs to
the hand that requires it; a key still sounding from an earlier step belongs to no hand, since it
is neither expected nor wrong; any other key belongs to the hand whose required keys lie nearest
in pitch. Wrong notes are counted and held keys are shown by this one rule, so the two never disagree.
-}
handOf : Int -> State -> Maybe Hand
handOf midi state =
    if not (Set.member midi state.required) && isSoundingFromEarlierStep midi state then
        Nothing

    else
        currentRequiredNotes state
            |> List.sortBy (\note -> abs (note.midi - midi))
            |> List.head
            |> Maybe.map .hand


{-| Whether a key belongs to a note of the chosen hands that began at an earlier step and lasts
into the current one, such as a half note held while the other hand goes on.
-}
isSoundingFromEarlierStep : Int -> State -> Bool
isSoundingFromEarlierStep midi state =
    case Array.get state.position state.steps of
        Nothing ->
            False

        Just current ->
            let
                {- An earlier step in performance order can lie later in the score after a repeat,
                   so the note must also begin before the current step in score time.
                -}
                lastsIntoCurrent step note =
                    note.midi == midi && step.timestamp < current.timestamp && step.timestamp + note.durationWholeNotes > current.timestamp + 1.0e-6
            in
            Array.slice 0 state.position state.steps
                |> Array.toList
                |> List.any (\step -> List.any (lastsIntoCurrent step) (Step.notesFor state.hands step))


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
        , required = Array.get position state.steps |> Maybe.map (Step.requiredMidis state.hands >> Set.fromList) |> Maybe.withDefault Set.empty
        , played = Dict.empty
        , wrongNear = noWrongNotes
    }


noWrongNotes : { right : Int, left : Int }
noWrongNotes =
    { right = 0, left = 0 }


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


requiredFor : Hand -> State -> List Int
requiredFor hand state =
    currentRequiredNotes state |> List.filter (\note -> note.hand == hand) |> List.map .midi


isHandComplete : State -> Hand -> Bool
isHandComplete state hand =
    List.all (\midi -> Dict.member midi state.played) (requiredFor hand state)


currentRequiredNotes : State -> List Step.Note
currentRequiredNotes state =
    Array.get state.position state.steps
        |> Maybe.map (Step.notesFor state.hands >> List.filter (not << .tiedFromPrevious))
        |> Maybe.withDefault []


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
    Set.diff state.required (Set.fromList (Dict.keys state.played)) |> Set.toList


playedMidis : Engine -> List Int
playedMidis (Engine state) =
    Dict.keys state.played


{-| The keys to show the user for each hand that keeps missing the current step, given the keys
held down right now. Each held key appears only on the hint of the hand it belongs to, so a chord
held correctly by one hand is not shown as wrong for the other.
A hand's hint is hidden while that hand's keys all count as played, even if the step is still
waiting for the other hand.
-}
hints : List Int -> Engine -> List Hint
hints heldMidis (Engine state) =
    [ ( RightHand, state.wrongNear.right ), ( LeftHand, state.wrongNear.left ) ]
        |> List.filter (\( hand, wrongCount ) -> wrongCount >= wrongNotesBeforeHint && not (isHandComplete state hand))
        |> List.map (\( hand, _ ) -> hintFor hand heldMidis state)


hintFor : Hand -> List Int -> State -> Hint
hintFor hand heldMidis state =
    { hand = hand
    , midis = List.sort (requiredFor hand state)
    , held = List.filter (\midi -> handOf midi state == Just hand) heldMidis
    }


{-| The share of keys struck so far that were right, or `Nothing` before the first key.
-}
accuracy : Engine -> Maybe Float
accuracy (Engine state) =
    if state.correctCount + state.wrongCount == 0 then
        Nothing

    else
        Just (accuracyOf state)
