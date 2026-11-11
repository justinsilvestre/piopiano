module SightReading.SelectTest exposing (suite)

import Dict
import Expect
import Fixtures
import Random
import Score.Hand exposing (Hand(..))
import Score.Key as Key
import Score.KeySignature exposing (Mode(..))
import SightReading
import SightReading.Analysis as Analysis exposing (Candidate)
import SightReading.Exercise exposing (Adaptation(..), Exercise)
import SightReading.ExerciseAttempt as ExerciseAttempt exposing (ExerciseAttempt)
import SightReading.ExerciseIndex as ExerciseIndex
import SightReading.Level as Level
import SightReading.PieceIndex as PieceIndex
import SightReading.Select as Select exposing (Context, Role(..), Slot)
import Test exposing (Test, describe, test)
import Time


suite : Test
suite =
    describe "SightReading.Select"
        [ adaptationTests
        , tempoTests
        , exclusionTests
        , roleTests
        , stretchTests
        , varietyTests
        , levelCheckTests
        , singleTests
        , reachTests
        , test "rolePatternId names the pattern a stretch is chosen for" <|
            \_ ->
                Select.rolePatternId (Stretch "ties")
                    |> Expect.equal (Just "ties")
        , test "remainingToday counts down the daily goal by today's counted attempts" <|
            \_ ->
                { emptyContext | attempts = [ attemptOn "old" 0 [], attemptOn "old" 0 [], asRepeat (attemptOn "old" 0 []), attemptOn "old" 1 [] ] }
                    |> Select.remainingToday
                    |> Expect.equal 3
        ]



-- FIXTURES


{-| A candidate excerpt of a piece, with what selection needs to know about the piece.
-}
type alias Fixture =
    { pieceId : String
    , composer : String
    , isBuiltIn : Bool
    , candidate : Candidate
    }


basics : List String
basics =
    [ "key-no-sharps-or-flats", "time-4-4", "quarter-notes" ]


{-| An own source in the right hand within a fifth, four measures of 4/4 at 100 quarter notes per minute, in the major key of the given signature.
-}
source : String -> String -> Int -> List String -> ( Int, Int ) -> Fixture
source pieceId composer fifths patternIds ( first, last ) =
    { pieceId = pieceId
    , composer = composer
    , isBuiltIn = False
    , candidate =
        { segment = { firstMeasure = first, lastMeasure = last, hasPickup = False, rightRange = Just ( 66, 73 ), leftRange = Nothing, longestLeap = 2, notesPerMeasure = 4, asWritten = { longestLeap = 2, notesPerMeasure = 4 }, closure = 1, crossesSection = False, tiedIn = [], leadsOn = [] }
        , patternIds = patternIds
        , timeSignature = { beats = 4, beatType = 4 }
        , fifths = fifths
        , key = Just (Key.fromSignature Major fifths)
        , maxNotesRight = 1
        , maxNotesLeft = 0
        , tempoBpm = 100
        , handPatternIds = Nothing
        , rightHand = Just Fixtures.handFit
        , leftHand = Nothing
        , busiestHalfNote = 2
        , fingerprint = 0
        , variants = Analysis.noVariants
        }
    }


plain : String -> Fixture
plain pieceId =
    source pieceId ("composer of " ++ pieceId) 0 basics ( 0, 3 )


overlapping : String -> ( Int, Int ) -> Fixture
overlapping pieceId measures =
    source pieceId ("composer of " ++ pieceId) 0 basics measures


with : List String -> String -> Fixture
with added pieceId =
    source pieceId ("composer of " ++ pieceId) 0 (basics ++ added) ( 0, 3 )


builtIn : Fixture -> Fixture
builtIn given =
    { given | isBuiltIn = True }


inMinor : Fixture -> Fixture
inMinor given =
    let
        candidate =
            given.candidate
    in
    { given | candidate = { candidate | key = Just (Key.fromSignature Minor candidate.fifths) } }


{-| Gives the left hand chords of three notes.
-}
withLeftChords : Fixture -> Fixture
withLeftChords given =
    let
        candidate =
            given.candidate
    in
    { given | candidate = { candidate | maxNotesLeft = 3 } }


