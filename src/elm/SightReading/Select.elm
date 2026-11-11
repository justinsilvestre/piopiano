module SightReading.Select exposing (Context, Role(..), Slot, Source, dailySet, extraExercise, forPattern, levelCheck, patternsInReach, remainingToday, rolePatternId)

{-| Chooses sight-reading exercises from the exercise index of every available piece:
today's set, one more exercise, an exercise for one pattern, and the level check.
Among equally good choices it picks at random, so the same seed gives the same choice.
-}

import Dict exposing (Dict)
import List.Extra
import Random
import SightReading exposing (SightReading, Sources(..), TempoPreference(..))
import SightReading.Exercise exposing (Adaptation, Exercise)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt)
import SightReading.ExerciseIndex as ExerciseIndex exposing (Entry, ExerciseIndex)
import SightReading.Level as Level
import SightReading.Pattern as Pattern
import SightReading.PatternSet as PatternSet exposing (PatternSet)
import SightReading.Standing as Standing exposing (Standing(..))
import Time


{-| How long a segment that came up in an exercise is kept out of new exercises.
-}
recentDays : Int
recentDays =
    28


{-| How far back the level check looks for patterns the user has met lately.
-}
unmetDays : Int
unmetDays =
    7


levelCheckLength : Int
levelCheckLength =
    3


{-| The fewest segments of the available pieces that must contain a pattern for it to be introduced.
With fewer, the user could not meet it in enough exercises to read it well.
-}
fewestSegmentsInReach : Int
fewestSegmentsInReach =
    5


{-| The patterns of the Initial level that nearly every excerpt at that level contains.
When choosing exercises they count as read well from the start, as patterns of a lower level do, and are never introduced in a stretch.
A stretch may contain them even while they are being worked on, so that a new user still meets the other patterns one at a time.
-}
startingPatterns : PatternSet
startingPatterns =
    PatternSet.fromIds [ "key-no-sharps-or-flats", "time-4-4", "half-notes", "quarter-notes" ]


{-| What selection needs to know about a piece that exercises can be drawn from.
-}
type alias Source =
    { pieceId : String
    , composer : String
    , isBuiltIn : Bool
    }


{-| `pieces` are the pieces exercises can be drawn from, by id; entries of the index whose piece is not among them are left out.
-}
type alias Context =
    { sightReading : SightReading
    , index : ExerciseIndex
    , pieces : Dict String Source
    , exercises : List Exercise
    , attempts : List ExerciseAttempt
    , now : Time.Posix
    , zone : Time.Zone
    }


{-| The part an exercise plays in a set. `Focus` and `Stretch` name the pattern they are chosen for.
-}
type Role
    = WarmUp
    | Focus String
    | Mixed
    | Stretch String
    | Check


{-| The pattern a focus or stretch slot is chosen for.
-}
rolePatternId : Role -> Maybe String
rolePatternId role =
    case role of
        Focus patternId ->
            Just patternId

        Stretch patternId ->
            Just patternId

        _ ->
            Nothing


{-| A chosen exercise, not yet built: the source and its measures, how it is adapted, the level it was fitted to, its tempo, and the patterns it is expected to contain.
-}
type alias Slot =
    { role : Role
    , source : Source
    , firstMeasure : Int
    , lastMeasure : Int
    , adaptations : List Adaptation
    , level : Int
    , tempoBpm : Int
    , patternIds : List String
    }


{-| Today's set: a warm-up, focus exercises, mixed exercises, and a stretch, as many as the daily goal.
A part that cannot be filled is replaced by a mixed exercise, or left out when nothing fits, so the set may be shorter.
-}
dailySet : Context -> Random.Seed -> ( List Slot, Random.Seed )
dailySet context =
    let
        rules =
            dailyRules context
    in
    choose rules (dailyWants context (pictureOf context (rules.optionsAt context.sightReading.level)))


{-| One more mixed exercise, from a piece not used today where possible.
-}
extraExercise : Context -> Random.Seed -> ( Maybe Slot, Random.Seed )
extraExercise context =
    chooseOne (singleRules context) { tries = [], fallsBackToMixed = True }


{-| One mixed exercise that contains the pattern, from a piece not used today where possible.
-}
forPattern : String -> Context -> Random.Seed -> ( Maybe Slot, Random.Seed )
forPattern patternId context =
    chooseOne (singleRules context)
        { tries = [ { level = context.sightReading.level, accepts = \_ option -> PatternSet.member patternId option.entry.patterns, roleFor = always Mixed } ]
        , fallsBackToMixed = False
        }


