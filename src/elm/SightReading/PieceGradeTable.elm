module SightReading.PieceGradeTable exposing (Entry, Reason(..), Source(..), beyond, demands, entries, ofCandidate, ofKey, ofPattern, reasonFromId, reasonId, sourceOf)

{-| The grade each pattern and measurement counts for in pieces, from Initial (0) to Grade 8, following what ABRSM and Henle repertoire at each grade typically contains.

Learning a piece is much easier than reading it at sight, so many patterns count for a lower grade in pieces than the sight-reading level that introduces them.
Each entry records its source, and gives the reason wherever its grade differs from that level.

-}

import Dict exposing (Dict)
import Score.KeySignature exposing (Mode(..))
import Score.Measure exposing (TimeSignature)
import SightReading.Analysis exposing (Candidate)
import SightReading.Pattern as Pattern


{-| The grade that stands for "beyond Grade 8".
-}
beyond : Int
beyond =
    9


{-| What can make a passage count for a higher grade: one of its patterns, its key, or one of its measurements.
A key is a key signature and a mode, major or minor.
-}
type Reason
    = PatternReason String
    | FastNotes
    | WideLeaps
    | LargeChords
    | InKey ( Int, Mode )
    | UnusualTimeSignature
    | IrregularTuplets


{-| A candidate's grade: the highest grade its patterns and measurements count for,
and one more when at least three of them reach that grade, since a passage that combines several demands of its grade is harder than one that has only one.
The extra grade is not given at Initial or Grade 1, since almost every passage meets several of the measurements and common patterns of these grades at once.
-}
ofCandidate : Candidate -> Int
ofCandidate candidate =
    let
        grades =
            List.map Tuple.second (demands candidate)

        highest =
            List.maximum grades |> Maybe.withDefault 0
    in
    if highest >= 2 && List.length (List.filter ((==) highest) grades) >= 3 then
        min beyond (highest + 1)

    else
        highest


{-| Everything about a candidate that counts for a grade, each with the grade it counts for.
-}
demands : Candidate -> List ( Reason, Int )
demands candidate =
    ( LargeChords, ofChordSize (max candidate.maxNotesRight candidate.maxNotesLeft) )
        :: ( FastNotes, ofSpeed candidate )
        :: ( WideLeaps, ofLeap candidate.segment.longestLeap )
        :: ( IrregularTuplets, ofIrregularTuplet candidate.longestIrregularTuplet )
        :: Tuple.mapFirst InKey (ofKey candidate.fifths (Maybe.map .mode candidate.key))
        :: List.filterMap identity [ Maybe.map (Tuple.pair UnusualTimeSignature) (ofUnlistedTime candidate.timeSignature) ]
        ++ List.map (\id -> ( PatternReason id, ofPattern id )) (List.filter (\id -> Pattern.keyOfPattern id == Nothing) candidate.patternIds)


{-| A reason as stored: a pattern's id, the name of a measurement, or a key as `key:` followed by its key signature and mode, as in `key:-3:minor`.
-}
reasonId : Reason -> String
reasonId reason =
    case reason of
        PatternReason id ->
            id

        FastNotes ->
            "fast-notes"

        WideLeaps ->
            "wide-leaps"

        LargeChords ->
            "large-chords"

        InKey ( fifths, mode ) ->
            "key:" ++ String.fromInt fifths ++ ":" ++ modeId mode

        UnusualTimeSignature ->
            "unusual-time-signature"

        IrregularTuplets ->
            "irregular-tuplets"


modeId : Mode -> String
modeId mode =
    if mode == Minor then
        "minor"

    else
        "major"


{-| Reads a stored reason. An id that names no measurement or key is taken as a pattern's id.
-}
reasonFromId : String -> Reason
reasonFromId id =
    case ( id, String.split ":" id ) of
        ( "fast-notes", _ ) ->
            FastNotes

        ( "wide-leaps", _ ) ->
            WideLeaps

        ( "large-chords", _ ) ->
            LargeChords

        ( "unusual-time-signature", _ ) ->
            UnusualTimeSignature

        ( "irregular-tuplets", _ ) ->
            IrregularTuplets

        ( _, [ "key", fifths, "minor" ] ) ->
            keyReason id fifths Minor

        ( _, [ "key", fifths, "major" ] ) ->
            keyReason id fifths Major

        _ ->
            PatternReason id


