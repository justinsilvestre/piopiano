module SightReading.PatternTest exposing (suite)

import Expect
import Fixtures exposing (inTime, step, valued)
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (NoteValue(..))
import Score.Step exposing (Step)
import SightReading.Pattern as Pattern exposing (Kind(..))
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
        , describe "keySignaturePatternId"
            [ test "names the pattern for no sharps or flats" <|
                \_ -> Pattern.keySignaturePatternId 0 |> Expect.equal (Just "key-no-sharps-or-flats")
            , test "names the pattern for one sharp" <|
                \_ -> Pattern.keySignaturePatternId 1 |> Expect.equal (Just "key-one-sharp")
            , test "names the pattern for one flat" <|
                \_ -> Pattern.keySignaturePatternId -1 |> Expect.equal (Just "key-one-flat")
            , test "names the pattern for two sharps" <|
                \_ -> Pattern.keySignaturePatternId 2 |> Expect.equal (Just "key-two-sharps")
            , test "names the pattern for five sharps" <|
                \_ -> Pattern.keySignaturePatternId 5 |> Expect.equal (Just "key-five-sharps")
            , test "names no pattern for a key signature the catalog lacks" <|
                \_ -> Pattern.keySignaturePatternId 6 |> Expect.equal Nothing
            , test "names only patterns of the catalog" <|
                \_ ->
                    List.range -5 5
                        |> List.filterMap Pattern.keySignaturePatternId
                        |> List.filter (\id -> Pattern.byId id == Nothing)
                        |> Expect.equal []
            ]
        , describe "forLevel"
            [ test "lists the patterns a level introduces in catalog order" <|
                \_ ->
                    List.map .id (Pattern.forLevel 2)
                        |> Expect.equal [ "key-two-sharps", "key-two-flats", "whole-notes", "dotted-quarter-eighth", "ties", "hands-together" ]
            ]
        , describe "omittedAt"
            [ test "lists the patterns a level leaves out of practice" <|
                \_ ->
                    List.map (Tuple.first >> .id) (Pattern.omittedAt 6)
                        |> Expect.equal [ "time-5-8", "time-5-4" ]
            , test "lists staccato as the Initial level's pattern left out of practice" <|
                \_ ->
                    List.map (Tuple.first >> .id) (Pattern.omittedAt 0)
                        |> Expect.equal [ "staccato" ]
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
            [ test "covers nothing for a pattern that is not detected yet" <|
                \_ ->
                    Pattern.covers "syncopation" dottedTune
                        |> Expect.equal []
            ]
        , describe "present"
            [ test "names the patterns of a dotted-quarter tune in G major in 3/4" <|
                \_ ->
                    Pattern.present dottedTune
                        |> Expect.equal [ "key-one-sharp", "time-3-4", "quarter-notes", "eighth-notes", "dotted-quarter-eighth" ]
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


inG : Step -> Step
inG given =
    { given | keySignature = { fifths = 1, mode = Nothing } }


expectedLevels : List ( String, Int )
expectedLevels =
    List.map (\id -> ( id, 0 )) [ "key-no-sharps-or-flats", "key-one-flat", "time-4-4", "time-2-4", "half-notes", "quarter-notes", "eighth-notes", "whole-measure-rests", "staccato" ]
        ++ List.map (\id -> ( id, 1 )) [ "key-one-sharp", "time-3-4", "dotted-half-notes", "eighth-note-runs", "half-rests", "quarter-rests", "accidentals", "accents" ]
        ++ List.map (\id -> ( id, 2 )) [ "key-two-sharps", "key-two-flats", "whole-notes", "dotted-quarter-eighth", "ties", "hands-together" ]
        ++ List.map (\id -> ( id, 3 )) [ "key-three-sharps", "key-three-flats", "time-3-8", "dotted-eighth-sixteenth", "sixteenth-notes", "eighth-rests", "two-note-chords", "outside-five-finger-position", "leaps-beyond-a-fifth", "leger-lines" ]
        ++ List.map (\id -> ( id, 4 )) [ "pickup", "chromatic-notes", "fermata", "tenuto", "time-6-8" ]
        ++ List.map (\id -> ( id, 5 )) [ "four-part-chords", "syncopation", "key-four-sharps", "key-four-flats" ]
        ++ List.map (\id -> ( id, 6 )) [ "triplets", "clef-changes", "time-9-8", "time-5-8", "time-5-4" ]
        ++ List.map (\id -> ( id, 7 )) [ "tempo-changes", "octave-sign", "time-7-8", "time-7-4", "double-notes" ]
        ++ List.map (\id -> ( id, 8 )) [ "three-part-chords", "spread-chords", "ornaments", "key-five-sharps", "key-five-flats", "time-12-8", "thirty-second-notes" ]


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
