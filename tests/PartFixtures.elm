module PartFixtures exposing (Run, eighthRuns, heldNotes, inGMinor, pieces, runs, tiesAndLeaps)

{-| Short pieces whose music crosses barlines in many ways, and the runs of their measures that a candidate excerpt could cover,
for checking that measurements combined from measures equal those of the steps the measures hold.
-}

import Fixtures exposing (chord, handRest, lasting, note, tied, valued)
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Clef(..), NoteValue(..), Ornament(..))
import Score.Step exposing (Note, Rest, Step)


{-| A run of consecutive measures, each as its steps.
-}
type alias Run =
    List (List Step)


{-| Each piece's name and steps.
-}
pieces : List ( String, List Step )
pieces =
    [ ( "ties, leaps, and triplets", tiesAndLeaps )
    , ( "double notes", doubleNotes )
    , ( "clefs, tempos, and rests", clefsAndTempos )
    , ( "a pickup", withPickup )
    , ( "held notes", heldNotes )
    , ( "eighth-note runs", eighthRuns )
    , ( "G minor with two flats", inGMinor )
    ]


{-| Every run of consecutive measures, with the first step's tied notes counted as struck, as a candidate excerpt measures them.
-}
runs : List Step -> List Run
runs steps =
    List.map opening (writtenRuns steps)


writtenRuns : List Step -> List Run
writtenRuns steps =
    let
        measures =
            List.Extra.groupWhile (\a b -> a.measureIndex == b.measureIndex) steps |> List.map (\( first, rest ) -> first :: rest)

        count =
            List.length measures
    in
    List.range 0 (count - 1)
        |> List.concatMap (\first -> List.range (first + 1) count |> List.map (\end -> List.drop first measures |> List.take (end - first)))


opening : Run -> Run
opening run =
    case run of
        (first :: later) :: rest ->
            ({ first | notes = List.map (\each -> { each | tiedFromPrevious = False }) first.notes } :: later) :: rest

        _ ->
            run


{-| A note or chord struck, or continued, at a place in the measure, in whole notes, with some changes to its step.
-}
type alias Event =
    { at : Float
    , notes : List Note
    , change : Step -> Step
    }


at : Float -> List Note -> Event
at offset notes =
    { at = offset, notes = notes, change = identity }


changed : (Step -> Step) -> Event -> Event
changed change event =
    { event | change = event.change >> change }


{-| Steps from measures, each given its start and its events.
-}
pieceOf : List ( Float, List Event ) -> List Step
pieceOf measures =
    measures
        |> List.indexedMap (\index ( start, events ) -> List.map (stepOf index start) events)
        |> List.concat
        |> List.indexedMap (\position step -> { step | index = position })


stepOf : Int -> Float -> Event -> Step
stepOf measureIndex start event =
    let
        plain =
            Fixtures.step 0 (start + event.at) event.notes
    in
    event.change { plain | measureIndex = measureIndex, measureNumber = measureIndex + 1, measureStart = start }


inMeasures : List (List Event) -> List Step
inMeasures measures =
    pieceOf (List.indexedMap (\index events -> ( toFloat index, events )) measures)


eighth : Hand -> Int -> Note
eighth =
    valued Eighth 0


triplet : Hand -> Int -> Note
triplet hand midi =
    lasting (1 / 12) hand midi |> (\plain -> { plain | value = Eighth, tuplet = Just 3 })


tiesAndLeaps : List Step
tiesAndLeaps =
    inMeasures
        [ [ at 0 [ note RightHand 60, lasting 1 LeftHand 48 ], at 0.25 [ note RightHand 64 ], at 0.5 [ lasting 0.75 RightHand 67 ] ]
        , [ at 0 [ tied RightHand 67, lasting 0.5 LeftHand 43 ], at 0.25 [ note RightHand 79 ], at 0.5 [ valued Eighth 1 RightHand 76, lasting 0.5 LeftHand 50 ], at 0.6875 [ valued Sixteenth 0 RightHand 74 ], at 0.75 [ note RightHand 72 ] ]
        , [ at 0 [ triplet RightHand 60 ], at (1 / 12) [ triplet RightHand 62 ], at (2 / 12) [ triplet RightHand 64 ], at 0.25 (chord RightHand [ 65, 69 ] ++ chord LeftHand [ 41, 48 ]), at 0.5 [ lasting 0.5 RightHand 60, lasting 0.5 LeftHand 41 ], at 0.75 [ note LeftHand 53 ] ]
        , [ at 0 [ valued Quarter 1 RightHand 72 ], at 0.375 [ eighth RightHand 71 ], at 0.5 [ note RightHand 59, note LeftHand 36 ], at 0.75 [ lasting 0.5 RightHand 74 ] ]
        , [ at 0 [ tied RightHand 74, lasting 1 LeftHand 31 ], at 0.5 [ note RightHand 72 ], at 0.75 [ note RightHand 84 ] ]
        ]


