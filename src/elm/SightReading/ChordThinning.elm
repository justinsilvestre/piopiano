module SightReading.ChordThinning exposing (hasThickChords, steps)

{-| Chord thinning: each chord of three or more notes reduced to its lowest and highest notes, so that the melody on top and the bass below remain.
A chord is the notes one hand plays at once in one voice.
-}

import List.Extra
import Score.Step exposing (Note, Step)


{-| Whether some hand plays a chord of three or more notes in one voice.
-}
hasThickChords : List Step -> Bool
hasThickChords =
    List.any (chordsOf >> List.any (\chord -> List.length chord > 2))


{-| The steps with every chord reduced to its outer notes.
-}
steps : List Step -> List Step
steps =
    List.map (\step -> { step | notes = List.filter (isOuterIn (chordsOf step)) step.notes })


chordsOf : Step -> List (List Note)
chordsOf step =
    List.Extra.gatherWith isInSameChord step.notes
        |> List.map (\( first, rest ) -> first :: rest)


isInSameChord : Note -> Note -> Bool
isInSameChord a b =
    a.hand == b.hand && a.voice == b.voice


{-| Whether a note is the lowest or highest of its chord, the one among the step's chords that holds it.
-}
isOuterIn : List (List Note) -> Note -> Bool
isOuterIn chords note =
    chords
        |> List.Extra.find (List.take 1 >> List.any (isInSameChord note))
        |> Maybe.map (\chord -> List.member note.midi (outerMidis chord))
        |> Maybe.withDefault True


outerMidis : List Note -> List Int
outerMidis chord =
    let
        midis =
            List.map .midi chord
    in
    List.filterMap identity [ List.minimum midis, List.maximum midis ]