{-| Three exercises at the full bounds of the level, from segments the user has never seen,
each containing a pattern not met in the last week and from different pieces where possible.
-}
levelCheck : Context -> Random.Seed -> ( List Slot, Random.Seed )
levelCheck context =
    choose (checkRules context)
        (List.repeat levelCheckLength { tries = [ { level = context.sightReading.level, accepts = \_ _ -> True, roleFor = always Check } ], fallsBackToMixed = False })


{-| The patterns the user's level introduces that enough segments of the available pieces contain, in catalog order.
Only these are introduced in stretch exercises and must be read well to unlock the level check.
-}
patternsInReach : Context -> List String
patternsInReach context =
    let
        options =
            optionsByLevel context (always False) context.sightReading.level
    in
    Level.patternIds context.sightReading.level
        |> List.filter (\id -> segmentCount (List.filter (\option -> PatternSet.member id option.entry.patterns) options) >= fewestSegmentsInReach)


{-| How many distinct segments the options come from, counting the ways of fitting one segment once.
The index lists the ways of fitting one segment next to each other, so a segment is counted where it differs from the option before it.
This is much faster than collecting the distinct segments.
-}
segmentCount : List Option -> Int
segmentCount options =
    List.map2 (\previous option -> boolToInt (not (isSameSegment previous option))) options (List.drop 1 options)
        |> List.sum
        |> (+) (min 1 (List.length options))


isSameSegment : Option -> Option -> Bool
isSameSegment first second =
    first.entry.pieceId == second.entry.pieceId && first.entry.firstMeasure == second.entry.firstMeasure && first.entry.lastMeasure == second.entry.lastMeasure


{-| How many counted exercises are left to reach today's goal.
-}
remainingToday : Context -> Int
remainingToday context =
    max 0 (context.sightReading.dailyGoal - List.length (Standing.doneToday context.zone context.now context.attempts))



-- CHOOSING


type alias Option =
    { source : Source
    , entry : Entry
    }


{-| One way of filling a slot: the level to fit sources to, which fitted options it takes given the slots chosen so far, and the role it gives.
-}
type alias Try =
    { level : Int
    , accepts : List Slot -> Option -> Bool
    , roleFor : Option -> Role
    }


{-| The tries for one slot, in order of preference.
-}
type alias Want =
    { tries : List Try
    , fallsBackToMixed : Bool
    }


{-| `allows` is what every slot must keep to given those chosen before it, and `rank` orders the allowed options, lowest best.
-}
type alias Rules =
    { context : Context
    , optionsAt : Int -> List Option
    , allows : List Slot -> Option -> Bool
    , rank : List Slot -> Option -> Int
    }


choose : Rules -> List Want -> Random.Seed -> ( List Slot, Random.Seed )
choose rules wants seed =
    List.foldl (fillWant rules) ( [], seed ) wants


chooseOne : Rules -> Want -> Random.Seed -> ( Maybe Slot, Random.Seed )
chooseOne rules want seed =
    fillWant rules want ( [], seed ) |> Tuple.mapFirst List.head


fillWant : Rules -> Want -> ( List Slot, Random.Seed ) -> ( List Slot, Random.Seed )
fillWant rules want ( chosen, seed ) =
    let
        tries =
            if want.fallsBackToMixed then
                want.tries ++ [ mixedTry rules.context ]

            else
                want.tries
    in
    case List.Extra.findMap (bestFor rules chosen) tries of
        Just ( try, ( first, others ) ) ->
            Random.step (Random.uniform first others) seed
                |> Tuple.mapFirst (\option -> chosen ++ [ toSlot rules.context try option ])

        Nothing ->
            ( chosen, seed )


{-| The best-ranked options a try allows, if it allows any.
-}
bestFor : Rules -> List Slot -> Try -> Maybe ( Try, ( Option, List Option ) )
bestFor rules chosen try =
    let
        accepts =
            try.accepts chosen

        allows =
            rules.allows chosen

        rank option =
            rules.rank chosen option + alternativeRank option

        ranked =
            rules.optionsAt try.level
                |> List.filter (\option -> accepts option && allows option)
                |> List.map (\option -> ( rank option, option ))

        lowest =
            List.minimum (List.map Tuple.first ranked) |> Maybe.withDefault 0
    in
    case List.filterMap (\( each, option ) -> keepIf (each == lowest) option) ranked of
        first :: others ->
            Just ( try, ( first, others ) )

        [] ->
            Nothing


{-| Ranks a further way of fitting an excerpt, such as one transposed into another key, below every preferred way,
so that it is chosen only when no excerpt as it is preferred would do.
-}
alternativeRank : Option -> Int
alternativeRank option =
    if option.entry.isAlternative then
        100

    else
        0


