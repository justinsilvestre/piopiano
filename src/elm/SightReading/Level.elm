module SightReading.Level exposing (Bounds, Fit, HandFit, all, bounds, description, first, fits, fitsShape, last, name, newKeys, patternIds, tempoFor)

{-| The nine sight-reading levels, Initial and then 1 to 8, which follow the ABRSM piano sight-reading parameters for the Initial Grade and Grades 1 to 8.
A level is a number: the Initial level is 0, and Levels 1 to 8 are their own numbers.
A level is the patterns introduced up to it and the bounds an excerpt must keep to.
-}

import Array exposing (Array)
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import Score.Measure as Measure exposing (TimeSignature)
import SightReading.Melody as Melody
import SightReading.Pattern as Pattern


{-| What an excerpt at a level may be. `lengths` are the measure counts it may have,
`keys` the key signatures as sharps (positive) or flats (negative) together with the mode,
and `maxNotesPerHand` the most notes one hand holds down at once.
`maxSpan` is the widest range one hand may cover in semitones, `maxLeap` the largest move between its consecutive notes,
`maxLegerLines` the most leger lines a note may be written on, and `maxNotesPerSecond` the most notes one hand may strike each second at the exercise's tempo, on average.
`maxPeakPerSecond` is the most times one hand may strike each second in the excerpt's busiest stretch of a half note's length, and `maxPeakBothHandsPerSecond` the same for both hands' strikes added together.
`shortestValue` is the shortest written note value allowed, in whole notes.
`needsUsualClefs` asks that the right hand read treble clef and the left hand bass clef throughout.
`needsPlainHands` asks that neither hand holds a note while it moves on, that the hands do not take turns off the beat,
that some hand plays on nearly every downbeat, and that it ends neither on a note from outside the key nor, in its lowest part and where nothing marks the end of a phrase, on the leading note.
It also asks that the hand carrying the melody starts and ends where a phrase does: after little rest, not on the end of the phrase before, and neither on notes leading into the next phrase nor in the middle of a run.
`needsVariedMelody` asks that the hand carrying the melody does not play one figure in most measures.
`needsKeyNotePosition` asks that each hand keeps between a key note and the fifth above it, so that its five fingers rest on the first five notes of the key.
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
    , maxPeakPerSecond : Float
    , maxPeakBothHandsPerSecond : Float
    , shortestValue : Float
    , needsUsualClefs : Bool
    , needsPlainHands : Bool
    , needsVariedMelody : Bool
    , needsKeyNotePosition : Bool
    , tempoBand : ( Int, Int )
    , lookTimeSeconds : Int
    , timingToleranceBeats : Float
    }


{-| The measurements of an excerpt that a level's bounds are checked against.
A `mode` of `Nothing` means that no key stands out in the notes, so the key signature must be allowed in both modes.
`tempoBpm` is the tempo written at its start, and `hands` the parts of the hands that play, the right hand first.
`ranges` are the lowest and highest MIDI numbers of each hand that plays.
`busiestHalfNote` is the most times both hands together strike within any half note's length, each hand's strike counting once,
and `closure`, from 0 to 1, how clearly the excerpt's end closes a phrase.
-}
type alias Fit =
    { measures : Int
    , timeSignature : TimeSignature
    , fifths : Int
    , mode : Maybe Mode
    , maxNotesPerHand : Int
    , tempoBpm : Int
    , hands : List HandFit
    , ranges : List ( Int, Int )
    , busiestHalfNote : Int
    , closure : Float
    }


