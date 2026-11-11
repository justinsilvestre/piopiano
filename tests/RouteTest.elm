module RouteTest exposing (suite)

import Expect
import Route exposing (Route(..))
import Scales.Request exposing (Request(..))
import Test exposing (Test, describe, test)
import Url


routeOf : String -> Maybe Route
routeOf path =
    Url.fromString ("https://piopiano.test" ++ path) |> Maybe.map Route.fromUrl


roundTrip : Route -> Maybe Route
roundTrip route =
    routeOf (Route.toPath route)


suite : Test
suite =
    describe "Route"
        [ describe "when reading a scales path"
            [ test "reads the scales home" <|
                \_ -> routeOf "/scales" |> Expect.equal (Just ScalesRoute)
            , test "reads today's scales set" <|
                \_ -> routeOf "/scales/daily" |> Expect.equal (Just (ScalesExerciseRoute DailySet))
            , test "reads the scales level check" <|
                \_ -> routeOf "/scales/check" |> Expect.equal (Just (ScalesExerciseRoute LevelCheck))
            , test "reads an item to play from memory" <|
                \_ -> routeOf "/scales/play/scale.c-major.right.1-octave" |> Expect.equal (Just (ScalesExerciseRoute (PlayItem "scale.c-major.right.1-octave")))
            , test "reads an item to open with its score" <|
                \_ -> routeOf "/scales/item/scale.c-major.right.1-octave" |> Expect.equal (Just (ScaleItemRoute "scale.c-major.right.1-octave"))
            , test "reads the scales samples" <|
                \_ -> routeOf "/dev/scales" |> Expect.equal (Just ScalesSamplesRoute)
            ]
        , describe "when building a path"
            [ test "leads back to the scales home" <|
                \_ -> roundTrip ScalesRoute |> Expect.equal (Just ScalesRoute)
            , test "leads back to today's scales set" <|
                \_ -> roundTrip (ScalesExerciseRoute DailySet) |> Expect.equal (Just (ScalesExerciseRoute DailySet))
            , test "leads back to the scales level check" <|
                \_ -> roundTrip (ScalesExerciseRoute LevelCheck) |> Expect.equal (Just (ScalesExerciseRoute LevelCheck))
            , test "leads back to an item to play, whatever characters its id holds" <|
                \_ -> roundTrip (ScalesExerciseRoute (PlayItem "scale.f#/b minor")) |> Expect.equal (Just (ScalesExerciseRoute (PlayItem "scale.f#/b minor")))
            , test "leads back to an item to open, whatever characters its id holds" <|
                \_ -> roundTrip (ScaleItemRoute "scale.f#/b minor") |> Expect.equal (Just (ScaleItemRoute "scale.f#/b minor"))
            , test "leads back to the scales samples" <|
                \_ -> roundTrip ScalesSamplesRoute |> Expect.equal (Just ScalesSamplesRoute)
            , test "leads back to a piece" <|
                \_ -> roundTrip (PieceRoute "abc") |> Expect.equal (Just (PieceRoute "abc"))
            , test "leads back to the sight-reading exercise" <|
                \_ -> roundTrip ExerciseRoute |> Expect.equal (Just ExerciseRoute)
            ]
        ]