keepIf : Bool -> a -> Maybe a
keepIf condition value =
    if condition then
        Just value

    else
        Nothing


mixedTry : Context -> Try
mixedTry context =
    { level = context.sightReading.level, accepts = \_ _ -> True, roleFor = always Mixed }


toSlot : Context -> Try -> Option -> Slot
toSlot context try option =
    { role = try.roleFor option
    , source = option.source
    , firstMeasure = option.entry.firstMeasure
    , lastMeasure = option.entry.lastMeasure
    , adaptations = option.entry.adaptations
    , level = try.level
    , tempoBpm = tempoFor context.sightReading try.level option.entry.tempoBpm
    , patternIds = PatternSet.toIds option.entry.patterns
    }


tempoFor : SightReading -> Int -> Int -> Int
tempoFor sightReading level written =
    case sightReading.tempoPreference of
        AsWritten ->
            written

        Relaxed ->
            Level.tempoFor level written



-- RULES


{-| A daily set keeps segments distinct and never takes two slots in a row from one piece.
It prefers the user's own pieces until two slots come from them, and then a composer other than the previous slot's.
-}
dailyRules : Context -> Rules
dailyRules context =
    let
        optionsAt =
            optionsByLevel context (isRecent context)

        ownWanted =
            min 2 (List.length (List.filter (\option -> not option.source.isBuiltIn) (optionsAt context.sightReading.level)))

        previousPiece chosen =
            List.Extra.last chosen |> Maybe.map (.source >> .pieceId) |> Maybe.withDefault ""

        previousComposer chosen =
            List.Extra.last chosen |> Maybe.map (.source >> .composer)

        ownCount chosen =
            List.length (List.filter (\slot -> not slot.source.isBuiltIn) chosen)
    in
    { context = context
    , optionsAt = optionsAt
    , allows =
        \chosen ->
            let
                previous =
                    previousPiece chosen
            in
            \option -> isNewSegment chosen option && previous /= option.source.pieceId
    , rank =
        \chosen ->
            let
                prefersOwn =
                    ownCount chosen < ownWanted

                isPreviousComposer =
                    case previousComposer chosen of
                        Just composer ->
                            \option -> option.source.composer == composer

                        Nothing ->
                            always False
            in
            \option -> (2 * boolToInt (option.source.isBuiltIn && prefersOwn)) + boolToInt (isPreviousComposer option)
    }


{-| A level check takes only segments never seen before, preferring ones with a pattern not met lately, and then pieces not yet in the check.
-}
checkRules : Context -> Rules
checkRules context =
    let
        metLately =
            context.attempts
                |> List.filter (\attempt -> isWithinDays unmetDays context attempt.startedAt)
                |> List.concatMap (.patternResults >> List.map .patternId)
                |> PatternSet.fromIds
    in
    { context = context
    , optionsAt = optionsByLevel context (always True)
    , allows = isNewSegment
    , rank =
        \chosen option ->
            (2 * boolToInt (PatternSet.isSubsetOf option.entry.patterns metLately))
                + boolToInt (List.any (\slot -> slot.source.pieceId == option.source.pieceId) chosen)
    }


{-| A single exercise prefers a piece not used today.
-}
singleRules : Context -> Rules
singleRules context =
    let
        usedToday =
            context.exercises |> List.filter (\exercise -> isSameDay context exercise.createdAt context.now) |> List.map .pieceId
    in
    { context = context
    , optionsAt = optionsByLevel context (isRecent context)
    , allows = \_ _ -> True
    , rank = \_ option -> boolToInt (List.member option.source.pieceId usedToday)
    }


isNewSegment : List Slot -> Option -> Bool
isNewSegment chosen option =
    List.all (\slot -> slot.source.pieceId /= option.source.pieceId || not (overlaps ( slot.firstMeasure, slot.lastMeasure ) ( option.entry.firstMeasure, option.entry.lastMeasure ))) chosen


{-| Whether two ranges of measures, ends included, share a measure.
-}
overlaps : ( Int, Int ) -> ( Int, Int ) -> Bool
overlaps ( firstA, lastA ) ( firstB, lastB ) =
    firstA <= lastB && firstB <= lastA


