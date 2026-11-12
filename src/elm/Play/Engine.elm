module Play.Engine exposing (Config, Engine, Event(..), Marks, Miss, NoteResult, Summary, currentStep, finish, isFinished, marks, noteOn, passed, start)

{-| The scoring behind Perform mode, where the cursor moves on at a steady tempo whatever the user plays.
Each step is due at a time in seconds from the playback origin, the moment the count-in starts.
A key struck close enough to a step's due time belongs to that step.
When several steps are that close, the key belongs to the nearest one that still awaits that pitch, or else to the nearest one, where it is wrong.
A required note of a step that was not struck by the time the step's window closes is missed.
Steps are identified by their position in the list given to `start`.
It knows nothing about MIDI devices, sound, or the screen.
-}

import Array exposing (Array)
import Dict exposing (Dict)
import Score.Hand exposing (Hand, Hands)
import Score.Step as Step exposing (Step)
import Set exposing (Set)


{-| The hands being scored and two tolerances in seconds.
`matchWindow` is how far from its due time a key may be struck and still belong to a step.
`timingTolerance` is how far from its due time a correct note may be struck and still count as in time; it should be smaller than `matchWindow`.
-}
type alias Config =
    { hands : Hands
    , matchWindow : Float
    , timingTolerance : Float
    }


type Engine
    = Engine State


type alias State =
    { config : Config
    , slots : Array Slot
    , cursor : Int
    , closedCount : Int
    , wrongCount : Int
    }


{-| A step with its due time, the notes it requires, and what was struck within its window.
`played` maps each correct key to how many seconds after the due time it was first struck.
-}
type alias Slot =
    { step : Step
    , due : Float
    , required : List Step.Note
    , played : Dict Int Float
    , wrong : Set Int
    }


{-| What a key press amounted to. A wrong key struck outside every step's window has no step.
-}
type Event
    = Correct { step : Int, midi : Int, inTime : Bool }
    | Wrong { step : Maybe Int, midi : Int }
    | Ignored


{-| The required keys of a step that were never struck.
-}
type alias Miss =
    { step : Int
    , midis : List Int
    }


{-| The keys to mark on a step's note heads. Notes are marked missed only once the step's window has closed.
-}
type alias Marks =
    { correct : List Int
    , wrong : List Int
    , missed : List Int
    }


{-| The result of a performance.
`notes` is the share of required notes played with the right pitch, `timing` the share of those that were in time,
and `flow` the share of steps with required notes at which any key at all was struck.
`notes` and `flow` are 1 when there is nothing to count, and `timing` is `Nothing` when no note was played with the right pitch.
`stepsPlayed` is the number of steps with required notes at which any key was struck.
-}
type alias Summary =
    { notes : Float
    , timing : Maybe Float
    , flow : Float
    , wrongCount : Int
    , stepsPlayed : Int
    , hands : Hands
    , perNote : List NoteResult
    }


type alias NoteResult =
    { stepIndex : Int
    , midi : Int
    , hand : Hand
    , correct : Bool
    , inTime : Bool
    }


{-| Starts scoring the given steps, each paired with its due time in seconds.
-}
start : Config -> List ( Step, Float ) -> Engine
start config timedSteps =
    Engine
        { config = config
        , slots = Array.fromList (List.map (slotFor config.hands) timedSteps)
        , cursor = 0
        , closedCount = 0
        , wrongCount = 0
        }


{-| Records a key struck at the given time in seconds.
Keys struck before the first step's window opens, during the count-in, are ignored.
-}
noteOn : Float -> Int -> Engine -> ( Engine, Event )
noteOn seconds midi (Engine state) =
    if isFinished (Engine state) || seconds < openingTime state then
        ( Engine state, Ignored )

    else
        case slotForStrike ( seconds, midi ) state of
            Just ( position, slot ) ->
                strikeAt position slot ( seconds, midi ) state

            Nothing ->
                strikeBetweenSteps seconds midi state