keyReason : String -> String -> Mode -> Reason
keyReason id fifths mode =
    String.toInt fifths |> Maybe.map (\each -> InKey ( each, mode )) |> Maybe.withDefault (PatternReason id)


{-| The grade a pattern counts for in pieces; an unknown pattern counts as beyond the grades.
-}
ofPattern : String -> Int
ofPattern id =
    Dict.get id gradesById |> Maybe.withDefault beyond


gradesById : Dict String Int
gradesById =
    Dict.fromList (List.map (\entry -> ( entry.patternId, entry.grade )) entries)


{-| The key a key signature is read in, and the grade it counts for: the grade whose ABRSM scale requirements first ask for the key, since by then a learner has it under the fingers.
A key spelled otherwise than in the requirements, such as G-flat major, counts as the key that sounds the same, F-sharp major.
When the mode is not known, the signature is read in whichever of its two keys counts for the lower grade.
A key the requirements never ask for, which has seven sharps or flats, counts for the last grade that asks for new keys, Grade 5.
-}
ofKey : Int -> Maybe Mode -> ( ( Int, Mode ), Int )
ofKey fifths mode =
    List.map (\each -> ( ( fifths, each ), gradeOfKey fifths each )) (modesToRead mode)
        |> List.sortBy Tuple.second
        |> List.head
        |> Maybe.withDefault ( ( fifths, Major ), lastKeyGrade )


modesToRead : Maybe Mode -> List Mode
modesToRead mode =
    case mode of
        Just Major ->
            [ Major ]

        Just Ionian ->
            [ Major ]

        Just Minor ->
            [ Minor ]

        Just Aeolian ->
            [ Minor ]

        _ ->
            [ Major, Minor ]


gradeOfKey : Int -> Mode -> Int
gradeOfKey fifths mode =
    keysByScaleGrade
        |> List.filter (\( _, keys ) -> List.any (\( listed, listedMode ) -> listedMode == mode && modBy 12 (listed - fifths) == 0) keys)
        |> List.head
        |> Maybe.map Tuple.first
        |> Maybe.withDefault lastKeyGrade


lastKeyGrade : Int
lastKeyGrade =
    5


{-| The keys whose scales each grade's ABRSM scale requirements first ask for, as key signatures with their mode:
C and D minor; G, F, and A minor; D, A, E minor, and G minor; B flat, E flat, E, B minor, and C minor;
B, F sharp, A flat, F-sharp minor, and F minor; D flat, C-sharp minor, G-sharp minor, E-flat minor, and B-flat minor.
-}
keysByScaleGrade : List ( Int, List ( Int, Mode ) )
keysByScaleGrade =
    [ ( 0, [ ( 0, Major ), ( -1, Minor ) ] )
    , ( 1, [ ( 1, Major ), ( -1, Major ), ( 0, Minor ) ] )
    , ( 2, [ ( 2, Major ), ( 3, Major ), ( 1, Minor ), ( -2, Minor ) ] )
    , ( 3, [ ( -2, Major ), ( -3, Major ), ( 4, Major ), ( 2, Minor ), ( -3, Minor ) ] )
    , ( 4, [ ( 5, Major ), ( 6, Major ), ( -4, Major ), ( 3, Minor ), ( -4, Minor ) ] )
    , ( 5, [ ( -5, Major ), ( 4, Minor ), ( 5, Minor ), ( -6, Minor ), ( -5, Minor ) ] )
    ]


{-| A time signature the catalog has no pattern for. Two, three, four, or six beats, as in 2/2, 3/2, or 6/4, are as common as 4/4 in early pieces; other numbers of beats count like five beats.
-}
ofUnlistedTime : TimeSignature -> Maybe Int
ofUnlistedTime timeSignature =
    if Dict.member (timeSignatureId timeSignature) gradesById then
        Nothing

    else if List.member timeSignature.beats [ 2, 3, 4, 6 ] then
        Just 1

    else
        Just 5


timeSignatureId : TimeSignature -> String
timeSignatureId { beats, beatType } =
    "time-" ++ String.fromInt beats ++ "-" ++ String.fromInt beatType