{-| The index entries of the available pieces at the levels next to and at the user's, leaving out the segments of the past exercises that `isExcluding` selects.
Because a segment used in the last four weeks is left out whatever its adaptations, so is a transposition of a segment used yesterday.
A segment of the same piece that shares a measure with a past exercise is left out as well.
-}
optionsByLevel : Context -> (Exercise -> Bool) -> Int -> List Option
optionsByLevel context isExcluding =
    let
        excluded =
            segmentsByPiece (List.filter isExcluding context.exercises)

        available =
            Dict.filter (\_ source -> context.sightReading.sources == OwnAndBuiltIn || not source.isBuiltIn) context.pieces

        optionOf entry =
            if isExcluded excluded entry then
                Nothing

            else
                Dict.get entry.pieceId available |> Maybe.map (\source -> { source = source, entry = entry })

        level =
            context.sightReading.level

        byLevel =
            List.range (level - 1) (level + 1)
                |> List.map (\each -> ( each, List.filterMap optionOf (ExerciseIndex.atLevel each context.index) ))
                |> Dict.fromList
    in
    \wanted -> Dict.get wanted byLevel |> Maybe.withDefault []


{-| The first and last measures of the exercises, by piece id.
-}
segmentsByPiece : List Exercise -> Dict String (List ( Int, Int ))
segmentsByPiece exercises =
    List.foldl
        (\exercise -> Dict.update exercise.pieceId (Maybe.withDefault [] >> (::) ( exercise.firstMeasure, exercise.lastMeasure ) >> Just))
        Dict.empty
        exercises


isExcluded : Dict String (List ( Int, Int )) -> Entry -> Bool
isExcluded excluded entry =
    case Dict.get entry.pieceId excluded of
        Just segments ->
            List.any (overlaps ( entry.firstMeasure, entry.lastMeasure )) segments

        Nothing ->
            False


isRecent : Context -> Exercise -> Bool
isRecent context exercise =
    isWithinDays recentDays context exercise.createdAt


isWithinDays : Int -> Context -> Time.Posix -> Bool
isWithinDays days context time =
    Time.posixToMillis context.now - Time.posixToMillis time < days * 24 * 60 * 60 * 1000


isSameDay : Context -> Time.Posix -> Time.Posix -> Bool
isSameDay context first second =
    dayOf context.zone first == dayOf context.zone second


dayOf : Time.Zone -> Time.Posix -> ( Int, Time.Month, Int )
dayOf zone time =
    ( Time.toYear zone time, Time.toMonth zone time, Time.toDay zone time )



-- TODAY'S SET


{-| The slots of a daily set, in order: three give a warm-up, a focus, and a stretch; more add a second focus and then mixed slots.
-}
dailyWants : Context -> Picture -> List Want
dailyWants context picture =
    let
        goal =
            context.sightReading.dailyGoal
    in
    if goal <= 3 then
        List.take goal [ warmUp context picture, firstFocus context picture, stretch context picture ]

    else
        [ warmUp context picture, firstFocus context picture, secondFocus context picture ]
            ++ List.repeat (goal - 4) (mixed context picture)
            ++ [ stretch context picture ]


{-| What the user's standings say for choosing today's set.
`workedOn` are the level's patterns being worked on, `next` the pattern to introduce, `secure` the patterns that count as read well, `met` those read well or being worked on,
and `familiar` the patterns a stretch may contain besides the one it introduces.
A pattern of a level below the user's counts as read well unless it is being worked on, so that a user who starts above the Initial level can still warm up.
-}
type alias Picture =
    { workedOn : List String
    , next : Maybe String
    , isAnyComingUp : Bool
    , secure : PatternSet
    , familiar : PatternSet
    , met : PatternSet
    }


{-| Works out the picture from the options a stretch could take today.
Of the patterns still to introduce, the next is the one the most segments among the options would introduce on its own, the first in catalog order on a tie.
-}
pictureOf : Context -> List Option -> Picture
pictureOf context options =
    let
        level =
            context.sightReading.level

        levelIds =
            Level.patternIds level

        toIntroduce =
            List.filter (\id -> not (PatternSet.member id startingPatterns)) (patternsInReach context)

        standings =
            List.range Level.first level
                |> List.concatMap Level.patternIds
                |> (\ids -> Standing.standings ids context.exercises context.attempts)
                |> Dict.fromList

        standingOf id =
            Dict.get id standings

        isSecure pattern =
            isSecureAt level (Just (introducedAt pattern)) (standingOf pattern.id)

        introducedAt pattern =
            if PatternSet.member pattern.id startingPatterns then
                Level.first - 1

            else
                pattern.level

        secure =
            Pattern.catalog |> List.filter isSecure |> List.map .id |> PatternSet.fromIds

        familiar =
            PatternSet.union secure startingPatterns

        stretchCount id =
            if standingOf id == Just ComingUp then
                segmentCount (List.filter (isStretchFor familiar id) options)

            else
                0

        byStretchCount =
            toIntroduce
                |> List.indexedMap (\position id -> ( ( negate (stretchCount id), position ), id ))
                |> List.sortBy Tuple.first
                |> List.map Tuple.second
    in
    { workedOn = List.filter (\id -> standingOf id == Just BeingWorkedOn) levelIds
    , next = Standing.nextToIntroduce byStretchCount context.exercises context.attempts
    , isAnyComingUp = List.any (\id -> standingOf id == Just ComingUp) toIntroduce
    , secure = secure
    , familiar = familiar
    , met = Pattern.catalog |> List.filter (\pattern -> isSecure pattern || standingOf pattern.id == Just BeingWorkedOn) |> List.map .id |> PatternSet.fromIds
    }


