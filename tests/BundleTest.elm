module BundleTest exposing (suite)

import Bundle
import Expect
import Json.Decode as Decode
import Library.Piece exposing (Piece)
import Library.Section exposing (Section)
import Progress.Attempt exposing (Attempt, Mode(..))
import Score.Hand exposing (Hands(..))
import Settings
import Test exposing (Test, describe, test)
import Time


piece : String -> Int -> Piece
piece id openedAt =
    { id = id, title = "Title " ++ id, composer = "", fileName = id ++ ".musicxml", musicXml = "<score/>", addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix openedAt }


section : String -> Int -> Section
section name updatedAt =
    { id = "s", pieceId = "p", name = name, startMeasure = 1, endMeasure = 4, createdAt = Time.millisToPosix 0, updatedAt = Time.millisToPosix updatedAt }


attempt : String -> Attempt
attempt id =
    { id = id, pieceId = "p", sectionId = "p", mode = PracticeMode, hands = Both, tempoPercent = 100, accuracy = 0.9, wrongNotes = 1, stepsPlayed = 9, startedAt = Time.millisToPosix 5, durationMs = 1000 }


empty : Bundle.Data
empty =
    { pieces = [], sections = [], attempts = [], settings = Settings.default }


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
            , test "rejects a bundle from a newer format" <|
                \_ ->
                    Decode.decodeString Bundle.decoder "{\"formatVersion\": 99}"
                        |> Result.toMaybe
                        |> Expect.equal Nothing
            ]
        , describe "when merged"
            [ test "adds pieces that were not present" <|
                \_ ->
                    Bundle.merge { empty | pieces = [ piece "b" 2 ] } { empty | pieces = [ piece "a" 1 ] }
                        |> .pieces
                        |> List.map .id
                        |> Expect.equal [ "b", "a" ]
            , test "keeps the newer copy of a piece present in both" <|
                \_ ->
                    Bundle.merge { empty | pieces = [ { id = "a", title = "Newer", composer = "", fileName = "", musicXml = "", addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix 9 } ] } { empty | pieces = [ piece "a" 1 ] }
                        |> .pieces
                        |> List.map .title
                        |> Expect.equal [ "Newer" ]
            , test "keeps the existing copy when it is newer" <|
                \_ ->
                    Bundle.merge { empty | pieces = [ piece "a" 1 ] } { empty | pieces = [ { id = "a", title = "Existing", composer = "", fileName = "", musicXml = "", addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix 9 } ] }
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
            ]
        ]
