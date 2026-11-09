module SightReading.Level exposing (Bounds, Fit, HandFit, bounds, count, description, fits, fitsShape, newKeys, patternIds, tempoFor)

{-| The eight sight-reading levels, which follow the ABRSM piano sight-reading parameters for grades 1 to 8.
A level is the patterns introduced up to it and the bounds an excerpt must keep to.
-}

import Array exposing (Array)
import Score.KeySignature exposing (Mode(..))
import Score.Measure exposing (TimeSignature)
import SightReading.Pattern as Pattern


{-| What an excerpt at a level may be. `lengths` are the measure counts it may have,
`keys` the key signatures as sharps (positive) or flats (negative) together with the mode,
and `maxNotesPerHand` the most notes one hand holds down at once.
`maxSpan` is the widest range one hand may cover in semitones, `maxLeap` the largest move between its consecutive notes,
`maxLegerLines` the most leger lines a note may be written on, and `maxNotesPerSecond` the most notes one hand may strike each second at the exercise's tempo.
`needsUsualClefs` asks that the right hand read treble clef and the left hand bass clef throughout.
`tempoBand` is the range of tempos, in quarter notes per minute, that a written tempo is brought into.
`lookTimeSeconds` is the time to look the excerpt over before playing,
and `timingToleranceBeats` how far from its beat a note may be played and still count as in time.
-}
type alias Bounds =
    { lengths : List Int
    , timeSignatures : List TimeSignature
    , keys : List ( Int, Mode )
    , maxNotesPerHand : Int
    , maxSpan : Int
    , maxLeap : Int
    , maxLegerLines : Int
    , maxNotesPerSecond : Float
    , needsUsualClefs : Bool
    , tempoBand : ( Int, Int )
    , lookTimeSeconds : Int
    , timingToleranceBeats : Float
    }


{-| The measurements of an excerpt that a level's bounds are checked against.
A `mode` of `Nothing` means that no key stands out in the notes, so the key signature must be allowed in both modes.
`tempoBpm` is the tempo written at its start, and `hands` the parts of the hands that play.
-}
type alias Fit =
    { measures : Int
    , timeSignature : TimeSignature
    , fifths : Int
    , mode : Maybe Mode
    , maxNotesPerHand : Int
    , tempoBpm : Int
    , hands : List HandFit
    }


{-| The measurements of one hand's part. `span` is the range between its lowest and highest notes in semitones,
`longestLeap` the largest move between its consecutive notes or chords, `notesPerMeasure` the notes it strikes per full measure,
and `legerLines` the most leger lines any of its notes is written on.
`isInUsualClef` tells whether its staff stays in treble clef for the right hand, or in bass clef for the left.
`distinctPitches` counts the different pitches it plays, and `repeatedMeasures` the measures it plays exactly as an earlier measure of the excerpt.
-}
type alias HandFit =
    { span : Int
    , longestLeap : Int
    , notesPerMeasure : Float
    , legerLines : Int
    , isInUsualClef : Bool
    , distinctPitches : Int
    , repeatedMeasures : Int
    }


count : Int
count =
    8


{-| The bounds of a level; a number outside 1 to 8 is taken as the nearest level.
-}
bounds : Int -> Bounds
bounds level =
    Array.get (clamp 1 count level - 1) boundsByLevel |> Maybe.withDefault (boundsAt count)


{-| The bounds of every level, worked out once, since fitting excerpts to levels asks for them many times.
-}
boundsByLevel : Array Bounds
boundsByLevel =
    Array.fromList (List.map boundsAt (List.range 1 count))


boundsAt : Int -> Bounds
boundsAt clamped =
    { lengths = lengthsAt clamped
    , timeSignatures = upTo clamped timeSignaturesAdded
    , keys = upTo clamped keysAdded
    , maxNotesPerHand = notesPerHandAt clamped
    , maxSpan = limitAt clamped spanLimits
    , maxLeap = limitAt clamped leapLimits
    , maxLegerLines = limitAt clamped legerLineLimits
    , maxNotesPerSecond = limitAt clamped speedLimits
    , needsUsualClefs = clamped <= 3
    , tempoBand = tempoBandAt clamped
    , lookTimeSeconds = 30
    , timingToleranceBeats = toleranceAt clamped
    }


