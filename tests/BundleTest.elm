module BundleTest exposing (suite)

import Bundle
import Expect
import Json.Decode as Decode
import Json.Encode as Encode
import Library.BuiltIn as BuiltIn
import Library.Piece exposing (Piece)
import Library.Section exposing (Section)
import Progress.Attempt exposing (Attempt, Mode(..))
import Scales exposing (Scales)
import Scales.Attempt as ScaleAttempt
import Score.Hand exposing (Hands(..))
import Score.Key exposing (ChosenKey(..))
import Settings
import SightReading
import SightReading.Exercise exposing (Exercise)
import SightReading.ExerciseAttempt exposing (ExerciseAttempt, Kind(..))
import Test exposing (Test, describe, test)
import Time


piece : String -> Int -> Piece
piece id openedAt =
    { id = id, title = "Title " ++ id, composer = "", arranger = "", genre = Nothing, period = Nothing, fileName = id ++ ".musicxml", musicXml = "<score/>", chosenKey = Nothing, filledByAssistant = [], addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix openedAt, edition = Nothing }


section : String -> Int -> Section
section name updatedAt =
    { id = "s", pieceId = "p", name = name, startMeasure = 1, endMeasure = 4, chosenKey = Nothing, createdAt = Time.millisToPosix 0, updatedAt = Time.millisToPosix updatedAt }


attempt : String -> Attempt
attempt id =
    { id = id, pieceId = "p", sectionId = "p", mode = PracticeMode, hands = Both, tempoPercent = 100, accuracy = 0.9, timing = Nothing, wrongNotes = 1, stepsPlayed = 9, startedAt = Time.millisToPosix 5, durationMs = 1000 }


exercise : String -> Int -> Exercise
exercise id createdAt =
    { id = id, pieceId = "p", firstMeasure = 0, lastMeasure = 3, adaptations = [], level = 1, patternIds = [], tempoBpm = 60, musicXml = "<score-partwise/>", createdAt = Time.millisToPosix createdAt }


exerciseAttempt : String -> ExerciseAttempt
exerciseAttempt id =
    { id = id, exerciseId = "e", kind = Daily, notes = 1, timing = Just 1, flow = 1, patternResults = [], tempoBpm = 60, startedAt = Time.millisToPosix 5, durationMs = 1000 }


scaleAttempt : String -> ScaleAttempt.Attempt
scaleAttempt id =
    { id = id, itemId = "scale.c-major.right.1-octave", kind = ScaleAttempt.Daily, level = 0, notes = 1, timing = Just 1, flow = 1, tempoBpm = 54, startedAt = Time.millisToPosix 5, durationMs = 1000 }


scalesSetAt : Int -> Scales
scalesSetAt millis =
    { level = 2, levelSetAt = Time.millisToPosix millis, dailyGoal = 3 }


{-| A bundle in format 3, the last one before scales and arpeggios.
-}
formatThreeBundle : String
formatThreeBundle =
    """{"formatVersion": 3, "exportedAt": 99, "attempts": [], "pieces": [], "sections": [], "builtInChoices": [],
    "exercises": [], "exerciseAttempts": [], "sightReading": null, "settings": """
        ++ Encode.encode 0 (Settings.encode Settings.default)
        ++ "}"


sightReadingSetAt : Int -> SightReading.SightReading
sightReadingSetAt millis =
    let
        base =
            SightReading.default
    in
    { base | levelSetAt = Time.millisToPosix millis }


empty : Bundle.Data
empty =
    { pieces = [], builtInChoices = [], sections = [], attempts = [], exercises = [], exerciseAttempts = [], scaleAttempts = [], sightReading = Nothing, scales = Nothing, settings = Settings.default }


builtInChoice : String -> Int -> BuiltIn.Choice
builtInChoice id openedAt =
    { id = id, chosenKey = Just ChoseNoKey, lastOpenedAt = Time.millisToPosix openedAt }


olderBundle : String
olderBundle =
    """{"formatVersion": 1, "exportedAt": 99, "attempts": [],
    "pieces": [{"id": "p", "title": "Study", "composer": "", "fileName": "study.musicxml", "musicXml": "<score/>", "addedAt": 1, "lastOpenedAt": 2}],
    "sections": [{"id": "s", "pieceId": "p", "name": "A", "startMeasure": 1, "endMeasure": 4, "createdAt": 7, "updatedAt": 7}],
    "settings": """
        ++ Encode.encode 0 (Settings.encode Settings.default)
        ++ "}"


