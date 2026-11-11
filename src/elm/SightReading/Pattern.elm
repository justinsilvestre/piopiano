module SightReading.Pattern exposing (Detector(..), Kind(..), NoteRef, Pattern, byId, catalog, covers, detectorFor, forLevel, keepingExpectedKey, keyOfHand, keyOfPattern, keyPatternId, omittedAt, practicedAt, present, presentWithin)

{-| The patterns of notation that sight-reading exercises are chosen by, such as a dotted quarter note or the key of G minor,
and the notes each one covers in an excerpt.
-}

import Dict exposing (Dict)
import List.Extra
import Score.Key as Key exposing (Key)
import Score.KeyFinding as KeyFinding
import Score.KeySignature exposing (Mode(..))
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

        InKey key ->
            if keyOfExcerpt steps (KeyFinding.ofSteps steps) == Just key then
                Detect.unique (Detect.struckWhere (\_ -> True) steps)

            else
                []

        AfterRests isCounted ->
            DetectRhythm.rests isCounted steps

        DottedPair long short ->
            DetectRhythm.dottedPair long short steps

        Notes detect ->
            Detect.unique (detect steps)


{-| How a pattern is found: by a test on each struck note, by the key of the excerpt, by the notes after some rests, by a dotted note and a shorter one after it, or by looking at the excerpt as a whole.
Testing each note lets `present` list the struck notes once for all such patterns.
A key is given as its key signature's sharps (positive) or flats (negative) together with its mode.
-}
type Detector
    = EachStruck (Detect.Struck -> Bool)
    | EachStruckInKey (Maybe Key -> Detect.Struck -> Bool)
    | InKey ( Int, Mode )
    | AfterRests (Rest -> Bool)
    | DottedPair NoteValue NoteValue
    | Notes (List Step -> List NoteRef)


{-| The id of the pattern for a key, given as its key signature's sharps (positive) or flats (negative) and its mode, if the catalog has one.
-}
keyPatternId : ( Int, Mode ) -> Maybe String
keyPatternId key =
    List.Extra.find (\each -> each.key == key) keys |> Maybe.map .id


{-| The key a key pattern stands for, as its key signature's sharps or flats and its mode; nothing for any other pattern.
-}
keyOfPattern : String -> Maybe ( Int, Mode )
keyOfPattern id =
    List.Extra.find (\each -> each.id == id) keys |> Maybe.map .key


{-| The key of an excerpt: that of its opening key signature in the mode of the key found from its notes, if one was found.
-}
keyOfExcerpt : List Step -> Maybe Key -> Maybe ( Int, Mode )
keyOfExcerpt steps found =
    Maybe.map2 (\first key -> ( first.keySignature.fifths, key.mode )) (List.head steps) found


{-| The key of one hand's part of an excerpt, given the key found from the whole excerpt and the key found from that hand's notes.
The hand's mode counts only when its key has the opening key signature; otherwise the mode says nothing about that signature,
and the key is the excerpt's own. A hand with no key found has no key.
-}
keyOfHand : List Step -> Maybe Key -> Maybe Key -> Maybe ( Int, Mode )
keyOfHand steps excerptKey handKey =
    case ( List.head steps, Maybe.andThen Key.signatureOf handKey ) of
        ( Just first, Just own ) ->
            if own == first.keySignature.fifths then
                keyOfExcerpt steps handKey

            else
                keyOfExcerpt steps excerptKey

        _ ->
            Nothing


detectorFor : String -> Detector
detectorFor id =
    case keyOfPattern id of
        Just key ->
            InKey key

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
    presentWithin (KeyFinding.ofSteps steps) steps


{-| The ids found in the steps of a shown excerpt, with the key pattern that was expected of the excerpt in place of the one found.
A one-hand excerpt's steps alone cannot tell the key of the whole excerpt it was cut from.
-}
keepingExpectedKey : List String -> List String -> List String
keepingExpectedKey expected found =
    case List.filter isKeyPattern expected of
        expectedKey :: _ ->
            if List.any isKeyPattern found then
                List.filter (\pattern -> List.member pattern.id (expectedKey :: List.filter (isKeyPattern >> not) found)) catalog |> List.map .id

            else
                found

        [] ->
            found


isKeyPattern : String -> Bool
isKeyPattern id =
    keyOfPattern id /= Nothing


