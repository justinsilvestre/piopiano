module SightReading.PieceGradeTable exposing (Entry, Reason(..), beyond, demands, entries, ofCandidate, ofPattern, reasonFromId, reasonId)

{-| The grade each pattern and measurement counts for in pieces, following what ABRSM and Henle repertoire at each grade typically contains.

Learning a piece is much easier than reading it at sight, so most patterns count for a lower grade in pieces than the sight-reading level that introduces them.
Each entry whose grade differs from that level gives the reason.

-}

import Dict exposing (Dict)
import Score.Measure exposing (TimeSignature)
import SightReading.Analysis exposing (Candidate)
import SightReading.Pattern as Pattern


{-| The grade that stands for "beyond Grade 8".
-}
beyond : Int
beyond =
    9


{-| What can make a passage count for a higher grade: one of its patterns, or one of its measurements.
-}
type Reason
    = PatternReason String
    | FastNotes
    | WideLeaps
    | LargeChords
    | ManySharpsOrFlats
    | UnusualTimeSignature


{-| A candidate's grade: the highest grade its patterns and measurements count for,
and one more when at least three of them reach that grade, since a passage that combines several demands of its grade is harder than one that has only one.
-}
ofCandidate : Candidate -> Int
ofCandidate candidate =
    let
        grades =
            List.map Tuple.second (demands candidate)

        highest =
            List.maximum grades |> Maybe.withDefault 1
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
        :: List.filterMap identity
            [ Maybe.map (Tuple.pair ManySharpsOrFlats) (ofUnlistedKey candidate.fifths)
            , Maybe.map (Tuple.pair UnusualTimeSignature) (ofUnlistedTime candidate.timeSignature)
            ]
        ++ List.map (\id -> ( PatternReason id, ofPattern id )) candidate.patternIds