{-| The most notes one hand strikes together. Single notes count for Initial and two-note chords for Grade 1;
three-note chords are common from Grade 2; four notes in one hand, such as octaves filled in, from Grade 3; and five or more belong to advanced pieces.
-}
ofChordSize : Int -> Int
ofChordSize notes =
    gradeWithin [ 1, 2, 3, 4, 4, 5, 6 ] notes


{-| How many notes the candidate strikes each second at its written tempo, in both hands.
A written tempo is taken as at least 40 and at most 160 quarter notes a minute, since some files give no tempo or one far from the music's.
Up to 5 notes a second counts for Initial, as in a melody of eighth notes over a bass of quarter notes at a moderate tempo, up to 6 for Grade 1, and each 2 more for a grade more, beyond Grade 8 above 20.
-}
ofSpeed : Candidate -> Int
ofSpeed candidate =
    let
        quarters =
            toFloat (candidate.timeSignature.beats * 4) / toFloat candidate.timeSignature.beatType

        secondsPerMeasure =
            quarters * 60 / toFloat (clamp 40 160 candidate.tempoBpm)
    in
    gradeWithin [ 5, 6, 8, 10, 12, 14, 16, 18, 20 ] (candidate.segment.notesPerMeasure / secondsPerMeasure)


{-| The largest leap in one hand, in semitones. Leaps up to a fifth count for Initial, whose pieces keep each hand in one five-finger position;
leaps up to an octave are common from Grade 1; wider ones, such as the bass-to-chord leaps of a waltz or a nocturne, count for higher grades the wider they are.
-}
ofLeap : Int -> Int
ofLeap semitones =
    gradeWithin [ 7, 12, 16, 19, 22, 26, 30 ] semitones


{-| The most notes in one tuplet whose notes do not divide evenly among the beats it spans, such as eleven eighth notes over three quarter-note beats.
Groups of ten or more, which are played freely against the beat, appear in Romantic pieces such as Chopin's nocturnes, which are graded from about Grade 7.
Shorter ones, such as seven notes over three beats, count only through the number of notes a second.
-}
ofIrregularTuplet : Int -> Int
ofIrregularTuplet notes =
    if notes >= 10 then
        7

    else
        0


{-| The first grade whose limit the value keeps within, given the limits of Initial, Grade 1, and so on; above the last limit, the next grade.
-}
gradeWithin : List number -> number -> Int
gradeWithin limits value =
    List.length (List.filter (\limit -> value > limit) limits)



-- THE TABLE


{-| A pattern's grade in pieces, where that grade comes from, and the reason when it differs from the sight-reading level that introduces the pattern.
-}
type alias Entry =
    { patternId : String
    , grade : Int
    , source : Source
    , reason : String
    }


{-| Where a grade in pieces comes from: ABRSM's sight-reading parameters, ABRSM's scale requirements,
or the app's own judgment, which is checked only against the reference pieces as a whole.
-}
type Source
    = SightReadingParameters
    | ScaleRequirements
    | OwnJudgment


{-| Where the grade a reason counts for comes from. A key's grade comes from the scale requirements, and every measurement's from the app's own judgment.
-}
sourceOf : Reason -> Source
sourceOf reason =
    case reason of
        PatternReason id ->
            List.filter (\entry -> entry.patternId == id) entries |> List.head |> Maybe.map .source |> Maybe.withDefault OwnJudgment

        InKey _ ->
            ScaleRequirements

        _ ->
            OwnJudgment


