module SightReading.Adapt exposing (Fitted, inNewKeys, toLevel)

{-| Fits a candidate excerpt to a level, adapting it when the intact excerpt does not fit.
Adaptations are tried in order of preference: none, then a transposition, then one hand only, then both.
-}

import List.Extra
import Score.Hand exposing (Hand(..))
import Score.KeySignature exposing (Mode(..))
import SightReading.Analysis as Analysis exposing (Candidate, HandPatternIds)
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Level as Level
import SightReading.Pattern as Pattern


{-| The widest span, in semitones, of a five-finger position.
-}
fifth : Int
fifth =
    7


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
    if Level.fitsShape level (Analysis.fit candidate) then
        adaptTo level candidate

    else
        Nothing


adaptTo : Int -> Candidate -> Maybe Fitted
adaptTo level candidate =
    let
        intact =
            { candidate = candidate, adaptations = [] }
    in
    firstFitting level (intact :: transpositions level intact)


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
        let
            intact =
                { candidate = candidate, adaptations = [] }
        in
        Level.newKeys level
            |> List.filter (\( fifths, keyMode ) -> isOfMode keyMode candidate && List.member fifths (allowedFifths level candidate) && Just fifths /= firstFifths)
            |> List.map Tuple.first
            |> List.Extra.unique
            |> List.filterMap (\fifths -> firstFitting level [ transposeTo intact fifths ])


{-| The first of the ways of reading the given versions, each as written or then with one hand, that fits the level.
-}
firstFitting : Int -> List Adapted -> Maybe Fitted
firstFitting level versions =
    (versions ++ List.concatMap (oneHand level) versions)
        |> List.Extra.find (\each -> Level.fits level each.candidate.patternIds (Analysis.fit each.candidate))
        |> Maybe.map (\each -> { adaptations = each.adaptations, patternIds = each.candidate.patternIds })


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


{-| The key signatures a level allows for the candidate: those of its mode,
or, when no key stands out in its notes, those allowed in both modes, since either reading may be the right one.
-}
allowedFifths : Int -> Candidate -> List Int
allowedFifths level candidate =
    let
        keys =
            (Level.bounds level).keys

        isAllowed fifths mode =
            List.member ( fifths, mode ) keys

        suits fifths =
            case candidate.key of
                Just key ->
                    isAllowed fifths key.mode

                Nothing ->
                    isAllowed fifths Major && isAllowed fifths Minor
    in
    keys |> List.map Tuple.first |> List.Extra.unique |> List.filter suits


{-| Whether the candidate may be read in the given mode: its own, or either when no key stands out in its notes.
-}
isOfMode : Mode -> Candidate -> Bool
isOfMode mode candidate =
    candidate.key |> Maybe.map (\key -> key.mode == mode) |> Maybe.withDefault True


type alias Adapted =
    { candidate : Candidate
    , adaptations : List Adaptation
    }


{-| Transpositions into the key signatures the level allows for the candidate, smallest move first, when its own is not allowed.
-}
transpositions : Int -> Adapted -> List Adapted
transpositions level adapted =
    let
        allowed =
            allowedFifths level adapted.candidate
    in
    if List.member adapted.candidate.fifths allowed then
        []

    else
        allowed
            |> List.sortBy (\target -> abs (semitonesBetween adapted.candidate.fifths target))
            |> List.map (transposeTo adapted)


transposeTo : Adapted -> Int -> Adapted
transposeTo adapted target =
    let
        candidate =
            adapted.candidate
    in
    { candidate =
        { candidate
            | fifths = target
            , patternIds = withKeyPattern target candidate.patternIds
            , handPatternIds = Maybe.map (\ids -> { right = withKeyPattern target ids.right, left = withKeyPattern target ids.left }) candidate.handPatternIds
        }
    , adaptations = adapted.adaptations ++ [ Transposed { semitones = semitonesBetween candidate.fifths target, targetFifths = target } ]
    }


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


{-| Replaces the key-signature pattern among the ids with the one for the given signature.
-}
withKeyPattern : Int -> List String -> List String
withKeyPattern fifths ids =
    List.filter (\id -> not (List.member id keySignaturePatterns)) ids ++ List.filterMap identity [ Pattern.keySignaturePatternId fifths ]


keySignaturePatterns : List String
keySignaturePatterns =
    List.range -7 7 |> List.filterMap Pattern.keySignaturePatternId


{-| The highest level at which an excerpt may be read with one hand.
-}
oneHandLevels : Int
oneHandLevels =
    2


{-| At Levels 1 and 2 an excerpt for both hands may be read with one hand, preferring the hand that stays in a five-finger position.
The hand's part keeps only the patterns found in it alone.
-}
oneHand : Int -> Adapted -> List Adapted
oneHand level adapted =
    case ( level <= oneHandLevels, adapted.candidate.segment.rightRange, adapted.candidate.segment.leftRange ) of
        ( True, Just right, Just left ) ->
            [ ( RightHand, right ), ( LeftHand, left ) ]
                |> List.sortBy (\( _, range ) -> boolToInt (span range > fifth))
                |> List.filterMap (\( hand, _ ) -> keepHand hand adapted)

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


idsOf : Hand -> HandPatternIds -> List String
idsOf hand ids =
    case hand of
        RightHand ->
            ids.right

        LeftHand ->
            ids.left


keepNotesOf : Hand -> Candidate -> Candidate
keepNotesOf hand candidate =
    case hand of
        RightHand ->
            { candidate | maxNotesLeft = 0 }

        LeftHand ->
            { candidate | maxNotesRight = 0 }


span : ( Int, Int ) -> Int
span ( low, high ) =
    high - low


boolToInt : Bool -> Int
boolToInt flag =
    if flag then
        1

    else
        0
