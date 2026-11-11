module SightReading.Adapt exposing (Fitted, inNewKeys, toLevel)

{-| Fits a candidate excerpt to a level, adapting it when the intact excerpt does not fit.
Adaptations are tried in order of preference: none, then a transposition, then one hand only, then both.
At the first levels, music that still does not fit is then tried again in the same order with each variant of its music, the lightest change first:
as written, with only the right hand's top line, with its note values doubled, and with both changes,
each first alone, then with its ornaments or the inner notes of chords of three or more taken away (each alone, then both), then with one hand moved by an octave, alone and then with each of those removals.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import SightReading.Analysis as Analysis exposing (Candidate, HandPatternIds, Variant)
import SightReading.Augmentation as Augmentation
import SightReading.DetectPitch as DetectPitch
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Level as Level exposing (HandFit)
import SightReading.Melody as Melody
import SightReading.Pattern as Pattern
import SightReading.PieceGradeTable as PieceGradeTable
import SightReading.Segment exposing (Segment)


{-| The adaptations that make a candidate fit, and the ids of the patterns it is expected to contain once adapted.
-}
type alias Fitted =
    { adaptations : List Adaptation
    , patternIds : List String
    }


{-| The first way of fitting the candidate to the level, or nothing when no adaptation makes it fit.
-}
toLevel : Int -> Candidate -> Maybe Fitted
toLevel level candidate =
    let
        readings =
            readingsAt level candidate
    in
    if List.any (\each -> Level.fitsShape level (Analysis.fit each.candidate)) readings then
        firstFitting level List.singleton (transpositions level) readings

    else
        Nothing


{-| The highest level at which the top voice and augmentation are offered.
-}
variantLevel : Int
variantLevel =
    3


{-| The ways of reading the candidate's music at a level before any transposition or choice of hand, the plainest first:
as written, and at the first levels as each of its variants.
-}
readingsAt : Int -> Candidate -> List Adapted
readingsAt level candidate =
    let
        intact =
            { candidate = candidate, adaptations = [] }
    in
    if level > variantLevel then
        [ intact ]

    else
        intact :: List.filterMap (withVariant candidate) candidate.variants


{-| The candidate with the measurements of a variant of its music, in the meter that the variant leaves it in, if any.
-}
withVariant : Candidate -> Variant -> Maybe Adapted
withVariant candidate variant =
    let
        meter =
            if List.member Augmented variant.adaptations then
                Augmentation.timeSignature candidate.timeSignature

            else
                Just candidate.timeSignature
    in
    meter
        |> Maybe.map
            (\timeSignature ->
                let
                    segment =
                        candidate.segment
                in
                { candidate =
                    { candidate
                        | segment = { segment | rightRange = variant.rightRange, leftRange = variant.leftRange, notesPerMeasure = variant.notesPerMeasure, longestLeap = variant.longestLeap }
                        , patternIds = variant.patternIds
                        , timeSignature = timeSignature
                        , maxNotesRight = variant.maxNotesRight
                        , maxNotesLeft = variant.maxNotesLeft
                        , handPatternIds = variant.handPatternIds
                        , rightHand = variant.rightHand
                        , leftHand = variant.leftHand
                        , busiestHalfNote = variant.busiestHalfNote
                    }
                , adaptations = variant.adaptations
                }
            )


{-| Further ways of fitting the candidate to the level, each transposed into a key signature that the level adds and allows for the candidate's mode.
They give the level's new keys enough music, which few pieces are written in.
A key that the first way of fitting already uses is left out.
-}
inNewKeys : Int -> Candidate -> List Fitted
inNewKeys level candidate =
    let
        firstFifths =
            toLevel level candidate |> Maybe.map (fifthsAfter candidate)
    in
    if firstFifths == Nothing then
        []

    else
        Level.newKeys level
            |> List.map Tuple.first
            |> List.Extra.unique
            |> List.filter (\fifths -> Just fifths /= firstFifths)
            |> List.filterMap (\fifths -> firstFitting level (always []) (movedToNewKey level fifths) (readingsAt level candidate))


{-| The reading transposed into the key signature, if the level adds a key with it in the reading's mode.
-}
movedToNewKey : Int -> Int -> Adapted -> List Adapted
movedToNewKey level fifths adapted =
    let
        mode =
            readingMode adapted

        isNewKey ( newFifths, keyMode ) =
            newFifths == fifths && isOfMode keyMode mode
    in
    if List.any isNewKey (Level.newKeys level) && List.member fifths (allowedFifths level mode) then
        [ transposeTo adapted fifths ]

    else
        []


{-| The first of the ways of reading the given readings that fits the level.
Each reading is tried as written and moved, then with each hand alone, as written and moved.
A hand alone is moved by its own mode, which may differ from that of the whole music.
-}
firstFitting : Int -> (Adapted -> List Adapted) -> (Adapted -> List Adapted) -> List Adapted -> Maybe Fitted
firstFitting level asWritten moved readings =
    readings
        |> List.concatMap (\reading -> asWritten reading ++ moved reading ++ handVersions level asWritten moved reading)
        |> List.Extra.find (\each -> Level.fits level each.candidate.patternIds (Analysis.fit (asRead each)) && isWithinGrade level (asRead each))
        |> Maybe.map (\each -> { adaptations = each.adaptations, patternIds = each.candidate.patternIds })


handVersions : Int -> (Adapted -> List Adapted) -> (Adapted -> List Adapted) -> Adapted -> List Adapted
handVersions level asWritten moved reading =
    let
        hands =
            oneHand level reading
    in
    List.concatMap asWritten hands ++ List.concatMap moved hands


{-| Whether the music, judged as a piece, is no harder than the level.
A piece is easier to learn than to read at sight, so music whose grade as a piece is above the level is far beyond it for sight-reading.
-}
isWithinGrade : Int -> Candidate -> Bool
isWithinGrade level candidate =
    PieceGradeTable.ofCandidate candidate <= level


fifthsAfter : Candidate -> Fitted -> Int
fifthsAfter candidate fitted =
    List.foldl
        (\adaptation fifths ->
            case adaptation of
                Transposed { targetFifths } ->
                    targetFifths

                _ ->
                    fifths
        )
        candidate.fifths
        fitted.adaptations


{-| The key signatures a level allows for music in the given mode:
those of the mode, or, when no key stands out in the notes, those allowed in both modes, since either reading may be the right one.
-}
allowedFifths : Int -> Maybe Mode -> List Int
allowedFifths level mode =
    let
        keys =
            (Level.bounds level).keys

        isAllowed fifths each =
            List.member ( fifths, each ) keys

        suits fifths =
            case mode of
                Just only ->
                    isAllowed fifths only

                Nothing ->
                    isAllowed fifths Major && isAllowed fifths Minor
    in
    keys |> List.map Tuple.first |> List.Extra.unique |> List.filter suits


{-| Whether music in the given mode, or in either when no key stands out in its notes, may be read in the mode.
-}
isOfMode : Mode -> Maybe Mode -> Bool
isOfMode mode found =
    found |> Maybe.map (\own -> own == mode) |> Maybe.withDefault True


type alias Adapted =
    { candidate : Candidate
    , adaptations : List Adaptation
    }


{-| The candidate as it is judged against a level and moved to other keys: with one hand only, in the mode of the hand's own key,
which can differ from the whole excerpt's. A hand without a key of its own is judged in the whole excerpt's mode.
-}
asRead : Adapted -> Candidate
asRead adapted =
    let
        candidate =
            adapted.candidate

        handMode =
            candidate.patternIds |> List.filterMap Pattern.keyOfPattern |> List.head |> Maybe.map Tuple.second
    in
    case ( List.any isOneHand adapted.adaptations, handMode ) of
        ( True, Just mode ) ->
            { candidate | key = Just (Key.fromSignature mode candidate.fifths) }

        _ ->
            candidate


readingMode : Adapted -> Maybe Mode
readingMode adapted =
    Maybe.map .mode (asRead adapted).key


isOneHand : Adaptation -> Bool
isOneHand adaptation =
    case adaptation of
        OneHand _ ->
            True

        _ ->
            False


{-| Transpositions into the key signatures the level allows for the reading, smallest move first, when its own is not allowed.
-}
transpositions : Int -> Adapted -> List Adapted
transpositions level adapted =
    let
        allowed =
            allowedFifths level (readingMode adapted)
    in
    if List.member adapted.candidate.fifths allowed then
        []

    else
        allowed
            |> List.sortBy (\target -> abs (semitonesBetween adapted.candidate.fifths target))
            |> List.map (transposeTo adapted)


{-| The candidate moved into another key signature. Its pitch ranges move with it, and so do the leger lines of a hand in its usual clef, which are estimated again from the moved range.
-}
transposeTo : Adapted -> Int -> Adapted
transposeTo adapted target =
    let
        candidate =
            adapted.candidate

        semitones =
            semitonesBetween candidate.fifths target

        mode =
            readingMode adapted

        segment =
            candidate.segment

        rightRange =
            Maybe.map (shiftRange semitones) segment.rightRange

        leftRange =
            Maybe.map (shiftRange semitones) segment.leftRange
    in
    { candidate =
        { candidate
            | fifths = target
            , patternIds = withKeyPattern target mode candidate.patternIds
            , handPatternIds = Maybe.map (\ids -> { right = withKeyPattern target mode ids.right, left = withKeyPattern target mode ids.left }) candidate.handPatternIds
            , segment = { segment | rightRange = rightRange, leftRange = leftRange }
            , rightHand = Maybe.map (withLegerLinesIn RightHand rightRange) candidate.rightHand
            , leftHand = Maybe.map (withLegerLinesIn LeftHand leftRange) candidate.leftHand
        }
    , adaptations = withTransposition (Transposed { semitones = semitones, targetFifths = target }) adapted.adaptations
    }


{-| The adaptations with a transposition added after those of the music but before the choice of hand, whichever came first.
-}
withTransposition : Adaptation -> List Adaptation -> List Adaptation
withTransposition transposition adaptations =
    let
        ( ofMusic, fromHand ) =
            List.Extra.break isOneHand adaptations
    in
    ofMusic ++ transposition :: fromHand


shiftRange : Int -> ( Int, Int ) -> ( Int, Int )
shiftRange semitones ( low, high ) =
    ( low + semitones, high + semitones )


withLegerLinesIn : Hand -> Maybe ( Int, Int ) -> HandFit -> HandFit
withLegerLinesIn hand range measured =
    case ( measured.isInUsualClef, range ) of
        ( True, Just ( low, high ) ) ->
            { measured | legerLines = max (DetectPitch.legerLinesInUsualClef hand low) (DetectPitch.legerLinesInUsualClef hand high) }

        _ ->
            measured


{-| Moving the key signature by one fifth moves the music by seven semitones; the move is folded into the nearest octave.
-}
semitonesBetween : Int -> Int -> Int
semitonesBetween from to =
    let
        upward =
            modBy 12 (7 * (to - from))
    in
    if upward > 6 then
        upward - 12

    else
        upward


{-| Replaces the key pattern among the ids with that of the key with the given signature, in the mode of the key pattern it replaces.
Ids without a key pattern, such as those of a hand whose own key is not in the catalog, take the given mode, if any.
-}
withKeyPattern : Int -> Maybe Mode -> List String -> List String
withKeyPattern fifths mode ids =
    let
        keyMode =
            (List.filterMap Pattern.keyOfPattern ids |> List.map Tuple.second) ++ List.filterMap identity [ mode ] |> List.head
    in
    List.filter (\id -> Pattern.keyOfPattern id == Nothing) ids
        ++ List.filterMap (\each -> Pattern.keyPatternId ( fifths, each )) (List.filterMap identity [ keyMode ])


{-| The highest level at which an excerpt may be read with one hand.
-}
oneHandLevels : Int
oneHandLevels =
    2


{-| At Level 2 and below an excerpt for both hands may be read with the hand that carries its melody alone, or with a left hand that plays a tune of its own,
so that a bass line or an accompanying figure is never read as a tune.
The hand's part keeps only the patterns and measurements found in it alone.
-}
oneHand : Int -> Adapted -> List Adapted
oneHand level adapted =
    case ( level <= oneHandLevels, adapted.candidate.rightHand, adapted.candidate.leftHand ) of
        ( True, Just right, Just left ) ->
            List.filterMap (\hand -> keepHand hand adapted) (Melody.handsToReadAlone right left)

        _ ->
            []


keepHand : Hand -> Adapted -> Maybe Adapted
keepHand hand adapted =
    let
        candidate =
            adapted.candidate
    in
    candidate.handPatternIds
        |> Maybe.map
            (\ids ->
                { candidate = keepNotesOf hand { candidate | patternIds = idsOf hand ids }
                , adaptations = adapted.adaptations ++ [ OneHand hand ]
                }
            )


withHandPace : HandFit -> Segment -> Segment
withHandPace hand segment =
    { segment | longestLeap = hand.longestLeap, notesPerMeasure = hand.notesPerMeasure }


idsOf : Hand -> HandPatternIds -> List String
idsOf hand ids =
    case hand of
        RightHand ->
            ids.right

        LeftHand ->
            ids.left


{-| The candidate with only one hand's measurements. The segment's leap and notes per measure become the hand's, since a piece grade is worked out from them,
and so does the busiest stretch.
-}
keepNotesOf : Hand -> Candidate -> Candidate
keepNotesOf hand candidate =
    let
        ( kept, measured ) =
            case hand of
                RightHand ->
                    ( { candidate | maxNotesLeft = 0, leftHand = Nothing }, candidate.rightHand )

                LeftHand ->
                    ( { candidate | maxNotesRight = 0, rightHand = Nothing }, candidate.leftHand )
    in
    measured
        |> Maybe.map (\each -> { kept | segment = withHandPace each candidate.segment, busiestHalfNote = each.busiestHalfNote })
        |> Maybe.withDefault kept
