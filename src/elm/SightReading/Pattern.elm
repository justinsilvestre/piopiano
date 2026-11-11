module SightReading.Pattern exposing (Detector(..), Kind(..), NoteRef, Pattern, byId, catalog, covers, detectorFor, forLevel, keySignaturePatternId, omittedAt, practicedAt, present)

{-| The patterns of notation that sight-reading exercises are chosen by, such as a dotted quarter note or a key with two sharps,
and the notes each one covers in an excerpt.
-}

import Dict exposing (Dict)
import List.Extra
import Score.Key exposing (Key)
import Score.KeyFinding as KeyFinding
import Score.Notation exposing (Articulation(..), NoteValue(..))
import Score.Step exposing (Rest, Step)
import SightReading.Detect as Detect
import SightReading.DetectDoubleNotes as DetectDoubleNotes
import SightReading.DetectEighthRuns as DetectEighthRuns
import SightReading.DetectPitch as DetectPitch
import SightReading.DetectRhythm as DetectRhythm
import SightReading.DetectTexture as DetectTexture
import SightReading.DetectTiming as DetectTiming


{-| A pattern of the catalog. `id` is stable and never renamed once shipped.
`level` is the level that introduces the pattern, from 0 for the Initial level to 8.
`name` and `explanation` are shown to learners.
`ownJudgment` marks the patterns whose level the app chooses itself rather than taking it from ABRSM's sight-reading parameters.
-}
type alias Pattern =
    { id : String
    , level : Int
    , kind : Kind
    , name : String
    , explanation : String
    , ownJudgment : Bool
    }


type Kind
    = Keys
    | TimeAndRhythm
    | Hands
    | Chords
    | Range


{-| A note of an excerpt, named by the index of its step and its MIDI number.
-}
type alias NoteRef =
    Detect.NoteRef


{-| The notes a pattern covers in an excerpt, in step order; empty when the pattern is absent or its id is unknown.
-}
covers : String -> List Step -> List NoteRef
covers id steps =
    case detectorFor id of
        EachStruck isCovered ->
            Detect.unique (Detect.struckWhere isCovered steps)

        EachStruckInKey isCovered ->
            Detect.unique (Detect.struckWhere (isCovered (KeyFinding.ofSteps steps)) steps)

        AfterRests isCounted ->
            DetectRhythm.rests isCounted steps

        DottedPair long short ->
            DetectRhythm.dottedPair long short steps

        Notes detect ->
            Detect.unique (detect steps)


{-| How a pattern is found: by a test on each struck note, by the notes after some rests, by a dotted note and a shorter one after it, or by looking at the excerpt as a whole.
Testing each note lets `present` list the struck notes once for all such patterns.
-}
type Detector
    = EachStruck (Detect.Struck -> Bool)
    | EachStruckInKey (Maybe Key -> Detect.Struck -> Bool)
    | AfterRests (Rest -> Bool)
    | DottedPair NoteValue NoteValue
    | Notes (List Step -> List NoteRef)


{-| The id of the pattern for a key signature with the given number of sharps (positive) or flats (negative), if the catalog has one.
-}
keySignaturePatternId : Int -> Maybe String
keySignaturePatternId fifths =
    List.Extra.find (\( count, _ ) -> count == fifths) keySignaturePatternIds |> Maybe.map Tuple.second


detectorFor : String -> Detector
detectorFor id =
    case List.Extra.find (\( _, keyId ) -> keyId == id) keySignaturePatternIds of
        Just ( fifths, _ ) ->
            EachStruck (DetectRhythm.isInKeySignature fifths)

        Nothing ->
            otherDetectorFor id