{-| A reason as stored: a pattern's id, or the name of a measurement.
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

        ManySharpsOrFlats ->
            "many-sharps-or-flats"

        UnusualTimeSignature ->
            "unusual-time-signature"


reasonFromId : String -> Reason
reasonFromId id =
    case id of
        "fast-notes" ->
            FastNotes

        "wide-leaps" ->
            WideLeaps

        "large-chords" ->
            LargeChords

        "many-sharps-or-flats" ->
            ManySharpsOrFlats

        "unusual-time-signature" ->
            UnusualTimeSignature

        _ ->
            PatternReason id


{-| The grade a pattern counts for in pieces; an unknown pattern counts as beyond the grades.
-}
ofPattern : String -> Int
ofPattern id =
    Dict.get id gradesById |> Maybe.withDefault beyond


gradesById : Dict String Int
gradesById =
    Dict.fromList (List.map (\entry -> ( entry.patternId, entry.grade )) entries)


{-| A key signature with more sharps or flats than the catalog's key patterns cover: six counts for Grade 7, and seven for Grade 8.
-}
ofUnlistedKey : Int -> Maybe Int
ofUnlistedKey fifths =
    case Pattern.keySignaturePatternId fifths of
        Just _ ->
            Nothing

        Nothing ->
            Just (min beyond (abs fifths + 1))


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


{-| The most notes one hand strikes together. Three-note chords are common from Grade 2;
four notes in one hand, such as octaves filled in, from Grade 3; and five or more belong to advanced pieces.
-}
ofChordSize : Int -> Int
ofChordSize notes =
    gradeWithin [ 2, 3, 4, 4, 5, 6 ] notes


{-| How many notes the candidate strikes each second at its written tempo, in both hands.
A written tempo is taken as at least 40 and at most 160 quarter notes a minute, since some files give no tempo or one far from the music's.
Up to 6 notes a second counts for Grade 1, and each 2 more for a grade more, beyond Grade 8 above 20.
-}
ofSpeed : Candidate -> Int
ofSpeed candidate =
    let
        quarters =
            toFloat (candidate.timeSignature.beats * 4) / toFloat candidate.timeSignature.beatType

        secondsPerMeasure =
            quarters * 60 / toFloat (clamp 40 160 candidate.tempoBpm)
    in
    gradeWithin [ 6, 8, 10, 12, 14, 16, 18, 20 ] (candidate.segment.notesPerMeasure / secondsPerMeasure)


{-| The largest leap in one hand, in semitones. Leaps up to an octave are common from Grade 1;
wider ones, such as the bass-to-chord leaps of a waltz or a nocturne, count for higher grades the wider they are.
-}
ofLeap : Int -> Int
ofLeap semitones =
    gradeWithin [ 12, 16, 19, 22, 26, 30 ] semitones


{-| The first grade whose limit the value keeps within, given the limits of Grades 1, 2, and so on; above the last limit, the next grade.
-}
gradeWithin : List number -> number -> Int
gradeWithin limits value =
    List.length (List.filter (\limit -> value > limit) limits) + 1



-- THE TABLE


{-| A pattern's grade in pieces, with the reason when it differs from the sight-reading level that introduces the pattern.
-}
type alias Entry =
    { patternId : String
    , grade : Int
    , reason : String
    }


entries : List Entry
entries =
    asAtLevel
        ++ [ { patternId = "key-two-sharps", grade = 2, reason = "" }
           , { patternId = "key-two-flats", grade = 2, reason = "" }
           , { patternId = "whole-notes", grade = 1, reason = playedInFirstPieces }
           , { patternId = "dotted-quarter-eighth", grade = 1, reason = playedInFirstPieces }
           , { patternId = "ties", grade = 1, reason = playedInFirstPieces }
           , { patternId = "hands-together", grade = 1, reason = "Pieces at Grade 1 are already written for both hands together." }
           , { patternId = "key-three-sharps", grade = 3, reason = "" }
           , { patternId = "key-three-flats", grade = 3, reason = "" }
           , { patternId = "time-3-8", grade = 1, reason = compoundTime }
           , { patternId = "dotted-eighth-sixteenth", grade = 2, reason = shortGroups }
           , { patternId = "sixteenth-notes", grade = 2, reason = shortGroups }
           , { patternId = "eighth-rests", grade = 1, reason = playedInFirstPieces }
           , { patternId = "two-note-chords", grade = 1, reason = "Two-note chords, such as the left hand's intervals, are common in Grade 1 pieces." }
           , { patternId = "outside-five-finger-position", grade = 1, reason = "Grade 1 pieces already move the hand beyond one position." }
           , { patternId = "leaps-beyond-a-fifth", grade = 1, reason = "Leaps up to an octave are common in Grade 1 pieces; wider ones count through the size of the leap." }
           , { patternId = "leger-lines", grade = 1, reason = playedInFirstPieces }
           , { patternId = "pickup", grade = 1, reason = playedInFirstPieces }
           , { patternId = "chromatic-notes", grade = 2, reason = "Chromatic passing notes appear in Grade 2 pieces." }
           , { patternId = "fermata", grade = 1, reason = playedInFirstPieces }
           , { patternId = "tenuto", grade = 1, reason = playedInFirstPieces }
           , { patternId = "time-6-8", grade = 1, reason = compoundTime }
           , { patternId = "four-part-chords", grade = 2, reason = "Four notes shared between the hands appear in Grade 2 pieces." }
           , { patternId = "syncopation", grade = 2, reason = "Simple syncopations appear in Grade 2 pieces." }
           , { patternId = "key-four-sharps", grade = 5, reason = "" }
           , { patternId = "key-four-flats", grade = 5, reason = "" }
           , { patternId = "triplets", grade = 3, reason = "Triplets appear in Grade 3 pieces." }
           , { patternId = "clef-changes", grade = 2, reason = "A hand moving into the other clef is common in Grade 2 pieces." }
           , { patternId = "double-notes", grade = 5, reason = "Running thirds and sixths in one hand appear from about Grade 5." }
           , { patternId = "time-9-8", grade = 3, reason = "9/8 is compound time like 6/8, with one more beat; it appears in Grade 3 pieces." }
           , { patternId = "time-5-8", grade = 5, reason = irregularTime }
           , { patternId = "time-5-4", grade = 4, reason = irregularTime }
           , { patternId = "tempo-changes", grade = 1, reason = "Ritardandos and returns to the first tempo are common in Grade 1 pieces." }
           , { patternId = "octave-sign", grade = 4, reason = "Octave signs appear in pieces that use the whole keyboard, from about Grade 4." }
           , { patternId = "time-7-8", grade = 6, reason = irregularTime }
           , { patternId = "time-7-4", grade = 5, reason = irregularTime }
           , { patternId = "three-part-chords", grade = 2, reason = "Three-note chords, as in the left hand of The Happy Farmer, are common in Grade 2 and 3 pieces; sight-reading leaves them to the last level only because they are slow to read." }
           , { patternId = "spread-chords", grade = 3, reason = "Spread chords appear in Grade 3 pieces." }
           , { patternId = "ornaments", grade = 2, reason = "Simple trills, mordents, and grace notes are common in Baroque and Classical pieces from Grade 2." }
           , { patternId = "key-five-sharps", grade = 6, reason = "Keys with five sharps or flats belong mainly to advanced pieces." }
           , { patternId = "key-five-flats", grade = 6, reason = "Keys with five sharps or flats belong mainly to advanced pieces." }
           , { patternId = "time-12-8", grade = 3, reason = "12/8 is compound time like 6/8, with twice the beats; it appears in Grade 3 pieces." }
           , { patternId = "thirty-second-notes", grade = 3, reason = "Thirty-second notes appear in slow movements from about Grade 3; fast runs count through the number of notes a second." }
           ]


{-| The patterns of the Initial level and Level 1, which count for Grade 1 in pieces as in sight-reading.
-}
asAtLevel : List Entry
asAtLevel =
    List.map (\pattern -> { patternId = pattern.id, grade = 1, reason = "" }) (Pattern.forLevel 0 ++ Pattern.forLevel 1)


playedInFirstPieces : String
playedInFirstPieces =
    "Common in Grade 1 pieces, which ask more than the first sight-reading level."


compoundTime : String
compoundTime =
    "Grade 1 pieces are often in compound time, as jigs and lullabies in 6/8 are."


shortGroups : String
shortGroups =
    "Grade 2 pieces use sixteenth notes in short groups; fast runs count through the number of notes a second."


irregularTime : String
irregularTime =
    "Five- and seven-beat measures are rare in early pieces, and appear mainly in twentieth-century ones."