{-| The measurements of one hand's part. `span` is the range between its lowest and highest notes in semitones,
`longestLeap` the largest move between its consecutive notes or chords, `notesPerMeasure` the notes it strikes per full measure,
and `legerLines` the most leger lines any of its notes is written on.
`isInUsualClef` tells whether its staff stays in treble clef for the right hand, or in bass clef for the left.
`distinctPitches` counts the different pitches it plays, and `repeatedMeasures` the measures it plays exactly as an earlier measure of the excerpt.
`busiestHalfNote` is the most times it strikes within any half note's length, a chord counting once,
and `shortestValue` its shortest written note value in whole notes.
`offBeatAlone` is the share of its strikes that fall off the beat while the other hand sounds nothing,
and `movesWhileHolding` the times it strikes while still holding a note struck earlier, as when one hand plays two voices.
`restShare` is the share of the excerpt's length in which it sounds nothing, and `silentDownbeats` the full measures on whose downbeat it sounds nothing.
`endsOnChromatic` tells that its last notes include one from outside the key, and `endsOnLeadingNote` that the lowest of them is the key's leading note.
`stepwiseShare` is the share of its moves to a new pitch that go by step, and `commonestFigure` the most measures that play the same figure, moved to any pitch.
`leadingRest` is how long, as a share of a measure, it sounds nothing at the start; `startsOnTail` tells that it opens with the last note of the phrase before,
`endsOnPickup` that it ends with notes leading into the next phrase, and `endsMidRun` that it stops in the middle of a run.
`measurePrints` identify the music of each of its measures whatever its key.
-}
type alias HandFit =
    { span : Int
    , longestLeap : Int
    , notesPerMeasure : Float
    , legerLines : Int
    , isInUsualClef : Bool
    , distinctPitches : Int
    , repeatedMeasures : Int
    , busiestHalfNote : Int
    , shortestValue : Float
    , offBeatAlone : Float
    , movesWhileHolding : Int
    , restShare : Float
    , silentDownbeats : Int
    , endsOnChromatic : Bool
    , endsOnLeadingNote : Bool
    , stepwiseShare : Float
    , commonestFigure : Int
    , leadingRest : Float
    , startsOnTail : Bool
    , endsOnPickup : Bool
    , endsMidRun : Bool
    , measurePrints : List Int
    }


{-| The Initial level.
-}
first : Int
first =
    0


last : Int
last =
    8


{-| Every level, the Initial level first.
-}
all : List Int
all =
    List.range first last


{-| The name a level is shown by, such as "Initial" or "Level 3".
-}
name : Int -> String
name level =
    if level <= first then
        "Initial"

    else
        "Level " ++ String.fromInt level


{-| The bounds of a level; a number outside the levels is taken as the nearest level.
-}
bounds : Int -> Bounds
bounds level =
    Array.get (clamp first last level) boundsByLevel |> Maybe.withDefault (boundsAt last)


{-| The bounds of every level, worked out once, since fitting excerpts to levels asks for them many times.
-}
boundsByLevel : Array Bounds
boundsByLevel =
    Array.fromList (List.map boundsAt all)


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
    , maxPeakPerSecond = limitAt clamped peakLimits
    , maxPeakBothHandsPerSecond = limitAt clamped peakBothHandsLimits
    , shortestValue = shortestValueAt clamped
    , needsUsualClefs = clamped <= 3
    , needsPlainHands = clamped <= 3
    , needsVariedMelody = clamped <= 2
    , needsKeyNotePosition = clamped == first
    , tempoBand = tempoBandAt clamped
    , lookTimeSeconds = 30
    , timingToleranceBeats = toleranceAt clamped
    }