otherDetectorFor : String -> Detector
otherDetectorFor id =
    case id of
        "time-4-4" ->
            EachStruck (DetectRhythm.isInTime 4 4)

        "time-3-4" ->
            EachStruck (DetectRhythm.isInTime 3 4)

        "time-2-4" ->
            EachStruck (DetectRhythm.isInTime 2 4)

        "time-3-8" ->
            EachStruck (DetectRhythm.isInTime 3 8)

        "time-6-8" ->
            EachStruck (DetectRhythm.isInTime 6 8)

        "time-9-8" ->
            EachStruck (DetectRhythm.isInTime 9 8)

        "time-5-8" ->
            EachStruck (DetectRhythm.isInTime 5 8)

        "time-5-4" ->
            EachStruck (DetectRhythm.isInTime 5 4)

        "time-7-8" ->
            EachStruck (DetectRhythm.isInTime 7 8)

        "time-7-4" ->
            EachStruck (DetectRhythm.isInTime 7 4)

        "time-12-8" ->
            EachStruck (DetectRhythm.isInTime 12 8)

        "whole-notes" ->
            EachStruck (DetectRhythm.hasValue Whole 0)

        "half-notes" ->
            EachStruck (DetectRhythm.hasValue Half 0)

        "dotted-half-notes" ->
            EachStruck (DetectRhythm.hasValue Half 1)

        "quarter-notes" ->
            EachStruck (DetectRhythm.hasValue Quarter 0)

        "eighth-notes" ->
            Notes DetectEighthRuns.inPairs

        "eighth-note-runs" ->
            Notes DetectEighthRuns.inFours

        "sixteenth-notes" ->
            EachStruck (DetectRhythm.hasValue Sixteenth 0)

        "thirty-second-notes" ->
            EachStruck (\each -> DetectRhythm.hasValue ThirtySecond 0 each || DetectRhythm.hasValue ThirtySecond 1 each)

        "dotted-quarter-eighth" ->
            DottedPair Quarter Eighth

        "dotted-eighth-sixteenth" ->
            DottedPair Eighth Sixteenth

        "ties" ->
            Notes DetectRhythm.tied

        "triplets" ->
            EachStruck DetectRhythm.isInTriplet

        "whole-measure-rests" ->
            AfterRests .wholeMeasure

        "half-rests" ->
            AfterRests (\rest -> rest.value == Half && not rest.wholeMeasure)

        "quarter-rests" ->
            AfterRests (\rest -> rest.value == Quarter && not rest.wholeMeasure)

        "eighth-rests" ->
            AfterRests (\rest -> rest.value == Eighth && not rest.wholeMeasure)

        "staccato" ->
            EachStruck (DetectRhythm.hasArticulation Staccato)

        "accents" ->
            EachStruck (DetectRhythm.hasArticulation Accent)

        "fermata" ->
            EachStruck (DetectRhythm.hasArticulation Fermata)

        "tenuto" ->
            EachStruck (DetectRhythm.hasArticulation Tenuto)

        "ornaments" ->
            EachStruck DetectRhythm.hasOrnament

        "pickup" ->
            Notes DetectTexture.pickup

        "hands-together" ->
            Notes DetectTexture.handsTogether

        "two-note-chords" ->
            Notes DetectDoubleNotes.twoNoteChords

        "double-notes" ->
            Notes DetectDoubleNotes.doubleNotes

        "three-part-chords" ->
            Notes (DetectTexture.chords (\count -> count >= 3))

        "clef-changes" ->
            Notes DetectTexture.clefChanges

        "accidentals" ->
            EachStruckInKey DetectPitch.isRaisedInMinor

        "chromatic-notes" ->
            EachStruckInKey DetectPitch.isChromatic

        "outside-five-finger-position" ->
            Notes DetectPitch.outsideFiveFingerPosition

        "leaps-beyond-a-fifth" ->
            Notes DetectPitch.leaps

        "leger-lines" ->
            EachStruck DetectPitch.isOnLegerLines

        "four-part-chords" ->
            EachStruck DetectTexture.isInFourPartStep

        "spread-chords" ->
            EachStruck DetectTexture.isSpread

        "syncopation" ->
            EachStruck DetectTiming.isSyncopated

        "tempo-changes" ->
            Notes DetectTiming.tempoChanges

        "octave-sign" ->
            EachStruck DetectPitch.isUnderOctaveSign

        _ ->
            Notes (\_ -> [])


{-| The ids of the patterns that cover at least one note of an excerpt, in catalog order.
-}
present : List Step -> List String
present steps =
    let
        struck =
            Detect.struck steps

        key =
            KeyFinding.ofSteps steps
    in
    catalog
        |> List.filter (\pattern -> isPresent { struck = struck, key = key } steps (detectorFor pattern.id))
        |> List.map .id