doubleNotes : List Step
doubleNotes =
    inMeasures
        [ [ at 0 [ lasting 0.5 LeftHand 48 ], at 0.5 [ eighth RightHand 60, eighth RightHand 64 ], at 0.625 [ eighth RightHand 62, eighth RightHand 65 ], at 0.75 [ eighth RightHand 64, eighth RightHand 67 ], at 0.875 [ eighth RightHand 65, eighth RightHand 69 ] ]
        , [ at 0 [ eighth RightHand 67, eighth RightHand 71 ], at 0.125 [ eighth RightHand 69, eighth RightHand 72 ], at 0.25 (note LeftHand 43 :: chord RightHand [ 72, 76 ]), at 0.5 [ eighth RightHand 74, eighth RightHand 77 ], at 0.75 (chord RightHand [ 72, 76 ]) ]
        , [ at 0 [ eighth RightHand 60, eighth RightHand 64 ], at 0.25 [ eighth RightHand 62, eighth RightHand 65 ], at 0.5 (chord RightHand [ 64, 67, 69 ]), at 0.75 (chord LeftHand [ 36, 37 ]) ]
        , [ at 0 [ eighth RightHand 72, eighth LeftHand 48 ], at 0.125 [ eighth LeftHand 45, eighth LeftHand 48 ], at 0.25 [ eighth LeftHand 47, eighth LeftHand 50 ], at 0.375 [ eighth LeftHand 48, eighth LeftHand 52 ], at 0.5 [ lasting 0.5 RightHand 72 ] ]
        ]


clefsAndTempos : List Step
clefsAndTempos =
    inMeasures
        [ [ at 0 [ note RightHand 60 ], at 0.25 [] |> changed (withRests [ handRest LeftHand Quarter ]), at 0.5 [ note RightHand 62, note LeftHand 48 ], at 0.75 [ note LeftHand 50 ] |> changed (withRests [ handRest RightHand Eighth ]) ]
        , [ at 0 [ note RightHand 64, note LeftHand 55 ] |> changed (withLower Treble), at 0.5 [ note RightHand 65, ornamented RightHand 69 ] |> changed (withLower Treble), at 0.75 [ note LeftHand 57 ] |> changed (withLower Treble) ]
        , [ at 0 [ note RightHand 68 ] |> changed (withLower Treble >> withBpm 90), at 0.25 [] |> changed (withLower Treble >> withRests [ { hand = LeftHand, durationWholeNotes = 1, value = Whole, dots = 0, wholeMeasure = True } ]), at 0.5 [ note RightHand 61 ] |> changed (withBpm 90), at 0.75 [ note RightHand 71 ] |> changed (withBpm 90 >> withTempoMark) ]
        , [ at 0 [ note RightHand 72, note LeftHand 48 ] |> changed (withBpm 90), at 0.5 [ note RightHand 71 ] |> changed (withBpm 90 >> withDynamic), at 0.75 [ note RightHand 69 ] |> changed (withBpm 90 >> withRests [ handRest LeftHand Half ]) ]
        ]


withPickup : List Step
withPickup =
    pieceOf
        [ ( 0, [ at 0 [ note RightHand 67 ] ] )
        , ( 0.25, [ at 0 [ lasting 0.5 RightHand 72, lasting 1 LeftHand 48 ], at 0.5 [ note RightHand 71 ], at 0.75 [ eighth RightHand 69 ], at 0.875 [ eighth RightHand 67 ] ] )
        , ( 1.25, [ at 0 [ lasting 0.75 RightHand 65, lasting 0.5 LeftHand 41 ], at 0.5 [ note LeftHand 43 ], at 0.75 [ note RightHand 67 ] ] )
        , ( 2.25, [ at 0 [ lasting 1 RightHand 72, lasting 1 LeftHand 48 ] ] )
        ]