{-| The ids of the patterns that cover at least one note of the steps of one hand's part of an excerpt, given the key found from the whole excerpt, in catalog order.
-}
presentWithin : Maybe Key -> List Step -> List String
presentWithin excerptKey steps =
    let
        struck =
            Detect.struck steps

        key =
            KeyFinding.ofSteps steps
    in
    catalog
        |> List.filter (\pattern -> isPresent { struck = struck, key = key, excerptKey = excerptKey } steps (detectorFor pattern.id))
        |> List.map .id


isPresent : { struck : List Detect.Struck, key : Maybe Key, excerptKey : Maybe Key } -> List Step -> Detector -> Bool
isPresent { struck, key, excerptKey } steps detector =
    case detector of
        EachStruck isCovered ->
            List.any isCovered struck

        EachStruckInKey isCovered ->
            List.any (isCovered key) struck

        InKey inKey ->
            not (List.isEmpty struck) && keyOfHand steps excerptKey key == Just inKey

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
    [ ( "whole-measure-rests", "exercises at this level are for one hand alone, which seldom rests for a whole measure" )
    , ( "staccato", notHeldJudged )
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
    levelInitial ++ levelOne ++ levelTwo ++ levelThree ++ levelFour ++ levelFive ++ levelSix ++ levelSeven ++ levelEight


{-| The key patterns of the catalog: each key that a level allows, with the level that first allows it and an explanation for learners.
-}
keys : List { id : String, key : ( Int, Mode ), level : Int, explanation : String }
keys =
    [ { id = "key-c-major", key = ( 0, Major ), level = 0, explanation = "C major has no sharps or flats in its key signature, so it is played on the white keys alone." }
    , { id = "key-d-minor", key = ( -1, Minor ), level = 0, explanation = "D minor has one flat, B flat, in its key signature. Its seventh note is often raised from C to C sharp with an accidental." }
    , { id = "key-g-major", key = ( 1, Major ), level = 1, explanation = "G major has one sharp, F sharp, in its key signature, so every F is played as F sharp." }
    , { id = "key-f-major", key = ( -1, Major ), level = 1, explanation = "F major has one flat, B flat, in its key signature, so every B is played as B flat." }
    , { id = "key-a-minor", key = ( 0, Minor ), level = 1, explanation = "A minor has no sharps or flats in its key signature, like C major, but centers on A. Its seventh note is often raised from G to G sharp with an accidental." }
    , { id = "key-d-major", key = ( 2, Major ), level = 2, explanation = "D major has two sharps in its key signature, F sharp and C sharp." }
    , { id = "key-e-minor", key = ( 1, Minor ), level = 2, explanation = "E minor has one sharp, F sharp, in its key signature, like G major, but centers on E. Its seventh note is often raised from D to D sharp with an accidental." }
    , { id = "key-g-minor", key = ( -2, Minor ), level = 2, explanation = "G minor has two flats in its key signature, B flat and E flat, like B-flat major, but centers on G. Its seventh note is often raised from F to F sharp with an accidental." }
    , { id = "key-a-major", key = ( 3, Major ), level = 3, explanation = "A major has three sharps in its key signature: F sharp, C sharp, and G sharp." }
    , { id = "key-b-flat-major", key = ( -2, Major ), level = 3, explanation = "B-flat major has two flats in its key signature, B flat and E flat." }
    , { id = "key-e-flat-major", key = ( -3, Major ), level = 3, explanation = "E-flat major has three flats in its key signature: B flat, E flat, and A flat." }
    , { id = "key-b-minor", key = ( 2, Minor ), level = 3, explanation = "B minor has two sharps in its key signature, F sharp and C sharp, like D major, but centers on B. Its seventh note is often raised from A to A sharp with an accidental." }
    , { id = "key-e-major", key = ( 4, Major ), level = 5, explanation = "E major has four sharps in its key signature: F sharp, C sharp, G sharp, and D sharp." }
    , { id = "key-a-flat-major", key = ( -4, Major ), level = 5, explanation = "A-flat major has four flats in its key signature: B flat, E flat, A flat, and D flat." }
    , { id = "key-f-sharp-minor", key = ( 3, Minor ), level = 5, explanation = "F-sharp minor has three sharps in its key signature, like A major, but centers on F sharp. Its seventh note is often raised from E to E sharp, which is played on the F key." }
    , { id = "key-c-minor", key = ( -3, Minor ), level = 5, explanation = "C minor has three flats in its key signature, like E-flat major, but centers on C. Its seventh note is often raised from B flat to B natural with an accidental." }
    , { id = "key-c-sharp-minor", key = ( 4, Minor ), level = 6, explanation = "C-sharp minor has four sharps in its key signature, like E major, but centers on C sharp. Its seventh note is often raised from B to B sharp, which is played on the C key." }
    , { id = "key-f-minor", key = ( -4, Minor ), level = 6, explanation = "F minor has four flats in its key signature, like A-flat major, but centers on F. Its seventh note is often raised from E flat to E natural with an accidental." }
    , { id = "key-b-major", key = ( 5, Major ), level = 8, explanation = "B major has five sharps in its key signature: F sharp, C sharp, G sharp, D sharp, and A sharp." }
    , { id = "key-d-flat-major", key = ( -5, Major ), level = 8, explanation = "D-flat major has five flats in its key signature: B flat, E flat, A flat, D flat, and G flat." }
    ]


{-| The key patterns that the given levels introduce, in that order, each named as its key.
-}
keyPatternsAt : List Int -> List Pattern
keyPatternsAt levels =
    keys
        |> List.filter (\each -> List.member each.level levels)
        |> List.map (\each -> { id = each.id, level = each.level, kind = Keys, name = Key.name (Key.fromSignature (Tuple.second each.key) (Tuple.first each.key)), explanation = each.explanation, ownJudgment = False })


levelInitial : List Pattern
levelInitial =
    keyPatternsAt [ 0 ]
        ++ [ { id = "time-4-4", level = 0, kind = TimeAndRhythm, name = "4/4 time", explanation = "Each measure has four quarter-note beats, and the first beat is the strongest.", ownJudgment = False }
           , { id = "time-2-4", level = 0, kind = TimeAndRhythm, name = "2/4 time", explanation = "Each measure has two quarter-note beats, as in a march.", ownJudgment = False }
           , { id = "half-notes", level = 0, kind = TimeAndRhythm, name = "Half notes", explanation = "A half note is a hollow note with a stem. It lasts two quarter-note beats.", ownJudgment = False }
           , { id = "quarter-notes", level = 0, kind = TimeAndRhythm, name = "Quarter notes", explanation = "A quarter note is a filled note with a stem. In 2/4, 3/4, and 4/4 it lasts one beat.", ownJudgment = False }
           , { id = "eighth-notes", level = 0, kind = TimeAndRhythm, name = "Eighth notes in pairs", explanation = "An eighth note lasts half a quarter note. Two eighth notes, often joined by a beam, fill one beat.", ownJudgment = False }
           , { id = "whole-measure-rests", level = 0, kind = TimeAndRhythm, name = "Whole-measure rests", explanation = "A rest hanging below a staff line keeps that hand silent for the whole measure, whatever the time signature.", ownJudgment = False }
           , { id = "staccato", level = 0, kind = TimeAndRhythm, name = "Staccato", explanation = "A dot above or below a note means staccato: play it short and detached from the next note.", ownJudgment = False }
           ]


levelOne : List Pattern
levelOne =
    keyPatternsAt [ 1 ]
        ++ [ { id = "time-3-4", level = 1, kind = TimeAndRhythm, name = "3/4 time", explanation = "Each measure has three quarter-note beats, counted 1 2 3, as in a waltz.", ownJudgment = False }
           , { id = "dotted-half-notes", level = 1, kind = TimeAndRhythm, name = "Dotted half notes", explanation = "A dot adds half the note's value: a dotted half note lasts three quarter-note beats.", ownJudgment = False }
           , { id = "eighth-note-runs", level = 1, kind = TimeAndRhythm, name = "Eighth notes in fours", explanation = "Four or more eighth notes in a row, often joined by one beam, move at an even two to each quarter-note beat. Keep counting the beats as they pass.", ownJudgment = False }
           , { id = "half-rests", level = 1, kind = TimeAndRhythm, name = "Half rests", explanation = "A half rest sits on a staff line and keeps that hand silent for two quarter-note beats.", ownJudgment = False }
           , { id = "quarter-rests", level = 1, kind = TimeAndRhythm, name = "Quarter rests", explanation = "A quarter rest keeps that hand silent for one quarter-note beat. Keep counting through it.", ownJudgment = False }
           , { id = "accidentals", level = 1, kind = Keys, name = "Accidentals in minor keys", explanation = "In a minor key, a sharp or natural written before a note often raises the seventh note of the scale, and sometimes the sixth, as G sharp does in A minor. It lasts until the end of the measure.", ownJudgment = False }
           , { id = "accents", level = 1, kind = TimeAndRhythm, name = "Accents", explanation = "An accent, a sideways V by the note, means play that note louder than the notes around it.", ownJudgment = False }
           ]


levelTwo : List Pattern
levelTwo =
    keyPatternsAt [ 2 ]
        ++ [ { id = "whole-notes", level = 2, kind = TimeAndRhythm, name = "Whole notes", explanation = "A whole note is a hollow note with no stem. It lasts four quarter-note beats.", ownJudgment = False }
           , { id = "dotted-quarter-eighth", level = 2, kind = TimeAndRhythm, name = "Dotted quarter and eighth", explanation = "A dot adds half the note's value: a dotted quarter lasts a quarter and an eighth. The eighth note after it completes the second beat.", ownJudgment = False }
           , { id = "ties", level = 2, kind = TimeAndRhythm, name = "Ties", explanation = "A curved line joining two notes of the same pitch is a tie. Play the first note and hold it through the second.", ownJudgment = False }
           , { id = "hands-together", level = 2, kind = Hands, name = "Hands together", explanation = "Both hands play in the same measure. Read the two staves together, beat by beat.", ownJudgment = False }
           ]


levelThree : List Pattern
levelThree =
    keyPatternsAt [ 3 ]
        ++ [ { id = "time-3-8", level = 3, kind = TimeAndRhythm, name = "3/8 time", explanation = "Each measure has three eighth notes, usually felt as one beat.", ownJudgment = False }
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
    keyPatternsAt [ 5 ]
        ++ [ { id = "four-part-chords", level = 5, kind = Chords, name = "Four-note chords between the hands", explanation = "Four notes sound together, shared between the hands, with at most two in either hand.", ownJudgment = False }
           , { id = "syncopation", level = 5, kind = TimeAndRhythm, name = "Syncopation", explanation = "A note starts off the beat and holds through the next beat, so the accent falls where you do not expect it.", ownJudgment = False }
           ]


levelSix : List Pattern
levelSix =
    keyPatternsAt [ 6 ]
        ++ [ { id = "triplets", level = 6, kind = TimeAndRhythm, name = "Triplets", explanation = "Three notes marked with a 3 are played in the time of two of the same value.", ownJudgment = False }
           , { id = "clef-changes", level = 6, kind = Range, name = "Clef changes", explanation = "A new clef in the middle of a staff changes which notes its lines and spaces stand for.", ownJudgment = False }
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
    , { id = "double-notes", level = 7, kind = Chords, name = "Runs of thirds or sixths", explanation = "One hand plays thirds or sixths, two notes at a time, in a quick run. Move the whole hand along and keep the notes together.", ownJudgment = True }
    ]


levelEight : List Pattern
levelEight =
    keyPatternsAt [ 8 ]
        ++ [ { id = "three-part-chords", level = 8, kind = Chords, name = "Three-note chords", explanation = "Three or more notes stacked on one stem are played together by one hand.", ownJudgment = False }
           , { id = "spread-chords", level = 8, kind = Chords, name = "Spread chords", explanation = "A wavy line before a chord means play its notes quickly one after another, from the bottom up.", ownJudgment = False }
           , { id = "ornaments", level = 8, kind = TimeAndRhythm, name = "Ornaments", explanation = "Small signs or notes, such as trills, mordents, turns, and grace notes, decorate a main note with quick neighboring notes.", ownJudgment = False }
           , { id = "time-12-8", level = 8, kind = TimeAndRhythm, name = "12/8 time", explanation = "Each measure has twelve eighth notes in four groups of three, felt as four beats.", ownJudgment = False }
           , { id = "thirty-second-notes", level = 8, kind = TimeAndRhythm, name = "Thirty-second notes", explanation = "A thirty-second note, with three flags or beams, lasts half a sixteenth note. Eight of them fill one quarter-note beat.", ownJudgment = True }
           ]