{-| Whether an excerpt with the given pattern ids and measurements fits a level.
Every pattern must be introduced at the level or below; an unknown id never fits.
Every hand that plays must keep within the level's limits, and one of them must carry a tune.
At Levels 1 and 2 an excerpt in 2/4 has four or eight measures and any other has four.
ABRSM asks for six measures of 2/4, but music is seldom phrased in sixes, so too few excerpts would fit.
-}
fits : Int -> List String -> Fit -> Bool
fits level ids fit =
    fitsShape level fit && fitsAsWritten level ids fit


{-| Whether an excerpt's length and time signature, which no adaptation changes, are allowed at a level.
-}
fitsShape : Int -> Fit -> Bool
fitsShape level fit =
    let
        given =
            bounds level
    in
    List.member fit.measures (lengthsFor level fit.timeSignature given) && List.member fit.timeSignature given.timeSignatures


{-| Whether music with the given pattern ids and measurements keeps to a level's bounds, whatever its length.
-}
fitsAsWritten : Int -> List String -> Fit -> Bool
fitsAsWritten level ids fit =
    let
        given =
            bounds level
    in
    (fit.maxNotesPerHand <= given.maxNotesPerHand)
        && List.member fit.timeSignature given.timeSignatures
        && List.all (\mode -> List.member ( fit.fifths, mode ) given.keys) (modesOf fit)
        && List.all (isIntroducedBy level) ids
        && List.all (keepsWithin given (tempoFor level fit.tempoBpm) fit.timeSignature) fit.hands
        && List.any (carriesTune fit.measures) fit.hands


modesOf : Fit -> List Mode
modesOf fit =
    case fit.mode of
        Just mode ->
            [ mode ]

        Nothing ->
            [ Major, Minor ]


keepsWithin : Bounds -> Int -> TimeSignature -> HandFit -> Bool
keepsWithin given tempo timeSignature hand =
    (hand.span <= given.maxSpan)
        && (hand.longestLeap <= given.maxLeap)
        && (hand.legerLines <= given.maxLegerLines)
        && (notesPerSecond tempo timeSignature hand <= given.maxNotesPerSecond)
        && (hand.isInUsualClef || not given.needsUsualClefs)


{-| A tempo below 40 quarter notes a minute is taken as 40, since some files give none.
-}
notesPerSecond : Int -> TimeSignature -> HandFit -> Float
notesPerSecond tempo timeSignature hand =
    let
        quarters =
            toFloat (timeSignature.beats * 4) / toFloat timeSignature.beatType
    in
    hand.notesPerMeasure * toFloat (max 40 tempo) / (quarters * 60)