entries : List Entry
entries =
    initialLevel
        ++ [ judged "time-3-4" 0 inInitialPieces
           , judged "dotted-half-notes" 0 inInitialPieces
           , judged "eighth-note-runs" 0 inInitialPieces
           , judged "half-rests" 0 inInitialPieces
           , judged "quarter-rests" 0 inInitialPieces
           , { patternId = "accidentals", grade = 1, source = SightReadingParameters, reason = "" }
           , judged "accents" 0 inInitialPieces
           , judged "whole-notes" 0 inInitialPieces
           , judged "dotted-quarter-eighth" 1 inFirstPieces
           , judged "ties" 0 inInitialPieces
           , judged "hands-together" 0 "Initial Grade pieces are already played hands together, while Initial sight-reading is for one hand at a time."
           , judged "time-3-8" 1 compoundTime
           , judged "dotted-eighth-sixteenth" 2 shortGroups
           , judged "sixteenth-notes" 2 shortGroups
           , judged "eighth-rests" 1 inFirstPieces
           , judged "two-note-chords" 1 "Two-note chords, such as the left hand's intervals, are common in Grade 1 pieces."
           , judged "outside-five-finger-position" 1 "Initial Grade pieces keep each hand in one five-finger position, and Grade 1 pieces already move it."
           , judged "leaps-beyond-a-fifth" 1 "Leaps up to an octave are common in Grade 1 pieces; wider ones count through the size of the leap."
           , judged "leger-lines" 0 "Initial Grade pieces often play around middle C, which is written on a leger line."
           , judged "pickup" 1 inFirstPieces
           , judged "chromatic-notes" 2 "Chromatic passing notes appear in Grade 2 pieces."
           , judged "fermata" 0 inInitialPieces
           , judged "tenuto" 0 inInitialPieces
           , judged "time-6-8" 1 compoundTime
           , judged "four-part-chords" 2 "Four notes shared between the hands appear in Grade 2 pieces."
           , judged "syncopation" 2 "Simple syncopations appear in Grade 2 pieces."
           , judged "triplets" 3 "Triplets appear in Grade 3 pieces."
           , judged "clef-changes" 2 "A hand moving into the other clef is common in Grade 2 pieces."
           , judged "time-9-8" 3 "9/8 is compound time like 6/8, with one more beat; it appears in Grade 3 pieces."
           , judged "time-5-8" 5 irregularTime
           , judged "time-5-4" 4 irregularTime
           , judged "tempo-changes" 0 "Slowing at the end and returns to the first tempo are common in Initial Grade pieces."
           , judged "octave-sign" 4 "Octave signs appear in pieces that use the whole keyboard, from about Grade 4."
           , judged "time-7-8" 6 irregularTime
           , judged "time-7-4" 5 irregularTime
           , judged "double-notes" 5 "Running thirds and sixths in one hand appear in pieces from about Grade 5, before the scale requirements ask for scales in thirds at Grade 7."
           , judged "three-part-chords" 2 "Three-note chords, as in the left hand of The Happy Farmer, are common in Grade 2 and 3 pieces; sight-reading leaves them to the last level only because they are slow to read."
           , judged "spread-chords" 3 "Spread chords appear in Grade 3 pieces."
           , judged "ornaments" 2 "Simple trills, mordents, and grace notes are common in Baroque and Classical pieces from Grade 2."
           , judged "time-12-8" 3 "12/8 is compound time like 6/8, with twice the beats; it appears in Grade 3 pieces."
           , judged "thirty-second-notes" 3 "Thirty-second notes appear in slow movements from about Grade 3; fast runs count through the number of notes a second."
           ]


{-| The patterns of the Initial sight-reading level, which count for Initial in pieces as in sight-reading.
Key patterns have no entry, since a key counts for a grade through `ofKey`.
-}
initialLevel : List Entry
initialLevel =
    List.filter (\pattern -> Pattern.keyOfPattern pattern.id == Nothing) (Pattern.forLevel 0)
        |> List.map (\pattern -> { patternId = pattern.id, grade = 0, source = SightReadingParameters, reason = "" })


judged : String -> Int -> String -> Entry
judged patternId grade reason =
    { patternId = patternId, grade = grade, source = OwnJudgment, reason = reason }


inInitialPieces : String
inInitialPieces =
    "Common in Initial Grade pieces, which ask more than the Initial sight-reading level."


inFirstPieces : String
inFirstPieces =
    "Common in Grade 1 pieces, which ask more than the first sight-reading levels."


compoundTime : String
compoundTime =
    "Grade 1 pieces are often in compound time, as jigs and lullabies in 6/8 are."


shortGroups : String
shortGroups =
    "Grade 2 pieces use sixteenth notes in short groups; fast runs count through the number of notes a second."


irregularTime : String
irregularTime =
    "Five- and seven-beat measures are rare in early pieces, and appear mainly in twentieth-century ones."