{-| Records that the cursor has reached the step at the given position,
and closes the windows of earlier steps that end by that step's due time.
Returns the required keys of the newly closed steps that were never struck.
A position past the last step closes every window.
-}
passed : Int -> Engine -> ( Engine, List Miss )
passed position (Engine state) =
    let
        closedCount =
            case Array.get position state.slots of
                Just slot ->
                    max state.closedCount (countClosedBy slot.due state)

                Nothing ->
                    Array.length state.slots
    in
    ( Engine { state | cursor = max state.cursor position, closedCount = closedCount }
    , List.range state.closedCount (closedCount - 1) |> List.filterMap (missAt state)
    )


{-| Summarizes the performance, counting every note not struck so far as missed.
-}
finish : Engine -> Summary
finish (Engine state) =
    let
        perNote =
            Array.toIndexedList state.slots |> List.concatMap (noteResultsAt state.config)

        correctCount =
            List.length (List.filter .correct perNote)

        requiring =
            Array.toList state.slots |> List.filter hasRequiredNotes

        stepsPlayed =
            List.length (List.filter isStruck requiring)
    in
    { notes = share correctCount (List.length perNote)
    , timing =
        if correctCount == 0 then
            Nothing

        else
            Just (share (List.length (List.filter .inTime perNote)) correctCount)
    , flow = share stepsPlayed (List.length requiring)
    , wrongCount = state.wrongCount
    , stepsPlayed = stepsPlayed
    , hands = state.config.hands
    , perNote = perNote
    }


marks : Int -> Engine -> Marks
marks position (Engine state) =
    case Array.get position state.slots of
        Just slot ->
            { correct = Dict.keys slot.played
            , wrong = Set.toList slot.wrong
            , missed =
                if position < state.closedCount then
                    missedMidis slot

                else
                    []
            }

        Nothing ->
            { correct = [], wrong = [], missed = [] }


currentStep : Engine -> Maybe Step
currentStep (Engine state) =
    Array.get state.cursor state.slots |> Maybe.map .step


{-| Whether every step's window has closed.
-}
isFinished : Engine -> Bool
isFinished (Engine state) =
    state.closedCount >= Array.length state.slots


slotFor : Hands -> ( Step, Float ) -> Slot
slotFor hands ( step, due ) =
    { step = step
    , due = due
    , required = Step.notesFor hands step |> List.filter (not << .tiedFromPrevious)
    , played = Dict.empty
    , wrong = Set.empty
    }


hasRequiredNotes : Slot -> Bool
hasRequiredNotes slot =
    not (List.isEmpty slot.required)


openingTime : State -> Float
openingTime state =
    Array.toList state.slots
        |> List.filter hasRequiredNotes
        |> List.head
        |> Maybe.map (\slot -> slot.due - state.config.matchWindow)
        |> Maybe.withDefault (1 / 0)


{-| The step a key struck at the given time belongs to, among the steps with required notes whose open window holds that time.
A step that requires the key and has not yet had it played is preferred, so that a correct note played early for a step is not taken as wrong at the step before.
Otherwise the step whose due time is nearest is chosen.
-}
slotForStrike : ( Float, Int ) -> State -> Maybe ( Int, Slot )
slotForStrike ( seconds, midi ) state =
    let
        openSlots =
            Array.toIndexedList state.slots
                |> List.drop state.closedCount
                |> List.filter (\( _, slot ) -> hasRequiredNotes slot && abs (seconds - slot.due) <= state.config.matchWindow)

        awaitsKey ( _, slot ) =
            List.any (\note -> note.midi == midi) slot.required && not (Dict.member midi slot.played)
    in
    case nearestTo seconds (List.filter awaitsKey openSlots) of
        Just found ->
            Just found

        Nothing ->
            nearestTo seconds openSlots


nearestTo : Float -> List ( Int, Slot ) -> Maybe ( Int, Slot )
nearestTo seconds =
    List.sortBy (\( _, slot ) -> abs (seconds - slot.due)) >> List.head