isPresent : { struck : List Detect.Struck, key : Maybe Key } -> List Step -> Detector -> Bool
isPresent { struck, key } steps detector =
    case detector of
        EachStruck isCovered ->
            List.any isCovered struck

        EachStruckInKey isCovered ->
            List.any (isCovered key) struck

        AfterRests isCounted ->
            not (List.isEmpty (DetectRhythm.rests isCounted steps))

        DottedPair long short ->
            not (List.isEmpty (DetectRhythm.dottedPair long short steps))

        Notes detect ->
            not (List.isEmpty (detect steps))


byId : String -> Maybe Pattern
byId id =
    Dict.get id catalogById


catalogById : Dict String Pattern
catalogById =
    Dict.fromList (List.map (\pattern -> ( pattern.id, pattern )) catalog)


{-| Patterns of ABRSM's parameters that the app leaves out of practice, by id, each with the reason shown to learners.
Excerpts may still contain them, but they are never introduced, focused on, or needed for a level check.
-}
omissions : List ( String, String )
omissions =
    [ ( "staccato", notHeldJudged )
    , ( "accents", "how loudly a note is played is not judged" )
    , ( "fermata", steadyTempo )
    , ( "tenuto", notHeldJudged )
    , ( "tempo-changes", steadyTempo )
    , ( "time-5-8", fewPieces )
    , ( "time-5-4", fewPieces )
    , ( "time-7-8", fewPieces )
    , ( "time-7-4", fewPieces )
    ]


notHeldJudged : String
notHeldJudged =
    "how long a note is held is not judged"


steadyTempo : String
steadyTempo =
    "exercises are played at a steady tempo"


fewPieces : String
fewPieces =
    "few pieces are written in it"


{-| The patterns a level introduces that are practiced, in catalog order.
-}
practicedAt : Int -> List Pattern
practicedAt level =
    List.filter (\pattern -> not (List.any (\( id, _ ) -> id == pattern.id) omissions)) (forLevel level)


{-| The patterns a level introduces that are left out of practice, in catalog order, each with the reason.
-}
omittedAt : Int -> List ( Pattern, String )
omittedAt level =
    forLevel level
        |> List.filterMap (\pattern -> List.Extra.find (\( id, _ ) -> id == pattern.id) omissions |> Maybe.map (\( _, reason ) -> ( pattern, reason )))


{-| The patterns a level introduces, in catalog order.
-}
forLevel : Int -> List Pattern
forLevel level =
    List.filter (\pattern -> pattern.level == level) catalog


{-| Every pattern, ordered by the level that introduces it.
-}
catalog : List Pattern
catalog =
    levelOne ++ levelTwo ++ levelThree ++ levelFour ++ levelFive ++ levelSix ++ levelSeven ++ levelEight


{-| The key-signature patterns of the catalog, by the number of sharps (positive) or flats (negative) in the signature.
-}
keySignaturePatternIds : List ( Int, String )
keySignaturePatternIds =
    [ ( 0, "key-no-sharps-or-flats" )
    , ( 1, "key-one-sharp" )
    , ( -1, "key-one-flat" )
    , ( 2, "key-two-sharps" )
    , ( -2, "key-two-flats" )
    , ( 3, "key-three-sharps" )
    , ( -3, "key-three-flats" )
    , ( 4, "key-four-sharps" )
    , ( -4, "key-four-flats" )
    , ( 5, "key-five-sharps" )
    , ( -5, "key-five-flats" )
    ]