{-| Whether a hand's part, over the given number of measures, has enough notes and different pitches, and few enough repeated measures,
to be read as a tune rather than as an accompanying figure, a drone, or a few held notes.
One measure in four may repeat an earlier one.
-}
carriesTune : Int -> HandFit -> Bool
carriesTune measures hand =
    (hand.distinctPitches >= fewestPitchesInTune)
        && (hand.notesPerMeasure >= fewestNotesPerMeasureInTune)
        && (hand.repeatedMeasures <= max 1 (measures // 4))


fewestPitchesInTune : Int
fewestPitchesInTune =
    4


fewestNotesPerMeasureInTune : Float
fewestNotesPerMeasureInTune =
    1.5


{-| The tempo for an exercise at a level, from the tempo written in its source: never above the level's band and never faster than written.
-}
tempoFor : Int -> Int -> Int
tempoFor level written =
    min written (Tuple.second (bounds level).tempoBand)


{-| The ids of the patterns introduced at a level and practiced, in catalog order.
-}
patternIds : Int -> List String
patternIds level =
    List.map .id (Pattern.practicedAt level)


description : Int -> String
description level =
    case clamp 1 count level of
        1 ->
            "Four short measures, one hand at a time, in C, G, or F major or A or D minor."

        2 ->
            "Hands together, with whole notes, dotted quarter notes, and ties."

        3 ->
            "Up to eight measures, with two-note chords, sixteenth notes, and moving hand positions."

        4 ->
            "About eight measures, with pickups, chromatic notes, and 6/8 time."

        5 ->
            "Eight to twelve measures, with syncopation and four-part chords in keys up to four sharps or flats."

        6 ->
            "Twelve to sixteen measures, with triplets, clef changes, and five-beat measures."

        7 ->
            "Sixteen to twenty measures, with tempo changes, octave signs, and seven-beat measures."

        _ ->
            "Up to a page, with three-note chords, ornaments, and keys up to five sharps or flats."


isIntroducedBy : Int -> String -> Bool
isIntroducedBy level id =
    Pattern.byId id
        |> Maybe.map (\pattern -> pattern.level <= level)
        |> Maybe.withDefault False


lengthsFor : Int -> TimeSignature -> Bounds -> List Int
lengthsFor level timeSignature given =
    if level > 2 then
        given.lengths

    else if timeSignature == { beats = 2, beatType = 4 } then
        [ 4, 8 ]

    else
        [ 4 ]


{-| Gathers what the first levels add, up to and including the given level.
-}
upTo : Int -> List (List a) -> List a
upTo level added =
    List.concat (List.take level added)


lengthsAt : Int -> List Int
lengthsAt level =
    case level of
        1 ->
            [ 4, 8 ]

        2 ->
            [ 4, 8 ]

        3 ->
            List.range 4 8

        4 ->
            List.range 7 9

        5 ->
            List.range 8 12

        6 ->
            List.range 12 16

        7 ->
            List.range 16 20

        _ ->
            List.range 20 32


timeSignaturesAdded : List (List TimeSignature)
timeSignaturesAdded =
    [ [ time 2 4, time 3 4, time 4 4 ]
    , []
    , [ time 3 8 ]
    , [ time 6 8 ]
    , []
    , [ time 9 8, time 5 8, time 5 4 ]
    , [ time 7 8, time 7 4 ]
    , [ time 12 8 ]
    ]


time : Int -> Int -> TimeSignature
time beats beatType =
    { beats = beats, beatType = beatType }


{-| The keys a level adds to those of the levels below, as key signatures with their mode.
-}
newKeys : Int -> List ( Int, Mode )
newKeys level =
    List.drop (clamp 1 count level - 1) keysAdded |> List.head |> Maybe.withDefault []


{-| Each level's new keys: C, G, F, A minor, D minor; then D, E minor, G minor; then A, B flat, E flat, B minor;
then E, A flat, F sharp minor, C minor; then C sharp minor, F minor; then B, D flat.
-}
keysAdded : List (List ( Int, Mode ))
keysAdded =
    [ [ ( 0, Major ), ( 1, Major ), ( -1, Major ), ( 0, Minor ), ( -1, Minor ) ]
    , [ ( 2, Major ), ( 1, Minor ), ( -2, Minor ) ]
    , [ ( 3, Major ), ( -2, Major ), ( -3, Major ), ( 2, Minor ) ]
    , []
    , [ ( 4, Major ), ( -4, Major ), ( 3, Minor ), ( -3, Minor ) ]
    , [ ( 4, Minor ), ( -4, Minor ) ]
    , []
    , [ ( 5, Major ), ( -5, Major ) ]
    ]


{-| A level's limit, from the limits of Levels 1 to 8 in order.
-}
limitAt : Int -> List number -> number
limitAt level limits =
    List.drop (level - 1) limits |> List.head |> Maybe.withDefault 0


{-| The widest range of one hand, in semitones. The first two levels keep to a five-finger position.
-}
spanLimits : List Int
spanLimits =
    [ 7, 7, 12, 17, 18, 22, 26, 31 ]


{-| The largest leap in one hand, in semitones.
-}
leapLimits : List Int
leapLimits =
    [ 7, 7, 12, 14, 15, 17, 19, 24 ]


legerLineLimits : List Int
legerLineLimits =
    [ 0, 0, 2, 2, 3, 3, 4, 5 ]


{-| The most notes one hand strikes each second.
-}
speedLimits : List Float
speedLimits =
    [ 3, 3.5, 4.5, 5.5, 6.5, 7.5, 9, 11 ]


notesPerHandAt : Int -> Int
notesPerHandAt level =
    if level < 3 then
        1

    else if level < 8 then
        2

    else
        3


{-| Level 8 plays at the written tempo, so its band has no practical upper limit.
-}
tempoBandAt : Int -> ( Int, Int )
tempoBandAt level =
    case level of
        1 ->
            ( 60, 72 )

        2 ->
            ( 63, 80 )

        3 ->
            ( 66, 88 )

        4 ->
            ( 72, 96 )

        5 ->
            ( 76, 108 )

        6 ->
            ( 80, 120 )

        7 ->
            ( 84, 132 )

        _ ->
            ( 88, 1000 )


toleranceAt : Int -> Float
toleranceAt level =
    case level of
        1 ->
            0.5

        2 ->
            0.4

        3 ->
            0.33

        4 ->
            0.28

        5 ->
            0.22

        6 ->
            0.18

        7 ->
            0.15

        _ ->
            0.125