{-| Has both hands play within the given ranges, the right hand a tune and the left an accompanying figure, each hand's part alone having the source's patterns in a five-finger position.
-}
withHands : ( Int, Int ) -> ( Int, Int ) -> Fixture -> Fixture
withHands right left given =
    let
        candidate =
            given.candidate

        segment =
            candidate.segment

        eachHand =
            List.filter ((/=) "hands-together") candidate.patternIds
    in
    { given | candidate = { candidate | segment = { segment | rightRange = Just right, leftRange = Just left }, handPatternIds = Just { right = eachHand, left = eachHand }, leftHand = Maybe.map (\hand -> { hand | stepwiseShare = 0 }) candidate.rightHand } }


{-| Has the left hand carry the melody and the right hand accompany it.
-}
withLeftMelody : Fixture -> Fixture
withLeftMelody given =
    let
        candidate =
            given.candidate
    in
    { given | candidate = { candidate | rightHand = candidate.leftHand, leftHand = candidate.rightHand } }


now : Time.Posix
now =
    Time.millisToPosix (100 * dayMillis + dayMillis // 2)


dayMillis : Int
dayMillis =
    24 * 60 * 60 * 1000


daysAgo : Int -> Time.Posix
daysAgo days =
    Time.millisToPosix (Time.posixToMillis now - days * dayMillis)


emptyContext : Context
emptyContext =
    let
        sightReading =
            SightReading.default
    in
    { sightReading = { sightReading | level = 1 }
    , index = ExerciseIndex.empty
    , pieces = Dict.empty
    , exercises = [ history ]
    , attempts = []
    , now = now
    , zone = Time.utc
    }


{-| A context whose index holds the fixtures, fitted to each level as the analysis does.
-}
contextOf : List Fixture -> Context
contextOf fixtures =
    { emptyContext
        | index =
            fixtures
                |> List.map (\fixture -> PieceIndex.ofAnalysis { pieceId = fixture.pieceId, analyserVersion = Analysis.version, candidates = [ fixture.candidate ] })
                |> ExerciseIndex.fromPieces
        , pieces = Dict.fromList (List.map (\fixture -> ( fixture.pieceId, { pieceId = fixture.pieceId, composer = fixture.composer, isBuiltIn = fixture.isBuiltIn } )) fixtures)
    }


withExercises : List Exercise -> Context -> Context
withExercises exercises context =
    { context | exercises = exercises }


withGoal : Int -> Context -> Context
withGoal goal context =
    let
        sightReading =
            context.sightReading
    in
    { context | sightReading = { sightReading | dailyGoal = goal } }


atLevel : Int -> Context -> Context
atLevel level context =
    let
        sightReading =
            context.sightReading
    in
    { context | sightReading = { sightReading | level = level } }


{-| An old exercise from a piece that is not a source, which the attempts that set up standings refer to.
-}
history : Exercise
history =
    exerciseOf "old" (plain "elsewhere") [] 90


exerciseOf : String -> Fixture -> List Adaptation -> Int -> Exercise
exerciseOf id given adaptations days =
    { id = id
    , pieceId = given.pieceId
    , firstMeasure = given.candidate.segment.firstMeasure
    , lastMeasure = given.candidate.segment.lastMeasure
    , adaptations = adaptations
    , level = 1
    , patternIds = given.candidate.patternIds
    , tempoBpm = 72
    , musicXml = ""
    , createdAt = daysAgo days
    }


attemptOn : String -> Int -> List ( String, Float ) -> ExerciseAttempt
attemptOn exerciseId days shares =
    { id = exerciseId ++ String.fromInt days
    , exerciseId = exerciseId
    , kind = ExerciseAttempt.Daily
    , notes = 1
    , timing = Just 1
    , flow = 1
    , patternResults = List.map (\( patternId, share ) -> { patternId = patternId, correct = round (share * 10), total = 10 }) shares
    , tempoBpm = 72
    , startedAt = daysAgo days
    , durationMs = 1000
    }


asRepeat : ExerciseAttempt -> ExerciseAttempt
asRepeat attempt =
    { attempt | kind = ExerciseAttempt.Repeat }


{-| Attempts, long ago, that leave the first patterns read well and the second being worked on.
-}
standingsOf : List String -> List String -> List ExerciseAttempt
standingsOf readWell workedOn =
    List.map (\days -> attemptOn "old" (60 + days) (List.map (\id -> ( id, 1 )) readWell ++ List.map (\id -> ( id, 0.5 )) workedOn)) [ 1, 2, 3 ]


withStandings : List String -> List String -> Context -> Context
withStandings readWell workedOn context =
    { context | attempts = standingsOf readWell workedOn }


seed : Random.Seed
seed =
    Random.initialSeed 42


daily : Context -> List Slot
daily context =
    Tuple.first (Select.dailySet context seed)


extra : Context -> Maybe Slot
extra context =
    Tuple.first (Select.extraExercise context seed)


pieceIds : List Slot -> List String
pieceIds =
    List.map (.source >> .pieceId)


hasConsecutive : List a -> Bool
hasConsecutive values =
    List.map2 (==) values (List.drop 1 values) |> List.any identity



-- TESTS


adaptationTests : Test
adaptationTests =
    describe "fitting a source to the level"
        [ test "keeps a source that fits intact" <|
            \_ ->
                extra (contextOf [ plain "a" ])
                    |> Maybe.map .adaptations
                    |> Expect.equal (Just [])
        , test "transposes a source in a key the level lacks by the smallest move" <|
            \_ ->
                extra (contextOf [ source "a" "x" 4 [ "key-four-sharps", "time-4-4" ] ( 0, 3 ) ])
                    |> Maybe.map .adaptations
                    |> Expect.equal (Just [ Transposed { semitones = 1, targetFifths = -1 } ])
        , test "swaps the key-signature pattern for the target key's" <|
            \_ ->
                extra (contextOf [ source "a" "x" 2 [ "key-two-sharps", "time-4-4" ] ( 0, 3 ) ])
                    |> Maybe.map .patternIds
                    |> Expect.equal (Just [ "key-no-sharps-or-flats", "time-4-4" ])
        , test "transposes a minor source into a minor key" <|
            \_ ->
                extra (contextOf [ inMinor (source "a" "x" 1 [ "key-one-sharp", "time-4-4" ] ( 0, 3 )) ])
                    |> Maybe.map .adaptations
                    |> Expect.equal (Just [ Transposed { semitones = -2, targetFifths = -1 } ])
        , test "keeps one hand at Level 1 when the hands play together" <|
            \_ ->
                extra (contextOf [ withHands ( 62, 66 ) ( 48, 52 ) (with [ "hands-together" ] "a") ])
                    |> Maybe.map .adaptations
                    |> Expect.equal (Just [ OneHand RightHand ])
        , test "keeps the left hand when it carries the melody" <|
            \_ ->
                extra (contextOf [ withLeftMelody (withHands ( 62, 74 ) ( 48, 55 ) (with [ "hands-together" ] "a")) ])
                    |> Maybe.map .adaptations
                    |> Expect.equal (Just [ OneHand LeftHand ])
        , test "keeps the melody hand at Level 1 when the other hand plays chords" <|
            \_ ->
                extra (contextOf [ withLeftChords (withHands ( 62, 66 ) ( 48, 52 ) (plain "a")) ])
                    |> Maybe.map .adaptations
                    |> Expect.equal (Just [ OneHand RightHand ])
        , test "transposes and keeps one hand when both are needed" <|
            \_ ->
                extra (contextOf [ withHands ( 62, 66 ) ( 48, 52 ) (source "a" "x" 2 [ "key-two-sharps", "hands-together" ] ( 0, 3 )) ])
                    |> Maybe.map .adaptations
                    |> Expect.equal (Just [ Transposed { semitones = -2, targetFifths = 0 }, OneHand RightHand ])
        , test "skips a source that nothing makes fit" <|
            \_ ->
                extra (contextOf [ with [ "sixteenth-notes" ] "a" ])
                    |> Expect.equal Nothing
        ]


tempoTests : Test
tempoTests =
    describe "the tempo of a slot"
        [ test "is brought into the level's band" <|
            \_ ->
                extra (contextOf [ plain "a" ])
                    |> Maybe.map .tempoBpm
                    |> Expect.equal (Just (Level.tempoFor 1 100))
        , test "is the written tempo when the user prefers it" <|
            \_ ->
                let
                    context =
                        contextOf [ plain "a" ]

                    sightReading =
                        context.sightReading
                in
                extra { context | sightReading = { sightReading | tempoPreference = SightReading.AsWritten } }
                    |> Maybe.map .tempoBpm
                    |> Expect.equal (Just 100)
        ]


exclusionTests : Test
exclusionTests =
    describe "excluding sources"
        [ test "leaves out a segment used in the last four weeks" <|
            \_ ->
                extra (contextOf [ plain "a" ] |> withExercises [ exerciseOf "e" (plain "a") [] 27 ])
                    |> Expect.equal Nothing
        , test "allows a segment used more than four weeks ago" <|
            \_ ->
                extra (contextOf [ plain "a" ] |> withExercises [ exerciseOf "e" (plain "a") [] 29 ])
                    |> Maybe.map (.source >> .pieceId)
                    |> Expect.equal (Just "a")
        , test "leaves out a transposition of a segment used yesterday" <|
            \_ ->
                let
                    transposable =
                        source "a" "x" 2 [ "key-two-sharps", "time-4-4" ] ( 0, 3 )
                in
                extra (contextOf [ transposable ] |> withExercises [ exerciseOf "e" transposable [ Transposed { semitones = 5, targetFifths = 1 } ] 1 ])
                    |> Expect.equal Nothing
        , test "leaves out an excerpt overlapping a segment used in the last four weeks" <|
            \_ ->
                extra (contextOf [ overlapping "a" ( 8, 11 ) ] |> withExercises [ exerciseOf "e" (overlapping "a" ( 4, 11 )) [] 3 ])
                    |> Expect.equal Nothing
        , test "allows an excerpt next to a segment used in the last four weeks" <|
            \_ ->
                extra (contextOf [ overlapping "a" ( 12, 15 ) ] |> withExercises [ exerciseOf "e" (overlapping "a" ( 4, 11 )) [] 3 ])
                    |> Maybe.map (.source >> .pieceId)
                    |> Expect.equal (Just "a")
        , test "allows an overlapping excerpt of another piece" <|
            \_ ->
                extra (contextOf [ overlapping "b" ( 8, 11 ) ] |> withExercises [ exerciseOf "e" (overlapping "a" ( 4, 11 )) [] 3 ])
                    |> Maybe.map (.source >> .pieceId)
                    |> Expect.equal (Just "b")
        , test "leaves out built-in sources when the user limits sources to their own pieces" <|
            \_ ->
                let
                    context =
                        contextOf [ builtIn (plain "a") ]

                    sightReading =
                        context.sightReading
                in
                extra { context | sightReading = { sightReading | sources = SightReading.OwnPieces } }
                    |> Expect.equal Nothing
        ]


roleTests : Test
roleTests =
    let
        readWell =
            basics

        roleSources =
            [ plain "warm", with [ "dotted-half-notes" ] "b", with [ "dotted-half-notes" ] "c", with [ "dotted-half-notes" ] "d" ]
                ++ List.map (\first -> source "stretch" "s" 1 [ "key-one-sharp", "time-4-4", "quarter-notes" ] ( first, first + 3 )) [ 0, 4, 8, 12, 16 ]
    in
    describe "dailySet"
        [ test "gives five slots a warm-up, two focuses, a mixed slot, and a stretch" <|
            \_ ->
                contextOf roleSources
                    |> withStandings readWell [ "dotted-half-notes" ]
                    |> daily
                    |> List.map .role
                    |> Expect.equal [ WarmUp, Focus "dotted-half-notes", Focus "dotted-half-notes", Mixed, Stretch "key-one-sharp" ]
        , test "gives three slots a warm-up, a focus, and a stretch" <|
            \_ ->
                contextOf roleSources
                    |> withStandings readWell [ "dotted-half-notes" ]
                    |> withGoal 3
                    |> daily
                    |> List.map .role
                    |> Expect.equal [ WarmUp, Focus "dotted-half-notes", Stretch "key-one-sharp" ]
        , test "gives eight slots four mixed slots" <|
            \_ ->
                contextOf (roleSources ++ List.map (with [ "dotted-half-notes" ]) [ "e", "f", "g" ])
                    |> withStandings readWell [ "dotted-half-notes" ]
                    |> withGoal 8
                    |> daily
                    |> List.map .role
                    |> Expect.equal [ WarmUp, Focus "dotted-half-notes", Focus "dotted-half-notes", Mixed, Mixed, Mixed, Mixed, Stretch "key-one-sharp" ]
        , test "warms up at the bounds of the level below" <|
            \_ ->
                contextOf [ with [ "whole-notes" ] "level-two", plain "level-one" ]
                    |> withStandings (basics ++ [ "whole-notes" ]) []
                    |> atLevel 2
                    |> withGoal 3
                    |> daily
                    |> List.head
                    |> Maybe.map .level
                    |> Expect.equal (Just 1)
        , test "focuses on each of two patterns being worked on" <|
            \_ ->
                contextOf [ plain "warm", with [ "dotted-half-notes" ] "b", with [ "half-rests" ] "c", plain "d", plain "e" ]
                    |> withStandings readWell [ "dotted-half-notes", "half-rests" ]
                    |> daily
                    |> List.take 3
                    |> List.map .role
                    |> Expect.equal [ WarmUp, Focus "dotted-half-notes", Focus "half-rests" ]
        , test "takes the second focus on the same pattern from another piece" <|
            \_ ->
                contextOf [ plain "warm", source "p" "x" 0 (basics ++ [ "dotted-half-notes" ]) ( 0, 3 ), source "p" "x" 0 (basics ++ [ "dotted-half-notes" ]) ( 8, 11 ), with [ "dotted-half-notes" ] "q" ]
                    |> withStandings readWell [ "dotted-half-notes" ]
                    |> daily
                    |> List.filter (\slot -> slot.role == Focus "dotted-half-notes")
                    |> pieceIds
                    |> hasConsecutive
                    |> Expect.equal False
        , test "fills a part it cannot fill with a mixed slot" <|
            \_ ->
                contextOf (List.map (with [ "half-rests", "quarter-rests" ]) [ "a", "b", "c", "d", "e" ])
                    |> daily
                    |> List.map .role
                    |> Expect.equal (List.repeat 5 Mixed)
        , test "is shorter rather than repeating a segment" <|
            \_ ->
                contextOf [ plain "a", plain "b" ]
                    |> daily
                    |> List.length
                    |> Expect.equal 2
        , test "takes only one of two overlapping excerpts of a piece" <|
            \_ ->
                contextOf [ overlapping "a" ( 4, 11 ), plain "b", overlapping "a" ( 8, 11 ) ]
                    |> daily
                    |> pieceIds
                    |> List.filter ((==) "a")
                    |> List.length
                    |> Expect.atMost 1
        , test "previews the next level when nothing is left to introduce" <|
            \_ ->
                contextOf (List.map plain [ "a", "b", "c", "d" ] ++ [ with [ "whole-notes" ] "next" ])
                    |> withStandings (Level.patternIds 1) []
                    |> daily
                    |> List.map .role
                    |> List.reverse
                    |> List.head
                    |> Expect.equal (Just (Stretch "whole-notes"))
        , test "leaves out the stretch when nothing is left to introduce and nothing fits the next level" <|
            \_ ->
                contextOf (List.map plain [ "a", "b", "c", "d", "e", "f" ])
                    |> withStandings (List.concatMap Level.patternIds [ 1, 2, 3 ]) []
                    |> atLevel 3
                    |> daily
                    |> List.length
                    |> Expect.equal 4
        ]


stretchTests : Test
stretchTests =
    let
        stretchRole context =
            daily context |> List.reverse |> List.head |> Maybe.map .role
    in
    describe "the stretch of dailySet"
        [ test "introduces the pattern with the most excerpts that would be stretches" <|
            \_ ->
                contextOf (piecesInKeyOneSharp 5 ++ piecesWith 6 "quarter-rests")
                    |> withStandings basics []
                    |> stretchRole
                    |> Expect.equal (Just (Stretch "quarter-rests"))
        , test "introduces patterns in catalog order when they have as many stretches" <|
            \_ ->
                contextOf (piecesInKeyOneSharp 5 ++ piecesWith 5 "quarter-rests")
                    |> withStandings basics []
                    |> stretchRole
                    |> Expect.equal (Just (Stretch "key-one-sharp"))
        , test "counts only excerpts whose other patterns are read well" <|
            \_ ->
                contextOf (piecesInKeyOneSharp 5 ++ List.map (with [ "quarter-rests", "half-rests" ] << String.fromInt) (List.range 1 6))
                    |> withStandings basics []
                    |> stretchRole
                    |> Expect.equal (Just (Stretch "key-one-sharp"))
        , test "may hold the Initial level's basics while they are being worked on" <|
            \_ ->
                contextOf (piecesWithEighthPairs 5)
                    |> withStandings [] [ "quarter-notes" ]
                    |> atLevel 0
                    |> stretchRole
                    |> Expect.equal (Just (Stretch "eighth-notes"))
        , test "warms up on the Initial level's basics from the start" <|
            \_ ->
                contextOf (List.map (plain >> inKeyNotePosition) [ "a", "b", "c", "d" ] ++ piecesWithEighthPairs 5)
                    |> atLevel 0
                    |> daily
                    |> List.head
                    |> Maybe.map .role
                    |> Expect.equal (Just WarmUp)
        , test "takes the Initial level's basics as met from the start" <|
            \_ ->
                contextOf (List.map (plain >> inKeyNotePosition) [ "a", "b", "c", "d" ] ++ piecesWithEighthPairs 5)
                    |> atLevel 0
                    |> stretchRole
                    |> Expect.equal (Just (Stretch "eighth-notes"))
        ]


{-| As many pieces as given, each with one segment containing the basics and eighth notes in pairs, in the five-finger position of C major.
-}
piecesWithEighthPairs : Int -> List Fixture
piecesWithEighthPairs count =
    List.map (\n -> inKeyNotePosition (with [ "eighth-notes" ] ("eighths-" ++ String.fromInt n))) (List.range 1 count)


{-| Has the right hand play from middle C up to the G above, the five-finger position of C major.
-}
inKeyNotePosition : Fixture -> Fixture
inKeyNotePosition given =
    let
        candidate =
            given.candidate

        segment =
            candidate.segment
    in
    { given | candidate = { candidate | segment = { segment | rightRange = Just ( 60, 67 ) } } }


{-| As many pieces as given, each with one segment containing the basics in G major.
-}
piecesInKeyOneSharp : Int -> List Fixture
piecesInKeyOneSharp count =
    List.map (\n -> source ("sharp-" ++ String.fromInt n) "s" 1 [ "key-one-sharp", "time-4-4", "quarter-notes" ] ( 0, 3 )) (List.range 1 count)


varietyTests : Test
varietyTests =
    describe "dailySet varies its sources"
        [ test "never takes two slots in a row from one piece" <|
            \_ ->
                contextOf [ source "p" "x" 0 basics ( 0, 3 ), source "p" "x" 0 basics ( 4, 7 ), source "p" "x" 0 basics ( 8, 11 ), plain "q", plain "r" ]
                    |> daily
                    |> pieceIds
                    |> hasConsecutive
                    |> Expect.equal False
        , test "prefers a composer other than the previous slot's" <|
            \_ ->
                contextOf [ source "a" "Bach" 0 basics ( 0, 3 ), source "b" "Bach" 0 basics ( 0, 3 ), source "c" "Mozart" 0 basics ( 0, 3 ), source "d" "Mozart" 0 basics ( 0, 3 ) ]
                    |> withGoal 4
                    |> daily
                    |> List.map (.source >> .composer)
                    |> hasConsecutive
                    |> Expect.equal False
        , test "takes at least two slots from the user's own pieces" <|
            \_ ->
                contextOf (List.map plain [ "a", "b", "c", "d", "e" ] ++ List.map (plain >> builtIn) [ "f", "g", "h", "i", "j" ])
                    |> daily
                    |> List.filter (not << .isBuiltIn << .source)
                    |> List.length
                    |> Expect.atLeast 2
        , test "gives the same set for the same seed" <|
            \_ ->
                let
                    context =
                        contextOf (List.map plain [ "a", "b", "c", "d", "e", "f", "g", "h" ])
                in
                Select.dailySet context (Random.initialSeed 7)
                    |> Expect.equal (Select.dailySet context (Random.initialSeed 7))
        ]


levelCheckTests : Test
levelCheckTests =
    let
        check context =
            Tuple.first (Select.levelCheck context seed)
    in
    describe "levelCheck"
        [ test "gives three check slots" <|
            \_ ->
                contextOf (List.map plain [ "a", "b", "c", "d" ])
                    |> check
                    |> List.map .role
                    |> Expect.equal [ Check, Check, Check ]
        , test "fits the slots to the level's own bounds" <|
            \_ ->
                contextOf (List.map (with [ "whole-notes" ]) [ "a", "b", "c" ])
                    |> atLevel 2
                    |> check
                    |> List.map .level
                    |> Expect.equal [ 2, 2, 2 ]
        , test "leaves out every segment the user has seen" <|
            \_ ->
                contextOf (List.map plain [ "a", "b", "c", "d" ])
                    |> withExercises [ exerciseOf "e" (plain "a") [] 200 ]
                    |> check
                    |> pieceIds
                    |> List.member "a"
                    |> Expect.equal False
        , test "prefers segments with a pattern not met in the last week" <|
            \_ ->
                contextOf (List.map plain [ "a", "b", "c" ] ++ List.map (with [ "eighth-notes" ]) [ "d", "e", "f" ])
                    |> (\context -> { context | attempts = [ attemptOn "old" 3 (List.map (\id -> ( id, 1 )) basics) ] })
                    |> check
                    |> List.all (\slot -> List.member "eighth-notes" slot.patternIds)
                    |> Expect.equal True
        , test "takes the slots from different pieces" <|
            \_ ->
                contextOf [ source "p" "x" 0 basics ( 0, 3 ), source "p" "x" 0 basics ( 4, 7 ), source "p" "x" 0 basics ( 8, 11 ), plain "q", plain "r" ]
                    |> check
                    |> pieceIds
                    |> List.sort
                    |> Expect.equal [ "p", "q", "r" ]
        ]


singleTests : Test
singleTests =
    describe "single exercises"
        [ test "forPattern takes a source containing the pattern" <|
            \_ ->
                Select.forPattern "eighth-notes" (contextOf [ plain "a", with [ "eighth-notes" ] "b", plain "c" ]) seed
                    |> Tuple.first
                    |> Maybe.map (.source >> .pieceId)
                    |> Expect.equal (Just "b")
        , test "forPattern prefers a piece not used today" <|
            \_ ->
                Select.forPattern "eighth-notes"
                    (contextOf [ source "p" "x" 0 (basics ++ [ "eighth-notes" ]) ( 0, 3 ), with [ "eighth-notes" ] "q" ]
                        |> withExercises [ exerciseOf "e" (source "p" "x" 0 basics ( 4, 7 )) [] 0 ]
                    )
                    seed
                    |> Tuple.first
                    |> Maybe.map (.source >> .pieceId)
                    |> Expect.equal (Just "q")
        , test "extraExercise gives a mixed slot" <|
            \_ ->
                extra (contextOf [ plain "a" ])
                    |> Maybe.map .role
                    |> Expect.equal (Just Mixed)
        ]


reachTests : Test
reachTests =
    describe "patternsInReach"
        [ test "includes a pattern of the level that five segments contain" <|
            \_ ->
                Select.patternsInReach (contextOf (piecesWith 5 "quarter-rests"))
                    |> List.member "quarter-rests"
                    |> Expect.equal True
        , test "leaves out a pattern of the level that fewer than five segments contain" <|
            \_ ->
                Select.patternsInReach (contextOf (piecesWith 4 "quarter-rests"))
                    |> List.member "quarter-rests"
                    |> Expect.equal False
        , test "leaves out a pattern no segment contains" <|
            \_ ->
                Select.patternsInReach (contextOf (piecesWith 5 "quarter-rests"))
                    |> List.member "half-rests"
                    |> Expect.equal False
        ]


{-| As many pieces as given, each with one segment containing the basics and the pattern.
-}
piecesWith : Int -> String -> List Fixture
piecesWith count patternId =
    List.map (\n -> with [ patternId ] ("piece-" ++ String.fromInt n)) (List.range 1 count)