levelOne : List Pattern
levelOne =
    [ { id = "key-no-sharps-or-flats", level = 0, kind = Keys, name = "No sharps or flats", explanation = "With no sharps or flats in the key signature, the music is usually in C major or A minor.", ownJudgment = False }
    , { id = "key-one-sharp", level = 1, kind = Keys, name = "One sharp", explanation = "One sharp in the key signature makes every F an F sharp. The music is usually in G major or E minor.", ownJudgment = False }
    , { id = "key-one-flat", level = 0, kind = Keys, name = "One flat", explanation = "One flat in the key signature makes every B a B flat. The music is usually in F major or D minor.", ownJudgment = False }
    , { id = "time-4-4", level = 0, kind = TimeAndRhythm, name = "4/4 time", explanation = "Each measure has four quarter-note beats, and the first beat is the strongest.", ownJudgment = False }
    , { id = "time-3-4", level = 1, kind = TimeAndRhythm, name = "3/4 time", explanation = "Each measure has three quarter-note beats, counted 1 2 3, as in a waltz.", ownJudgment = False }
    , { id = "time-2-4", level = 0, kind = TimeAndRhythm, name = "2/4 time", explanation = "Each measure has two quarter-note beats, as in a march.", ownJudgment = False }
    , { id = "half-notes", level = 0, kind = TimeAndRhythm, name = "Half notes", explanation = "A half note is a hollow note with a stem. It lasts two quarter-note beats.", ownJudgment = False }
    , { id = "quarter-notes", level = 0, kind = TimeAndRhythm, name = "Quarter notes", explanation = "A quarter note is a filled note with a stem. In 2/4, 3/4, and 4/4 it lasts one beat.", ownJudgment = False }
    , { id = "dotted-half-notes", level = 1, kind = TimeAndRhythm, name = "Dotted half notes", explanation = "A dot adds half the note's value: a dotted half note lasts three quarter-note beats.", ownJudgment = False }
    , { id = "eighth-notes", level = 0, kind = TimeAndRhythm, name = "Eighth notes in pairs", explanation = "An eighth note lasts half a quarter note. Two eighth notes, often joined by a beam, fill one beat.", ownJudgment = False }
    , { id = "eighth-note-runs", level = 1, kind = TimeAndRhythm, name = "Eighth notes in fours", explanation = "Four or more eighth notes in a row, often joined by one beam, move at an even two to each quarter-note beat. Keep counting the beats as they pass.", ownJudgment = False }
    , { id = "whole-measure-rests", level = 0, kind = TimeAndRhythm, name = "Whole-measure rests", explanation = "A rest hanging below a staff line keeps that hand silent for the whole measure, whatever the time signature.", ownJudgment = False }
    , { id = "half-rests", level = 1, kind = TimeAndRhythm, name = "Half rests", explanation = "A half rest sits on a staff line and keeps that hand silent for two quarter-note beats.", ownJudgment = False }
    , { id = "quarter-rests", level = 1, kind = TimeAndRhythm, name = "Quarter rests", explanation = "A quarter rest keeps that hand silent for one quarter-note beat. Keep counting through it.", ownJudgment = False }
    , { id = "accidentals", level = 1, kind = Keys, name = "Accidentals in minor keys", explanation = "In a minor key, a sharp or natural written before a note often raises the seventh note of the scale, and sometimes the sixth, as G sharp does in A minor. It lasts until the end of the measure.", ownJudgment = False }
    , { id = "staccato", level = 0, kind = TimeAndRhythm, name = "Staccato", explanation = "A dot above or below a note means staccato: play it short and detached from the next note.", ownJudgment = False }
    , { id = "accents", level = 1, kind = TimeAndRhythm, name = "Accents", explanation = "An accent, a sideways V by the note, means play that note louder than the notes around it.", ownJudgment = False }
    ]


levelTwo : List Pattern
levelTwo =
    [ { id = "key-two-sharps", level = 2, kind = Keys, name = "Two sharps", explanation = "Two sharps in the key signature make every F and C sharp. The music is usually in D major or B minor.", ownJudgment = False }
    , { id = "key-two-flats", level = 2, kind = Keys, name = "Two flats", explanation = "Two flats in the key signature make every B and E flat. The music is usually in B-flat major or G minor.", ownJudgment = False }
    , { id = "whole-notes", level = 2, kind = TimeAndRhythm, name = "Whole notes", explanation = "A whole note is a hollow note with no stem. It lasts four quarter-note beats.", ownJudgment = False }
    , { id = "dotted-quarter-eighth", level = 2, kind = TimeAndRhythm, name = "Dotted quarter and eighth", explanation = "A dot adds half the note's value: a dotted quarter lasts a quarter and an eighth. The eighth note after it completes the second beat.", ownJudgment = False }
    , { id = "ties", level = 2, kind = TimeAndRhythm, name = "Ties", explanation = "A curved line joining two notes of the same pitch is a tie. Play the first note and hold it through the second.", ownJudgment = False }
    , { id = "hands-together", level = 2, kind = Hands, name = "Hands together", explanation = "Both hands play in the same measure. Read the two staves together, beat by beat.", ownJudgment = False }
    ]