heldNotes : List Step
heldNotes =
    inMeasures
        [ [ at 0 [ lasting 1.5 LeftHand 48, note RightHand 72 ], at 0.375 [ eighth RightHand 74 ], at 0.5 [ note RightHand 76 ], at 0.875 [ eighth RightHand 77 ] ]
        , [ at 0 [ note RightHand 79 ], at 0.5 [ lasting 0.75 LeftHand 43, note RightHand 77 ], at 0.625 [ eighth RightHand 76 ], at 0.75 [ note RightHand 74 ] ]
        , [ at 0 [ tied LeftHand 43 ], at 0.125 [ eighth RightHand 72 ], at 0.25 [ note RightHand 71 ], at 0.5 (note RightHand 69 :: List.map (lasting 0.5 LeftHand) [ 41, 45, 48 ]), at 0.875 [ eighth RightHand 67 ] ]
        , [ at 0 [ lasting 1 RightHand 65, lasting 1 LeftHand 41 ] ]
        ]


eighthRuns : List Step
eighthRuns =
    inMeasures
        [ [ at 0 [ note RightHand 60, lasting 0.5 LeftHand 48 ], at 0.25 [ eighth RightHand 62 ], at 0.375 [ eighth RightHand 64 ], at 0.5 [ eighth RightHand 65, note LeftHand 50 ], at 0.625 [ eighth RightHand 67 ], at 0.75 [ eighth RightHand 69, eighth LeftHand 52 ], at 0.875 [ eighth RightHand 71, eighth LeftHand 53 ] ]
        , [ at 0 [ eighth RightHand 72, eighth RightHand 76, eighth LeftHand 55 ], at 0.125 [ eighth LeftHand 57 ], at 0.25 [ note RightHand 72, note LeftHand 48 ], at 0.5 [ tiedOnEighth RightHand 71, note LeftHand 50 ], at 0.75 [ eighth RightHand 69 ], at 0.875 [ eighth RightHand 67 ] ]
        , [ at 0 [ eighth RightHand 65 ], at 0.125 [ eighth RightHand 64 ], at 0.25 [ note RightHand 62, lasting 0.75 LeftHand 48 ], at 0.5 [ lasting 0.5 RightHand 60 ] ]
        ]


{-| Four measures of G minor, written with two flats, with the right hand's raised seventh and a left hand that moves between G and D.
-}
inGMinor : List Step
inGMinor =
    inMeasures
        [ [ at 0 [ lasting 0.5 RightHand 67, lasting 1 LeftHand 43 ], at 0.5 [ note RightHand 70 ], at 0.75 [ note RightHand 74 ] ]
        , [ at 0 [ note RightHand 72, lasting 0.5 LeftHand 50 ], at 0.25 [ note RightHand 70 ], at 0.5 [ lasting 0.5 RightHand 69, lasting 0.5 LeftHand 38 ] ]
        , [ at 0 [ note RightHand 66, lasting 1 LeftHand 50 ], at 0.25 [ note RightHand 67 ], at 0.5 [ note RightHand 69 ], at 0.75 [ note RightHand 66 ] ]
        , [ at 0 [ lasting 1 RightHand 67, lasting 1 LeftHand 43 ] ]
        ]
        |> List.map (\step -> { step | keySignature = { fifths = -2, mode = Nothing } })


{-| An eighth note tied over into another eighth note.
-}
tiedOnEighth : Hand -> Int -> Note
tiedOnEighth hand midi =
    eighth hand midi |> (\plain -> { plain | durationWholeNotes = 0.25 })


ornamented : Hand -> Int -> Note
ornamented hand midi =
    note hand midi |> (\plain -> { plain | ornament = Just Trill })


withRests : List Rest -> Step -> Step
withRests rests step =
    { step | rests = rests }


withLower : Clef -> Step -> Step
withLower clef step =
    { step | clefs = { upper = step.clefs.upper, lower = clef } }


withBpm : Float -> Step -> Step
withBpm bpm step =
    { step | bpm = bpm }


withTempoMark : Step -> Step
withTempoMark step =
    { step | marksTempoChange = True }


withDynamic : Step -> Step
withDynamic step =
    { step | marksDynamic = True }