suite : Test
suite =
    describe "Bundle"
        [ describe "when encoded and decoded"
            [ test "returns the same data" <|
                \_ ->
                    let
                        bundle =
                            { exportedAt = Time.millisToPosix 99, data = { empty | pieces = [ piece "a" 1 ], attempts = [ attempt "x" ] } }
                    in
                    Bundle.encode bundle
                        |> Decode.decodeValue Bundle.decoder
                        |> Expect.equal (Ok bundle)
            , test "keeps the keys the user chose" <|
                \_ ->
                    let
                        bundle =
                            { exportedAt = Time.millisToPosix 99, data = { empty | pieces = [ { chosenPiece | chosenKey = Just ChoseNoKey } ], sections = [ { chosenSection | chosenKey = Just ChoseNoKey } ] } }

                        chosenPiece =
                            piece "a" 1

                        chosenSection =
                            section "A" 1
                    in
                    Bundle.encode bundle
                        |> Decode.decodeValue Bundle.decoder
                        |> Expect.equal (Ok bundle)
            , test "reads pieces and sections exported before keys could be chosen as having no chosen key" <|
                \_ ->
                    Decode.decodeString Bundle.decoder olderBundle
                        |> Result.map (\decoded -> ( List.map .chosenKey decoded.data.pieces, List.map .chosenKey decoded.data.sections ))
                        |> Expect.equal (Ok ( [ Nothing ], [ Nothing ] ))
            , test "carries exercises, exercise attempts, and the sight-reading record" <|
                \_ ->
                    let
                        bundle =
                            { exportedAt = Time.millisToPosix 99, data = { empty | exercises = [ exercise "e" 1 ], exerciseAttempts = [ exerciseAttempt "x" ], sightReading = Just (sightReadingSetAt 4) } }
                    in
                    Bundle.encode bundle
                        |> Decode.decodeValue Bundle.decoder
                        |> Expect.equal (Ok bundle)
            , test "reads a version 1 bundle as having no exercises" <|
                \_ ->
                    Decode.decodeString Bundle.decoder olderBundle
                        |> Result.map (\decoded -> ( decoded.data.exercises, decoded.data.exerciseAttempts, decoded.data.sightReading ))
                        |> Expect.equal (Ok ( [], [], Nothing ))
            , test "carries scale attempts and the scales record" <|
                \_ ->
                    let
                        bundle =
                            { exportedAt = Time.millisToPosix 99, data = { empty | scaleAttempts = [ scaleAttempt "x" ], scales = Just (scalesSetAt 4) } }
                    in
                    Bundle.encode bundle
                        |> Decode.decodeValue Bundle.decoder
                        |> Expect.equal (Ok bundle)
            , test "reads a version 3 bundle as having no scale data" <|
                \_ ->
                    Decode.decodeString Bundle.decoder formatThreeBundle
                        |> Result.map (\decoded -> ( decoded.data.scaleAttempts, decoded.data.scales ))
                        |> Expect.equal (Ok ( [], Nothing ))
            , test "carries the choices made for built-in pieces" <|
                \_ ->
                    let
                        bundle =
                            { exportedAt = Time.millisToPosix 99, data = { empty | builtInChoices = [ builtInChoice "bach-minuet" 3 ] } }
                    in
                    Bundle.encode bundle
                        |> Decode.decodeValue Bundle.decoder
                        |> Expect.equal (Ok bundle)
            , test "reads a version 1 bundle as having no choices for built-in pieces" <|
                \_ ->
                    Decode.decodeString Bundle.decoder olderBundle
                        |> Result.map (.data >> .builtInChoices)
                        |> Expect.equal (Ok [])
            , test "rejects a bundle from a newer format" <|
                \_ ->
                    Decode.decodeString Bundle.decoder "{\"formatVersion\": 99}"
                        |> Result.toMaybe
                        |> Expect.equal Nothing
            ]
        , describe "when merged"
            [ test "keeps the newer choice for a built-in piece present in both" <|
                \_ ->
                    Bundle.merge { empty | builtInChoices = [ builtInChoice "b" 1 ] } { empty | builtInChoices = [ builtInChoice "b" 5 ] }
                        |> .builtInChoices
                        |> List.map (.lastOpenedAt >> Time.posixToMillis)
                        |> Expect.equal [ 5 ]
            , test "adds pieces that were not present" <|
                \_ ->
                    Bundle.merge { empty | pieces = [ piece "b" 2 ] } { empty | pieces = [ piece "a" 1 ] }
                        |> .pieces
                        |> List.map .id
                        |> Expect.equal [ "b", "a" ]
            , test "keeps the newer copy of a piece present in both" <|
                \_ ->
                    Bundle.merge { empty | pieces = [ { id = "a", title = "Newer", composer = "", arranger = "", genre = Nothing, period = Nothing, fileName = "", musicXml = "", chosenKey = Nothing, filledByAssistant = [], addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix 9, edition = Nothing } ] } { empty | pieces = [ piece "a" 1 ] }
                        |> .pieces
                        |> List.map .title
                        |> Expect.equal [ "Newer" ]
            , test "keeps the existing copy when it is newer" <|
                \_ ->
                    Bundle.merge { empty | pieces = [ piece "a" 1 ] } { empty | pieces = [ { id = "a", title = "Existing", composer = "", arranger = "", genre = Nothing, period = Nothing, fileName = "", musicXml = "", chosenKey = Nothing, filledByAssistant = [], addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix 9, edition = Nothing } ] }
                        |> .pieces
                        |> List.map .title
                        |> Expect.equal [ "Existing" ]
            , test "keeps the more recently changed copy of a section present in both" <|
                \_ ->
                    Bundle.merge { empty | sections = [ section "Imported" 1 ] } { empty | sections = [ section "Edited here" 9 ] }
                        |> .sections
                        |> List.map .name
                        |> Expect.equal [ "Edited here" ]
            , test "does not duplicate attempts" <|
                \_ ->
                    Bundle.merge { empty | attempts = [ attempt "x", attempt "y" ] } { empty | attempts = [ attempt "x" ] }
                        |> .attempts
                        |> List.length
                        |> Expect.equal 2
            , test "does not duplicate exercise attempts" <|
                \_ ->
                    Bundle.merge { empty | exerciseAttempts = [ exerciseAttempt "x", exerciseAttempt "y" ] } { empty | exerciseAttempts = [ exerciseAttempt "x" ] }
                        |> .exerciseAttempts
                        |> List.length
                        |> Expect.equal 2
            , test "does not duplicate scale attempts" <|
                \_ ->
                    Bundle.merge { empty | scaleAttempts = [ scaleAttempt "x", scaleAttempt "y" ] } { empty | scaleAttempts = [ scaleAttempt "x" ] }
                        |> .scaleAttempts
                        |> List.map .id
                        |> Expect.equal [ "x", "y" ]
            , test "keeps the scales record with the later level date" <|
                \_ ->
                    Bundle.merge { empty | scales = Just (scalesSetAt 9) } { empty | scales = Just (scalesSetAt 3) }
                        |> .scales
                        |> Expect.equal (Just (scalesSetAt 9))
            , test "keeps the existing scales record when it is later" <|
                \_ ->
                    Bundle.merge { empty | scales = Just (scalesSetAt 3) } { empty | scales = Just (scalesSetAt 9) }
                        |> .scales
                        |> Expect.equal (Just (scalesSetAt 9))
            , test "takes the only scales record present" <|
                \_ ->
                    Bundle.merge { empty | scales = Just (scalesSetAt 3) } { empty | scales = Nothing }
                        |> .scales
                        |> Expect.equal (Just (scalesSetAt 3))
            , test "keeps the newer copy of an exercise present in both" <|
                \_ ->
                    Bundle.merge { empty | exercises = [ { id = "e", pieceId = "new", firstMeasure = 0, lastMeasure = 1, adaptations = [], level = 1, patternIds = [], tempoBpm = 60, musicXml = "", createdAt = Time.millisToPosix 9 } ] } { empty | exercises = [ exercise "e" 1 ] }
                        |> .exercises
                        |> List.map .pieceId
                        |> Expect.equal [ "new" ]
            , test "keeps the sight-reading record with the later level date" <|
                \_ ->
                    Bundle.merge { empty | sightReading = Just (sightReadingSetAt 9) } { empty | sightReading = Just (sightReadingSetAt 3) }
                        |> .sightReading
                        |> Expect.equal (Just (sightReadingSetAt 9))
            , test "keeps the existing sight-reading record when it is later" <|
                \_ ->
                    Bundle.merge { empty | sightReading = Just (sightReadingSetAt 3) } { empty | sightReading = Just (sightReadingSetAt 9) }
                        |> .sightReading
                        |> Expect.equal (Just (sightReadingSetAt 9))
            , test "takes the only sight-reading record present" <|
                \_ ->
                    Bundle.merge { empty | sightReading = Nothing } { empty | sightReading = Just (sightReadingSetAt 3) }
                        |> .sightReading
                        |> Expect.equal (Just (sightReadingSetAt 3))
            ]
        ]