levelThree : List Pattern
levelThree =
    [ { id = "key-three-sharps", level = 3, kind = Keys, name = "Three sharps", explanation = "Three sharps in the key signature make every F, C, and G sharp. The music is usually in A major or F-sharp minor.", ownJudgment = False }
    , { id = "key-three-flats", level = 3, kind = Keys, name = "Three flats", explanation = "Three flats in the key signature make every B, E, and A flat. The music is usually in E-flat major or C minor.", ownJudgment = False }
    , { id = "time-3-8", level = 3, kind = TimeAndRhythm, name = "3/8 time", explanation = "Each measure has three eighth notes, usually felt as one beat.", ownJudgment = False }
    , { id = "dotted-eighth-sixteenth", level = 3, kind = TimeAndRhythm, name = "Dotted eighth and sixteenth", explanation = "A dotted eighth lasts an eighth and a sixteenth. With the sixteenth note after it, it fills one quarter-note beat unevenly.", ownJudgment = False }
    , { id = "sixteenth-notes", level = 3, kind = TimeAndRhythm, name = "Sixteenth notes", explanation = "A sixteenth note lasts half an eighth note. Four sixteenth notes fill one quarter-note beat.", ownJudgment = False }
    , { id = "eighth-rests", level = 3, kind = TimeAndRhythm, name = "Eighth rests", explanation = "An eighth rest keeps that hand silent for half a quarter-note beat.", ownJudgment = False }
    , { id = "two-note-chords", level = 3, kind = Chords, name = "Two-note chords", explanation = "Two notes stacked on one stem are played together by one hand.", ownJudgment = False }
    , { id = "outside-five-finger-position", level = 3, kind = Range, name = "Leaving five-finger position", explanation = "A hand reaches beyond five neighboring keys, so it must stretch or move to a new position.", ownJudgment = False }
    , { id = "leaps-beyond-a-fifth", level = 3, kind = Range, name = "Leaps beyond a fifth", explanation = "A hand jumps more than a fifth from one note to the next. Look ahead to find the new note before you reach it.", ownJudgment = True }
    , { id = "leger-lines", level = 3, kind = Range, name = "Leger lines", explanation = "Short lines above or below the staff extend it for notes too high or too low to fit on it. Count the lines from the staff.", ownJudgment = True }
    ]


levelFour : List Pattern
levelFour =
    [ { id = "pickup", level = 4, kind = TimeAndRhythm, name = "Pickup", explanation = "The music starts before the first full measure, on a weak beat. Count the missing beats before you begin.", ownJudgment = False }
    , { id = "chromatic-notes", level = 4, kind = Keys, name = "Chromatic notes", explanation = "A sharp, flat, or natural written before a note brings in a note from outside the key. It often moves by a half step to its neighbor. It lasts until the end of the measure.", ownJudgment = False }
    , { id = "fermata", level = 4, kind = TimeAndRhythm, name = "Fermata", explanation = "A curve with a dot over a note means hold it longer than its value, then go on.", ownJudgment = False }
    , { id = "tenuto", level = 4, kind = TimeAndRhythm, name = "Tenuto", explanation = "A short line above or below a note means hold it for its full value, with slight weight.", ownJudgment = False }
    , { id = "time-6-8", level = 4, kind = TimeAndRhythm, name = "6/8 time", explanation = "Each measure has six eighth notes in two groups of three, felt as two beats.", ownJudgment = False }
    ]


levelFive : List Pattern
levelFive =
    [ { id = "four-part-chords", level = 5, kind = Chords, name = "Four-note chords between the hands", explanation = "Four notes sound together, shared between the hands, with at most two in either hand.", ownJudgment = False }
    , { id = "syncopation", level = 5, kind = TimeAndRhythm, name = "Syncopation", explanation = "A note starts off the beat and holds through the next beat, so the accent falls where you do not expect it.", ownJudgment = False }
    , { id = "key-four-sharps", level = 5, kind = Keys, name = "Four sharps", explanation = "Four sharps in the key signature make every F, C, G, and D sharp. The music is usually in E major or C-sharp minor.", ownJudgment = False }
    , { id = "key-four-flats", level = 5, kind = Keys, name = "Four flats", explanation = "Four flats in the key signature make every B, E, A, and D flat. The music is usually in A-flat major or F minor.", ownJudgment = False }
    ]


