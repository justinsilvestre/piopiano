module Page.ScalesSamples exposing (Model, Msg(..), Reading(..), init, soundingSteps, update)

{-| A development-only page that shows the score of every scale and arpeggio of a level,
so that the notation can be looked over and checked by end-to-end tests.
For each score it keeps what the score reader found, to compare with the notes the item should have.
The view is in `Page.ScalesSamplesView`.
-}

import Dict exposing (Dict)
import Scales.Item exposing (Item)
import Scales.Pitch as Pitch
import Scales.Pitches as Pitches
import Score.Step exposing (Step)
import Set


type alias Model =
    { level : Int
    , readings : Dict String Reading
    }


{-| What the score reader made of one item's score: the distinct sounding MIDI notes of each step that has notes, from the lowest up,
or the reason it failed. Steps holding only rests, which fill the last measure, are left out.
-}
type Reading
    = Read (List (List Int))
    | Unreadable String


type Msg
    = LevelChosen Int
    | ScoreLoaded String (List Step)
    | ScoreFailed String String


init : Model
init =
    { level = 0, readings = Dict.empty }


update : Msg -> Model -> Model
update msg model =
    case msg of
        LevelChosen level ->
            if level == model.level then
                model

            else
                { model | level = level, readings = Dict.empty }

        ScoreLoaded itemId steps ->
            { model | readings = Dict.insert itemId (Read (List.filterMap soundingNotes steps)) model.readings }

        ScoreFailed itemId message ->
            { model | readings = Dict.insert itemId (Unreadable message) model.readings }


{-| The distinct sounding MIDI notes of each step the item should have, both hands together, from the lowest up.
-}
soundingSteps : Item -> List (List Int)
soundingSteps item =
    let
        { right, left } =
            Pitches.steps item

        midis =
            List.map (List.map Pitch.midi)
    in
    if List.isEmpty left then
        List.map distinct (midis right)

    else if List.isEmpty right then
        List.map distinct (midis left)

    else
        List.map2 (\l r -> distinct (l ++ r)) (midis left) (midis right)


soundingNotes : Step -> Maybe (List Int)
soundingNotes step =
    if List.isEmpty step.notes then
        Nothing

    else
        Just (distinct (List.map .midi step.notes))


distinct : List Int -> List Int
distinct =
    Set.fromList >> Set.toList