isSecureAt : Int -> Maybe Int -> Maybe Standing -> Bool
isSecureAt level patternLevel patternStanding =
    case patternLevel of
        Just introducedAt ->
            (introducedAt < level && patternStanding /= Just BeingWorkedOn) || (introducedAt == level && patternStanding == Just ReadWell)

        Nothing ->
            False


{-| A warm-up holds only patterns read well, at the bounds of the level below where there is one.
-}
warmUp : Context -> Picture -> Want
warmUp context picture =
    let
        level =
            context.sightReading.level

        allSecure _ option =
            PatternSet.isSubsetOf option.entry.patterns picture.secure
    in
    { tries =
        List.filter (\each -> each >= Level.first) [ level - 1, level ]
            |> List.map (\each -> { level = each, accepts = allSecure, roleFor = always WarmUp })
    , fallsBackToMixed = True
    }


{-| A mixed slot prefers patterns the user has already met, leaving patterns still to come for the stretch.
-}
mixed : Context -> Picture -> Want
mixed context picture =
    { tries = [ { level = context.sightReading.level, accepts = \_ option -> PatternSet.isSubsetOf option.entry.patterns picture.met, roleFor = always Mixed } ]
    , fallsBackToMixed = True
    }


firstFocus : Context -> Picture -> Want
firstFocus context picture =
    case picture.workedOn of
        first :: _ ->
            focusOn context first (\_ _ -> True)

        [] ->
            { tries = [], fallsBackToMixed = True }


{-| The second focus takes the other pattern being worked on, or the same one in another piece than the first focus.
-}
secondFocus : Context -> Picture -> Want
secondFocus context picture =
    case picture.workedOn of
        _ :: second :: _ ->
            focusOn context second (\_ _ -> True)

        [ only ] ->
            focusOn context only (\chosen option -> List.all (\slot -> slot.role /= Focus only || slot.source.pieceId /= option.source.pieceId) chosen)

        [] ->
            { tries = [], fallsBackToMixed = True }


focusOn : Context -> String -> (List Slot -> Option -> Bool) -> Want
focusOn context patternId accepts =
    { tries =
        [ { level = context.sightReading.level
          , accepts = \chosen option -> PatternSet.member patternId option.entry.patterns && accepts chosen option
          , roleFor = always (Focus patternId)
          }
        ]
    , fallsBackToMixed = True
    }


{-| A stretch introduces the next pattern among patterns read well.
When the level has no pattern left to introduce, it previews the next level, or is left out at the top level.
-}
stretch : Context -> Picture -> Want
stretch context picture =
    let
        level =
            context.sightReading.level
    in
    case picture.next of
        Just next ->
            let
                isStretch =
                    isStretchFor picture.familiar next
            in
            { tries =
                [ { level = level
                  , accepts = \_ option -> isStretch option
                  , roleFor = always (Stretch next)
                  }
                ]
            , fallsBackToMixed = True
            }

        Nothing ->
            if picture.isAnyComingUp then
                { tries = [], fallsBackToMixed = True }

            else
                { tries = List.filter (\_ -> level < Level.last) [ preview (level + 1) ], fallsBackToMixed = False }


{-| Whether the option contains the pattern and otherwise only familiar patterns.
-}
isStretchFor : PatternSet -> String -> Option -> Bool
isStretchFor familiar patternId =
    let
        allowed =
            PatternSet.union (PatternSet.fromIds [ patternId ]) familiar
    in
    \option -> PatternSet.member patternId option.entry.patterns && PatternSet.isSubsetOf option.entry.patterns allowed


preview : Int -> Try
preview level =
    let
        introduced =
            PatternSet.fromIds (Level.patternIds level)

        newPattern option =
            List.head (PatternSet.toIds (PatternSet.intersect introduced option.entry.patterns))
    in
    { level = level
    , accepts = \_ option -> newPattern option /= Nothing
    , roleFor = \option -> Stretch (Maybe.withDefault "" (newPattern option))
    }


boolToInt : Bool -> Int
boolToInt flag =
    if flag then
        1

    else
        0
