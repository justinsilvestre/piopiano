module SightReading.OrnamentRemovalTest exposing (suite)

import Expect
import Fixtures exposing (note, step)
import Score.Hand exposing (Hand(..))
import Score.Notation exposing (Ornament(..))
import Score.Step exposing (Note, Tremolo(..))
import SightReading.OrnamentRemoval as OrnamentRemoval
import Test exposing (Test, describe, test)


ornamented : Ornament -> Note
ornamented ornament =
    let
        plain =
            note RightHand 60
    in
    { plain | ornament = Just ornament }


withTremolo : Tremolo -> Note
withTremolo tremolo =
    let
        plain =
            note RightHand 60
    in
    { plain | tremolo = Just tremolo }


suite : Test
suite =
    describe "SightReading.OrnamentRemoval"
        [ describe "steps"
            [ test "takes away a trill and keeps its main note" <|
                \_ ->
                    OrnamentRemoval.steps [ step 0 0 [ ornamented Trill ] ]
                        |> List.concatMap .notes
                        |> List.map (\each -> ( each.midi, each.ornament ))
                        |> Expect.equal [ ( 60, Nothing ) ]
            , test "takes away a tremolo on one note" <|
                \_ ->
                    OrnamentRemoval.steps [ step 0 0 [ withTremolo Repeated ] ]
                        |> List.concatMap (.notes >> List.map .tremolo)
                        |> Expect.equal [ Nothing ]
            ]
        , describe "canRemove"
            [ test "finds grace notes" <|
                \_ -> Expect.equal True (OrnamentRemoval.canRemove [ step 0 0 [ ornamented GraceNotes ] ])
            , test "finds nothing to remove in plain notes" <|
                \_ -> Expect.equal False (OrnamentRemoval.canRemove [ step 0 0 [ note RightHand 60 ] ])
            , test "refuses music with a tremolo between two notes, which has no plain reading" <|
                \_ -> Expect.equal False (OrnamentRemoval.canRemove [ step 0 0 [ ornamented Mordent, withTremolo Alternating ] ])
            ]
        ]