{-| Whether an excerpt with the given pattern ids and measurements fits a level.
Every pattern must be introduced at the level or below; an unknown id never fits.
Every hand that plays must keep within the level's limits, and one of them must carry a tune.
Up to Level 3 the excerpt must also be plain in the ways `Bounds.needsPlainHands` describes.
At the Initial level each hand must also keep between the key note and the fifth above it, so an excerpt whose key is not found does not fit.
At Level 2 and below an excerpt in 2/4 has four or eight measures and any other has four.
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
    List.member fit.measures (lengthsFor level fit.timeSignature given) && List.any (Measure.isSameTimeSignature fit.timeSignature) given.timeSignatures


{-| Whether music with the given pattern ids and measurements keeps to a level's bounds, whatever its length.
-}
fitsAsWritten : Int -> List String -> Fit -> Bool
fitsAsWritten level ids fit =
    let
        given =
            bounds level

        tempo =
            tempoFor level fit.tempoBpm
    in
    (fit.maxNotesPerHand <= given.maxNotesPerHand)
        && List.member fit.timeSignature given.timeSignatures
        && List.all (\mode -> List.member ( fit.fifths, mode ) given.keys) (modesOf fit)
        && List.all (isIntroducedBy level) ids
        && List.all (keepsWithin given tempo fit.timeSignature) fit.hands
        && (strikesPerSecond tempo fit.busiestHalfNote <= given.maxPeakBothHandsPerSecond)
        && (isPlain fit || not given.needsPlainHands)
        && (isVaried fit || not given.needsVariedMelody)
        && (isInKeyNotePosition fit || not given.needsKeyNotePosition)
        && List.any (carriesTune level fit.measures) fit.hands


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
        && (perSecond tempo timeSignature hand.notesPerMeasure <= given.maxNotesPerSecond)
        && (strikesPerSecond tempo hand.busiestHalfNote <= given.maxPeakPerSecond)
        && (hand.shortestValue >= given.shortestValue - 1.0e-6)
        && (hand.isInUsualClef || not given.needsUsualClefs)


{-| Turns a number of notes per measure into notes per second at a tempo in quarter notes a minute.
A tempo below 40 quarter notes a minute is taken as 40, since some files give none.
-}
perSecond : Int -> TimeSignature -> Float -> Float
perSecond tempo timeSignature perMeasure =
    let
        quarters =
            toFloat (timeSignature.beats * 4) / toFloat timeSignature.beatType
    in
    perMeasure * toFloat (max 40 tempo) / (quarters * 60)


{-| Turns the strikes within a half note's length into strikes per second at a tempo in quarter notes a minute, which is never taken as below 40.
-}
strikesPerSecond : Int -> Int -> Float
strikesPerSecond tempo strikes =
    toFloat strikes * toFloat (max 40 tempo) / 120


{-| Whether the hands, given right hand first, are plain enough for the first levels:
no hand plays two voices, the hands do not take turns off the beat, some hand sounds on the downbeat of all but one measure in four,
no hand ends on a note from outside the key, and the lowest hand does not end on the leading note unless the excerpt's end closes a phrase.
-}
isPlain : Fit -> Bool
isPlain { measures, hands, closure } =
    List.all (\hand -> hand.movesWhileHolding == 0 && not hand.endsOnChromatic) hands
        && (List.length hands < 2 || List.all (\hand -> hand.offBeatAlone <= mostOffBeatAlone) hands)
        && List.any (\hand -> hand.silentDownbeats <= max 1 (measures // 4)) hands
        && (closure >= leastPhraseClosure || not (List.any .endsOnLeadingNote (List.drop (List.length hands - 1) hands)))
        && List.all keepsToPhrase (melodyOf hands)


{-| Whether every hand keeps between one of the key notes and the fifth above it. An excerpt whose mode is not found has no key note.
-}
isInKeyNotePosition : Fit -> Bool
isInKeyNotePosition fit =
    case fit.mode of
        Just mode ->
            List.all (isInPositionFrom (Key.pitchClassOf (Key.fromSignature mode fit.fifths).tonic)) fit.ranges

        Nothing ->
            False


{-| Whether a range of MIDI numbers lies between a note of the given pitch class and the perfect fifth above it.
-}
isInPositionFrom : Int -> ( Int, Int ) -> Bool
isInPositionFrom keyNote ( low, high ) =
    high - (low - modBy 12 (low - keyNote)) <= 7


{-| Whether the hand starts and ends where a phrase does.
-}
keepsToPhrase : HandFit -> Bool
keepsToPhrase hand =
    (hand.leadingRest <= mostLeadingRest + 1.0e-6) && not hand.startsOnTail && not hand.endsOnPickup && not hand.endsMidRun


{-| The most rest, as a share of a measure, before the melody starts.
-}
mostLeadingRest : Float
mostLeadingRest =
    0.5


{-| Whether the hand carrying the melody plays some figure in no more than half of the measures.
-}
isVaried : Fit -> Bool
isVaried fit =
    List.all (\hand -> hand.commonestFigure * 2 <= fit.measures) (melodyOf fit.hands)


{-| The hand that carries the melody, given the hands that play, the right hand first.
-}
melodyOf : List HandFit -> List HandFit
melodyOf hands =
    case hands of
        [ right, left ] ->
            if Melody.melodyHand right left == LeftHand then
                [ left ]

            else
                [ right ]

        _ ->
            hands


{-| Beyond this share of a hand's strikes falling off the beat while the other hand is silent, the hands take turns rather than play together.
-}
mostOffBeatAlone : Float
mostOffBeatAlone =
    0.5


{-| An excerpt with at least this closure ends where a phrase can end: on a long note or a rest, at a double bar, or where the signature changes.
-}
leastPhraseClosure : Float
leastPhraseClosure =
    0.3


{-| Whether a hand's part, over the given number of measures, has enough notes and different pitches, and few enough repeated measures,
to be read as a tune rather than as an accompanying figure, a drone, or a few held notes, and sounds for most of the excerpt.
One measure in four may repeat an earlier one.
-}
carriesTune : Int -> Int -> HandFit -> Bool
carriesTune level measures hand =
    (hand.distinctPitches >= fewestPitchesInTune level)
        && (hand.restShare <= mostRestInTune)
        && (hand.notesPerMeasure >= fewestNotesPerMeasureInTune)
        && (hand.repeatedMeasures <= max 1 (measures // 4))


{-| The fewest different pitches a tune plays at a level. At the Initial level, where a hand keeps to the first five notes of the key, three are enough.
-}
fewestPitchesInTune : Int -> Int
fewestPitchesInTune level =
    if level == first then
        3

    else
        4


mostRestInTune : Float
mostRestInTune =
    0.25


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
    case clamp first last level of
        0 ->
            "Four short measures, one hand at a time, in C major or D minor, with the hand on the first five notes of the key."

        1 ->
            "Adds 3/4 time, G and F major, A minor, dotted half notes, and any five-finger position."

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

    else if Measure.isSameTimeSignature timeSignature { beats = 2, beatType = 4 } then
        [ 4, 8 ]

    else
        [ 4 ]


{-| Gathers what the first levels add, up to and including the given level.
-}
upTo : Int -> List (List a) -> List a
upTo level added =
    List.concat (List.take (level + 1) added)


lengthsAt : Int -> List Int
lengthsAt level =
    case level of
        0 ->
            [ 4, 8 ]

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
    [ [ time 2 4, time 4 4 ]
    , [ time 3 4 ]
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
    List.drop (clamp first last level) keysAdded |> List.head |> Maybe.withDefault []


{-| Each level's new keys: C, D minor; then G, F, A minor; then D, E minor, G minor; then A, B flat, E flat, B minor;
then E, A flat, F sharp minor, C minor; then C sharp minor, F minor; then B, D flat.
-}
keysAdded : List (List ( Int, Mode ))
keysAdded =
    [ [ ( 0, Major ), ( -1, Minor ) ]
    , [ ( 1, Major ), ( -1, Major ), ( 0, Minor ) ]
    , [ ( 2, Major ), ( 1, Minor ), ( -2, Minor ) ]
    , [ ( 3, Major ), ( -2, Major ), ( -3, Major ), ( 2, Minor ) ]
    , []
    , [ ( 4, Major ), ( -4, Major ), ( 3, Minor ), ( -3, Minor ) ]
    , [ ( 4, Minor ), ( -4, Minor ) ]
    , []
    , [ ( 5, Major ), ( -5, Major ) ]
    ]


{-| A level's limit, from the limits of the Initial level and Levels 1 to 8 in order.
-}
limitAt : Int -> List number -> number
limitAt level limits =
    List.drop level limits |> List.head |> Maybe.withDefault 0


{-| The widest range of one hand, in semitones. Level 2 and below keep to a five-finger position.
-}
spanLimits : List Int
spanLimits =
    [ 7, 7, 7, 12, 17, 18, 22, 26, 31 ]


{-| The largest leap in one hand, in semitones.
-}
leapLimits : List Int
leapLimits =
    [ 7, 7, 7, 12, 14, 15, 17, 19, 24 ]


legerLineLimits : List Int
legerLineLimits =
    [ 0, 0, 0, 2, 2, 3, 3, 4, 5 ]


{-| The most notes one hand strikes each second.
-}
speedLimits : List Float
speedLimits =
    [ 3, 3, 3.5, 4.5, 5.5, 6.5, 7.5, 9, 11 ]


{-| The most times one hand strikes each second in the busiest stretch of a half note's length.
-}
peakLimits : List Float
peakLimits =
    [ 4, 4, 4.5, 5, 7, 8.5, 10, 12, 14 ]


{-| The most strikes of both hands together each second in the busiest stretch of a half note's length.
-}
peakBothHandsLimits : List Float
peakBothHandsLimits =
    [ 4.5, 4.5, 5, 5.5, 10, 13, 16, 20, 24 ]


{-| The shortest note value allowed, in whole notes, which is the shortest that the level's patterns introduce:
eighth notes at Level 2 and below, sixteenth notes from Level 3, and thirty-second notes at Level 8.
-}
shortestValueAt : Int -> Float
shortestValueAt level =
    if level < 3 then
        0.125

    else if level < 8 then
        0.0625

    else
        0.03125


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
        0 ->
            ( 60, 72 )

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
        0 ->
            0.5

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
