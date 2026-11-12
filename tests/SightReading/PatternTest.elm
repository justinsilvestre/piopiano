module SightReading.PatternTest exposing (suite)

import Expect
import Fixtures exposing (inTime, step, valued)
import List.Extra
import PartFixtures
import Score.Hand exposing (Hand(..))
import Score.Key as Key exposing (Key)
import Score.KeySignature exposing (Mode(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Step)
import SightReading.Level as Level
import SightReading.Pattern as Pattern exposing (Kind(..), Pattern)
import Test exposing (Test, describe, test)


suite : Test
suite =
    describe "SightReading.Pattern"
        [ describe "catalog"
            [ test "gives every pattern its own id" <|
                \_ ->
                    List.map .id Pattern.catalog
                        |> List.Extra.allDifferent
                        |> Expect.equal True
            , test "holds every agreed id at its level" <|
                \_ ->
                    expectedLevels
                        |> List.filter (\( id, level ) -> Maybe.map .level (Pattern.byId id) /= Just level)
                        |> Expect.equal []
            , test "names patterns in ABRSM's wording" <|
                \_ ->
                    expectedNames
                        |> List.filter (\( id, name ) -> Maybe.map .name (Pattern.byId id) /= Just name)
                        |> Expect.equal []
            , test "marks as the app's own judgment only the patterns it orders itself" <|
                \_ ->
                    List.filter .ownJudgment Pattern.catalog
                        |> List.map .id
                        |> Expect.equal [ "leaps-beyond-a-fifth", "leger-lines", "double-notes", "thirty-second-notes" ]
            , test "holds nothing beyond the agreed ids" <|
                \_ ->
                    List.length Pattern.catalog
                        |> Expect.equal (List.length expectedLevels)
            ]
        , describe "keyPatternId"
            [ test "names the pattern for G minor" <|
                \_ -> Pattern.keyPatternId ( -2, Minor ) |> Expect.equal (Just "key-g-minor")
            , test "names the pattern for F-sharp minor" <|
                \_ -> Pattern.keyPatternId ( 3, Minor ) |> Expect.equal (Just "key-f-sharp-minor")
            , test "names no pattern for a key no level allows" <|
                \_ -> Pattern.keyPatternId ( 5, Minor ) |> Expect.equal Nothing
            , test "names a pattern for every key a level allows" <|
                \_ ->
                    Level.all
                        |> List.concatMap Level.newKeys
                        |> List.filter (\key -> Pattern.keyPatternId key == Nothing)
                        |> Expect.equal []
            ]
        , describe "key patterns"
            [ test "are named as their keys" <|
                \_ ->
                    Pattern.byId "key-b-flat-major"
                        |> Maybe.map .name
                        |> Expect.equal (Just "B♭ major")
            , test "are each introduced at the first level whose bounds allow their key" <|
                \_ ->
                    keyPatterns
                        |> List.filter (\( pattern, key ) -> List.Extra.find (\level -> List.member key (Level.bounds level).keys) Level.all /= Just pattern.level)
                        |> List.map (Tuple.first >> .id)
                        |> Expect.equal []
            ]
        , describe "forLevel"
            [ test "lists the patterns a level introduces in catalog order" <|
                \_ ->
                    List.map .id (Pattern.forLevel 2)
                        |> Expect.equal [ "key-d-major", "key-e-minor", "key-g-minor", "whole-notes", "dotted-quarter-eighth", "ties", "hands-together" ]
            ]
        , describe "omittedAt"
            [ test "lists the patterns a level leaves out of practice" <|
                \_ ->
                    List.map (Tuple.first >> .id) (Pattern.omittedAt 6)
                        |> Expect.equal [ "time-5-8", "time-5-4" ]
            , test "lists whole-measure rests and staccato as the Initial level's patterns left out of practice" <|
                \_ ->
                    List.map (Tuple.first >> .id) (Pattern.omittedAt 0)
                        |> Expect.equal [ "whole-measure-rests", "staccato" ]
            , test "lists accents as Level 1's pattern left out of practice" <|
                \_ ->
                    List.map (Tuple.first >> .id) (Pattern.omittedAt 1)
                        |> Expect.equal [ "accents" ]
            , test "lists fermata and tenuto as Level 4's patterns left out of practice" <|
                \_ ->
                    List.map (Tuple.first >> .id) (Pattern.omittedAt 4)
                        |> Expect.equal [ "fermata", "tenuto" ]
            , test "lists tempo changes among Level 7's patterns left out of practice" <|
                \_ ->
                    List.map (Tuple.first >> .id) (Pattern.omittedAt 7)
                        |> Expect.equal [ "tempo-changes", "time-7-8", "time-7-4" ]
            ]
        , describe "byId"
            [ test "finds a pattern with its kind" <|
                \_ ->
                    Pattern.byId "two-note-chords"
                        |> Maybe.map .kind
                        |> Expect.equal (Just Chords)
            , test "finds nothing for an unknown id" <|
                \_ ->
                    Pattern.byId "kazoo-solo"
                        |> Expect.equal Nothing
            ]
        , describe "covers"
            [ test "covers every struck note of a tune with the key pattern of its key" <|
                \_ ->
                    Pattern.covers "key-g-minor" gMinorTune
                        |> List.length
                        |> Expect.equal 8
            , test "covers every struck note of the G-minor piece that the pattern finders are compared on" <|
                \_ ->
                    Pattern.covers "key-g-minor" PartFixtures.inGMinor
                        |> List.length
                        |> Expect.equal 16
            , test "covers nothing of a tune with the key pattern of the other key of its key signature" <|
                \_ ->
                    Pattern.covers "key-b-flat-major" gMinorTune
                        |> Expect.equal []
            , test "covers nothing for a pattern that is not detected yet" <|
                \_ ->
                    Pattern.covers "syncopation" dottedTune
                        |> Expect.equal []
            ]
        , describe "present"
            [ test "names the patterns of a dotted-quarter tune in 3/4, too short for its key to be found" <|
                \_ ->
                    Pattern.present dottedTune
                        |> Expect.equal [ "quarter-notes", "eighth-notes", "time-3-4", "dotted-quarter-eighth" ]
            ]
        , describe "presentWithin"
            [ describe "for one hand whose key has the signature of the excerpt"
                [ test "gives the key pattern of the hand's own mode" <|
                    \_ -> keyPatternsIn (Key.fromSignature Major -2) (rightHandOf PartFixtures.inGMinor) |> Expect.equal [ "key-g-minor" ]
                ]
            , describe "for one hand whose key has another signature than the excerpt's"
                [ test "gives the key pattern of the excerpt's key" <|
                    \_ -> keyPatternsIn (Key.fromSignature Major 0) (withSignature 0 (rightHandOf PartFixtures.inGMinor)) |> Expect.equal [ "key-c-major" ]
                ]
            ]
        ]


{-| G, A, and B in the right hand: a dotted quarter, an eighth, and a quarter, filling one measure of 3/4 in G major.
-}
dottedTune : List Step
dottedTune =
    [ step 0 0 [ valued Quarter 1 RightHand 67 ]
    , step 1 0.375 [ valued Eighth 0 RightHand 69 ]
    , step 2 0.5 [ valued Quarter 0 RightHand 71 ]
    ]
        |> List.map (inTime 3 4 >> inG)


{-| Two measures of 4/4 in G minor, written with two flats: a tune in the right hand over G and D in the left.
-}
gMinorTune : List Step
gMinorTune =
    [ step 0 0 [ valued Half 0 RightHand 67, valued Whole 0 LeftHand 43 ]
    , step 1 0.5 [ valued Quarter 0 RightHand 70 ]
    , step 2 0.75 [ valued Quarter 0 RightHand 74 ]
    , step 3 1 [ valued Quarter 0 RightHand 66, valued Whole 0 LeftHand 50 ]
    , step 4 1.25 [ valued Quarter 0 RightHand 67 ]
    , step 5 1.5 [ valued Half 0 RightHand 62 ]
    ]
        |> List.map (\given -> { given | keySignature = { fifths = -2, mode = Nothing } })


inG : Step -> Step
inG given =
    { given | keySignature = { fifths = 1, mode = Nothing } }


keyPatterns : List ( Pattern, ( Int, Mode ) )
keyPatterns =
    List.filterMap (\pattern -> Pattern.keyOfPattern pattern.id |> Maybe.map (Tuple.pair pattern)) Pattern.catalog


expectedLevels : List ( String, Int )
expectedLevels =
    List.map (\id -> ( id, 0 )) [ "key-c-major", "key-d-minor", "time-4-4", "time-2-4", "half-notes", "quarter-notes", "eighth-notes", "whole-measure-rests", "staccato" ]
        ++ List.map (\id -> ( id, 1 )) [ "key-g-major", "key-f-major", "key-a-minor", "time-3-4", "dotted-half-notes", "eighth-note-runs", "half-rests", "quarter-rests", "accidentals", "accents" ]
        ++ List.map (\id -> ( id, 2 )) [ "key-d-major", "key-e-minor", "key-g-minor", "whole-notes", "dotted-quarter-eighth", "ties", "hands-together" ]
        ++ List.map (\id -> ( id, 3 )) [ "key-a-major", "key-b-flat-major", "key-e-flat-major", "key-b-minor", "time-3-8", "dotted-eighth-sixteenth", "sixteenth-notes", "eighth-rests", "two-note-chords", "outside-five-finger-position", "leaps-beyond-a-fifth", "leger-lines" ]
        ++ List.map (\id -> ( id, 4 )) [ "pickup", "chromatic-notes", "fermata", "tenuto", "time-6-8" ]
        ++ List.map (\id -> ( id, 5 )) [ "key-e-major", "key-a-flat-major", "key-f-sharp-minor", "key-c-minor", "four-part-chords", "syncopation" ]
        ++ List.map (\id -> ( id, 6 )) [ "key-c-sharp-minor", "key-f-minor", "triplets", "clef-changes", "time-9-8", "time-5-8", "time-5-4" ]
        ++ List.map (\id -> ( id, 7 )) [ "tempo-changes", "octave-sign", "time-7-8", "time-7-4", "double-notes" ]
        ++ List.map (\id -> ( id, 8 )) [ "three-part-chords", "spread-chords", "ornaments", "key-b-major", "key-d-flat-major", "time-12-8", "thirty-second-notes" ]


expectedNames : List ( String, String )
expectedNames =
    [ ( "eighth-notes", "Eighth notes in pairs" )
    , ( "accidentals", "Accidentals in minor keys" )
    , ( "leaps-beyond-a-fifth", "Leaps beyond a fifth" )
    , ( "dotted-quarter-eighth", "Dotted quarter and eighth" )
    , ( "dotted-eighth-sixteenth", "Dotted eighth and sixteenth" )
    , ( "outside-five-finger-position", "Leaving five-finger position" )
    , ( "four-part-chords", "Four-note chords between the hands" )
    , ( "octave-sign", "Octave signs" )
    , ( "double-notes", "Runs of thirds or sixths" )
    ]


keyPatternsIn : Key -> List Step -> List String
keyPatternsIn excerptKey steps =
    Pattern.presentWithin (Just excerptKey) steps |> List.filter (String.startsWith "key-")


rightHandOf : List Step -> List Step
rightHandOf =
    List.map (\step -> { step | notes = List.filter (\note -> note.hand == RightHand) step.notes })


withSignature : Int -> List Step -> List Step
withSignature fifths =
    List.map (\step -> { step | keySignature = { fifths = fifths, mode = Nothing } })