strikeAt : Int -> Slot -> ( Float, Int ) -> State -> ( Engine, Event )
strikeAt position slot ( seconds, midi ) state =
    if List.any (\note -> note.midi == midi) slot.required then
        if Dict.member midi slot.played then
            ( Engine state, Ignored )

        else
            ( Engine (setSlot position { slot | played = Dict.insert midi (seconds - slot.due) slot.played } state)
            , Correct { step = position, midi = midi, inTime = abs (seconds - slot.due) <= state.config.timingTolerance }
            )

    else if Set.member midi slot.wrong || isSoundingAt position midi state then
        ( Engine state, Ignored )

    else
        ( Engine (setSlot position { slot | wrong = Set.insert midi slot.wrong } { state | wrongCount = state.wrongCount + 1 })
        , Wrong { step = Just position, midi = midi }
        )


strikeBetweenSteps : Float -> Int -> State -> ( Engine, Event )
strikeBetweenSteps seconds midi state =
    let
        latestDuePosition =
            Array.toIndexedList state.slots
                |> List.filter (\( _, slot ) -> slot.due <= seconds)
                |> List.reverse
                |> List.head
                |> Maybe.map Tuple.first
    in
    if Maybe.map (\position -> isSoundingAt position midi state) latestDuePosition == Just True then
        ( Engine state, Ignored )

    else
        ( Engine { state | wrongCount = state.wrongCount + 1 }, Wrong { step = Nothing, midi = midi } )


{-| Whether a key belongs to a note of the chosen hands that began before the step at the given position
and still sounds there, such as a tied or held note.
-}
isSoundingAt : Int -> Int -> State -> Bool
isSoundingAt position midi state =
    case Array.get position state.slots of
        Nothing ->
            False

        Just current ->
            let
                {- An earlier step in performance order can lie later in the score after a repeat,
                   so the note must also begin before the current step in score time.
                -}
                lastsIntoCurrent step note =
                    note.midi == midi && step.timestamp < current.step.timestamp && step.timestamp + note.durationWholeNotes > current.step.timestamp + 1.0e-6

                isTiedHere note =
                    note.midi == midi && note.tiedFromPrevious
            in
            List.any isTiedHere (Step.notesFor state.config.hands current.step)
                || (Array.slice 0 position state.slots
                        |> Array.toList
                        |> List.any (\slot -> List.any (lastsIntoCurrent slot.step) (Step.notesFor state.config.hands slot.step))
                   )


setSlot : Int -> Slot -> State -> State
setSlot position slot state =
    { state | slots = Array.set position slot state.slots }


{-| The number of steps whose windows have closed by the given time.
Steps are in order of due time, so these are the leading steps.
-}
countClosedBy : Float -> State -> Int
countClosedBy seconds state =
    Array.toList state.slots
        |> List.filter (\slot -> slot.due + state.config.matchWindow <= seconds)
        |> List.length


missAt : State -> Int -> Maybe Miss
missAt state position =
    case Array.get position state.slots |> Maybe.map missedMidis of
        Just ((_ :: _) as midis) ->
            Just { step = position, midis = midis }

        _ ->
            Nothing


missedMidis : Slot -> List Int
missedMidis slot =
    slot.required |> List.map .midi |> List.filter (\midi -> not (Dict.member midi slot.played))


noteResultsAt : Config -> ( Int, Slot ) -> List NoteResult
noteResultsAt config ( position, slot ) =
    let
        resultFor note =
            { stepIndex = position
            , midi = note.midi
            , hand = note.hand
            , correct = Dict.member note.midi slot.played
            , inTime = Dict.get note.midi slot.played |> Maybe.map (\offset -> abs offset <= config.timingTolerance) |> Maybe.withDefault False
            }
    in
    List.map resultFor slot.required


isStruck : Slot -> Bool
isStruck slot =
    not (Dict.isEmpty slot.played && Set.isEmpty slot.wrong)


share : Int -> Int -> Float
share count total =
    if total == 0 then
        1

    else
        toFloat count / toFloat total
