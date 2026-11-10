module Fixtures exposing (articulated, chord, handFit, handRest, inTime, lasting, note, rest, resting, shifted, spread, step, tied, valued, withTempo)

{-| Small builders for steps and notes used across tests.
Unless a builder says otherwise, steps are in 4/4 under treble and bass clefs,
and notes are undotted quarter notes in voice 1, spelled with sharps.
-}

import Score.Hand exposing (Hand)
import Score.KeySignature as KeySignature
import Score.Notation exposing (Articulation, Clef(..), NoteValue(..), Spelling)
import Score.Step exposing (Note, Rest, Step)
import SightReading.Level exposing (HandFit)


{-| The measurements of a hand that plays a plain tune of quarter notes within a fifth, sounding on every downbeat and ending on a note of the key.
-}
handFit : HandFit
handFit =
    { span = 7
    , longestLeap = 2
    , notesPerMeasure = 4
    , legerLines = 0
    , isInUsualClef = True
    , distinctPitches = 5
    , repeatedMeasures = 0
    , busiestHalfNote = 2
    , shortestValue = 0.25
    , offBeatAlone = 0
    , movesWhileHolding = 0
    , restShare = 0
    , silentDownbeats = 0
    , endsOnChromatic = False
    , endsOnLeadingNote = False
    , stepwiseShare = 1
    , commonestFigure = 1
    , leadingRest = 0
    , startsOnTail = False
    , endsOnPickup = False
    , endsMidRun = False
    , measurePrints = []
    }


step : Int -> Float -> List Note -> Step
step index timestamp notes =
    { index = index
    , measureIndex = index // 4
    , measureNumber = 1 + index // 4
    , timestamp = timestamp
    , measureStart = toFloat (floor timestamp)
    , beatLength = 0.25
    , bpm = 120
    , keySignature = KeySignature.none
    , timeSignature = { beats = 4, beatType = 4 }
    , clefs = { upper = Treble, lower = Bass }
    , notes = notes
    , rests = []
    , marksTempoChange = False
    , marksDynamic = False
    }


{-| A step at which no note begins.
-}
rest : Int -> Float -> Step
rest index timestamp =
    step index timestamp []


{-| A step at which the given rests begin and no note does.
-}
resting : Int -> Float -> List Rest -> Step
resting index timestamp rests =
    let
        empty =
            step index timestamp []
    in
    { empty | rests = rests }


{-| A rest of the given value in one hand, lasting as long as that value.
-}
handRest : Hand -> NoteValue -> Rest
handRest hand value =
    { hand = hand, durationWholeNotes = wholeNotesOf value 0, value = value, dots = 0, wholeMeasure = False }


{-| Gives a step a time signature, as beats and the note value of one beat, and the matching beat length.
-}
inTime : Int -> Int -> Step -> Step
inTime beats beatType given =
    { given | timeSignature = { beats = beats, beatType = beatType }, beatLength = 1 / toFloat beatType }


note : Hand -> Int -> Note
note =
    lasting 0.25


{-| A note lasting the given fraction of a whole note.
-}
lasting : Float -> Hand -> Int -> Note
lasting wholeNotes hand midi =
    { midi = midi
    , hand = hand
    , durationWholeNotes = wholeNotes
    , tiedFromPrevious = False
    , spelling = spellingOf midi
    , voice = 1
    , value = Quarter
    , dots = 0
    , tuplet = Nothing
    , articulations = []
    , ornament = Nothing
    , octaveShift = 0
    , isSpread = False
    , tremolo = Nothing
    }


{-| A note written with the given value and number of dots, lasting as long as they say.
-}
valued : NoteValue -> Int -> Hand -> Int -> Note
valued value dots hand midi =
    let
        plain =
            lasting (wholeNotesOf value dots) hand midi
    in
    { plain | value = value, dots = dots }


articulated : List Articulation -> Hand -> Int -> Note
articulated articulations hand midi =
    let
        plain =
            note hand midi
    in
    { plain | articulations = articulations }


tied : Hand -> Int -> Note
tied hand midi =
    let
        plain =
            note hand midi
    in
    { plain | tiedFromPrevious = True }


{-| A note under an octave sign that moves it the given number of octaves.
-}
shifted : Int -> Hand -> Int -> Note
shifted octaves hand midi =
    let
        plain =
            note hand midi
    in
    { plain | octaveShift = octaves }


{-| A chord marked to be played quickly from the bottom up.
-}
spread : Hand -> List Int -> List Note
spread hand =
    List.map (\midi -> note hand midi |> (\plain -> { plain | isSpread = True }))


{-| Gives a step the tempo in effect, in quarter notes per minute.
-}
withTempo : Float -> Step -> Step
withTempo bpm given =
    { given | bpm = bpm }


chord : Hand -> List Int -> List Note
chord hand =
    List.map (note hand)


{-| Spells a MIDI note number with sharps, so that 61 is C-sharp.
-}
spellingOf : Int -> Spelling
spellingOf midi =
    case modBy 12 midi of
        0 ->
            { letter = "C", alter = 0 }

        1 ->
            { letter = "C", alter = 1 }

        2 ->
            { letter = "D", alter = 0 }

        3 ->
            { letter = "D", alter = 1 }

        4 ->
            { letter = "E", alter = 0 }

        5 ->
            { letter = "F", alter = 0 }

        6 ->
            { letter = "F", alter = 1 }

        7 ->
            { letter = "G", alter = 0 }

        8 ->
            { letter = "G", alter = 1 }

        9 ->
            { letter = "A", alter = 0 }

        10 ->
            { letter = "A", alter = 1 }

        _ ->
            { letter = "B", alter = 0 }


{-| The length of a written value with dots, in whole notes: each dot adds half of what the previous one added.
-}
wholeNotesOf : NoteValue -> Int -> Float
wholeNotesOf value dots =
    let
        base =
            case value of
                Whole ->
                    1

                Half ->
                    0.5

                Quarter ->
                    0.25

                Eighth ->
                    0.125

                Sixteenth ->
                    0.0625

                ThirtySecond ->
                    0.03125

                OtherValue ->
                    0.25
    in
    base * (2 - 0.5 ^ toFloat dots)
