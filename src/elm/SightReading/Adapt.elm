module SightReading.Adapt exposing (Fitted, toLevel)

{-| Fits a candidate excerpt to a level, adapting it when the intact excerpt does not fit.
Adaptations are tried in order of preference: none, then a transposition, then one hand only, then both.
-}

import Score.Hand exposing (Hand(..))
import Score.KeySignature exposing (Mode(..))
import SightReading.Analysis as Analysis exposing (Candidate)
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
    let
        intact =
            { candidate = candidate, adaptations = [] }

        transposed =
            transpositions level intact

        oneHanded =
            List.concatMap (oneHand level) (intact :: transposed)
    in
    (intact :: transposed ++ oneHanded)
        |> List.filter (\each -> Level.fits level each.candidate.patternIds (Analysis.fit each.candidate))
        |> List.head
        |> Maybe.map (\each -> { adaptations = each.adaptations, patternIds = each.candidate.patternIds })


type alias Adapted =
    { candidate : Candidate
    , adaptations : List Adaptation
    }


{-| Transpositions into the level's keys of the same mode, smallest move first, when the candidate's own key is not allowed.
-}
transpositions : Int -> Adapted -> List Adapted
transpositions level adapted =
    let
        mode =
            adapted.candidate.key |> Maybe.map .mode |> Maybe.withDefault Major

        allowed =
            (Level.bounds level).keys
    in
    if List.member ( adapted.candidate.fifths, mode ) allowed then
        []

    else
        allowed
            |> List.filter (\( _, keyMode ) -> keyMode == mode)
            |> List.map Tuple.first
            |> List.sortBy (\target -> abs (semitonesBetween adapted.candidate.fifths target))
            |> List.map (transposeTo adapted)


transposeTo : Adapted -> Int -> Adapted
transposeTo adapted target =
    let
        candidate =
            adapted.candidate
    in
    { candidate = { candidate | fifths = target, patternIds = List.map (swapKeyPattern candidate.fifths target) candidate.patternIds }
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


swapKeyPattern : Int -> Int -> String -> String
swapKeyPattern from to id =
    if Just id == keyPatternId from then
        Maybe.withDefault id (keyPatternId to)

    else
        id


keyPatternId : Int -> Maybe String
keyPatternId fifths =
    let
        counts =
            [ "one", "two", "three", "four", "five" ]

        named sign plural =
            counts |> List.drop (abs fifths - 1) |> List.head |> Maybe.map (\count -> "key-" ++ count ++ "-" ++ sign ++ plural)
    in
    if fifths == 0 then
        Just "key-no-sharps-or-flats"

    else if fifths > 0 then
        named "sharp" (pluralEnding fifths)

    else
        named "flat" (pluralEnding fifths)


pluralEnding : Int -> String
pluralEnding fifths =
    if abs fifths == 1 then
        ""

    else
        "s"


{-| At Level 1 an excerpt for both hands may be read with one hand, preferring the hand that stays in a five-finger position.
-}
oneHand : Int -> Adapted -> List Adapted
oneHand level adapted =
    case ( level, adapted.candidate.segment.rightRange, adapted.candidate.segment.leftRange ) of
        ( 1, Just right, Just left ) ->
            [ ( RightHand, right ), ( LeftHand, left ) ]
                |> List.sortBy (\( _, range ) -> boolToInt (span range > fifth))
                |> List.map (\( hand, range ) -> keepHand hand range adapted)

        _ ->
            []


keepHand : Hand -> ( Int, Int ) -> Adapted -> Adapted
keepHand hand range adapted =
    let
        candidate =
            adapted.candidate
    in
    { candidate = keepNotesOf hand { candidate | patternIds = List.filter isKeptForOneHand candidate.patternIds ++ handPatterns hand range }
    , adaptations = adapted.adaptations ++ [ OneHand hand ]
    }


keepNotesOf : Hand -> Candidate -> Candidate
keepNotesOf hand candidate =
    case hand of
        RightHand ->
            { candidate | maxNotesLeft = 0 }

        LeftHand ->
            { candidate | maxNotesRight = 0 }


{-| The range patterns that one hand's notes, between the given lowest and highest MIDI numbers, are expected to show.
Leger lines are judged for the usual clefs: treble for the right hand and bass for the left.
-}
handPatterns : Hand -> ( Int, Int ) -> List String
handPatterns hand ( low, high ) =
    (if span ( low, high ) > fifth then
        "outside-five-finger-position"

     else
        "five-finger-position"
    )
        :: (if needsLegerLines hand ( low, high ) then
                [ "leger-lines" ]

            else
                []
           )


needsLegerLines : Hand -> ( Int, Int ) -> Bool
needsLegerLines hand ( low, high ) =
    case hand of
        RightHand ->
            high >= 81 || low <= 60

        LeftHand ->
            low <= 40 || high >= 60


{-| Whether a pattern of the whole excerpt still applies to one hand's part.
Patterns of how the hands play together are dropped, and the range patterns are judged again for the hand kept.
-}
isKeptForOneHand : String -> Bool
isKeptForOneHand id =
    case Pattern.byId id of
        Just pattern ->
            not (pattern.kind == Pattern.Hands || List.member id [ "five-finger-position", "outside-five-finger-position", "leger-lines" ])

        Nothing ->
            True


span : ( Int, Int ) -> Int
span ( low, high ) =
    high - low


boolToInt : Bool -> Int
boolToInt flag =
    if flag then
        1

    else
        0