levelSix : List Pattern
levelSix =
    [ { id = "triplets", level = 6, kind = TimeAndRhythm, name = "Triplets", explanation = "Three notes marked with a 3 are played in the time of two of the same value.", ownJudgment = False }
    , { id = "clef-changes", level = 6, kind = Range, name = "Clef changes", explanation = "A new clef in the middle of a staff changes which notes its lines and spaces stand for.", ownJudgment = False }
    , { id = "double-notes", level = 7, kind = Chords, name = "Runs of thirds or sixths", explanation = "One hand plays thirds or sixths, two notes at a time, in a quick run. Move the whole hand along and keep the notes together.", ownJudgment = True }
    , { id = "time-9-8", level = 6, kind = TimeAndRhythm, name = "9/8 time", explanation = "Each measure has nine eighth notes in three groups of three, felt as three beats.", ownJudgment = False }
    , { id = "time-5-8", level = 6, kind = TimeAndRhythm, name = "5/8 time", explanation = "Each measure has five eighth notes, grouped as two and three or as three and two.", ownJudgment = False }
    , { id = "time-5-4", level = 6, kind = TimeAndRhythm, name = "5/4 time", explanation = "Each measure has five quarter-note beats, often felt as three and two.", ownJudgment = False }
    ]


levelSeven : List Pattern
levelSeven =
    [ { id = "tempo-changes", level = 7, kind = TimeAndRhythm, name = "Tempo changes", explanation = "A new tempo marking partway through changes the speed of the beat from there on.", ownJudgment = False }
    , { id = "octave-sign", level = 7, kind = Range, name = "Octave signs", explanation = "An 8va sign above notes means play them an octave higher than written; below, an octave lower.", ownJudgment = False }
    , { id = "time-7-8", level = 7, kind = TimeAndRhythm, name = "7/8 time", explanation = "Each measure has seven eighth notes, grouped in twos and threes.", ownJudgment = False }
    , { id = "time-7-4", level = 7, kind = TimeAndRhythm, name = "7/4 time", explanation = "Each measure has seven quarter-note beats, often felt as four and three.", ownJudgment = False }
    ]


levelEight : List Pattern
levelEight =
    [ { id = "three-part-chords", level = 8, kind = Chords, name = "Three-note chords", explanation = "Three or more notes stacked on one stem are played together by one hand.", ownJudgment = False }
    , { id = "spread-chords", level = 8, kind = Chords, name = "Spread chords", explanation = "A wavy line before a chord means play its notes quickly one after another, from the bottom up.", ownJudgment = False }
    , { id = "ornaments", level = 8, kind = TimeAndRhythm, name = "Ornaments", explanation = "Small signs or notes, such as trills, mordents, turns, and grace notes, decorate a main note with quick neighboring notes.", ownJudgment = False }
    , { id = "key-five-sharps", level = 8, kind = Keys, name = "Five sharps", explanation = "Five sharps in the key signature make every F, C, G, D, and A sharp. The music is usually in B major or G-sharp minor.", ownJudgment = False }
    , { id = "key-five-flats", level = 8, kind = Keys, name = "Five flats", explanation = "Five flats in the key signature make every B, E, A, D, and G flat. The music is usually in D-flat major or B-flat minor.", ownJudgment = False }
    , { id = "time-12-8", level = 8, kind = TimeAndRhythm, name = "12/8 time", explanation = "Each measure has twelve eighth notes in four groups of three, felt as four beats.", ownJudgment = False }
    , { id = "thirty-second-notes", level = 8, kind = TimeAndRhythm, name = "Thirty-second notes", explanation = "A thirty-second note, with three flags or beams, lasts half a sixteenth note. Eight of them fill one quarter-note beat.", ownJudgment = True }
    ]
