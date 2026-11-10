module SightReading.Exercise exposing (Adaptation(..), Exercise, decoder, encode, encodeAdaptation, measuresDropped)

{-| One sight-reading excerpt. It keeps its own MusicXML so that its history survives a deleted source piece.
Measures are written positions in the source piece, counted from 0.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Score.Hand exposing (Hand(..))
import Time


type alias Exercise =
    { id : String
    , pieceId : String
    , firstMeasure : Int
    , lastMeasure : Int
    , adaptations : List Adaptation
    , level : Int
    , patternIds : List String
    , tempoBpm : Int
    , musicXml : String
    , createdAt : Time.Posix
    }


{-| How many of the written measures the excerpt leaves out at its start, found by counting the measures of its MusicXML.
The excerpt builder leaves out a first measure that is a pickup holding only rests, so this is 0 or 1.
An exercise without MusicXML leaves out none.
-}
measuresDropped : Exercise -> Int
measuresDropped exercise =
    let
        shown =
            List.length (String.indexes "<measure " exercise.musicXml)
    in
    if shown == 0 then
        0

    else
        clamp 0 1 (exercise.lastMeasure - exercise.firstMeasure + 1 - shown)


{-| A change made to the source music when the excerpt was built.
`OctaveShift` moves one hand's notes by the given number of octaves, up when positive.
`ThinnedChords` reduces each chord of three or more notes in one hand to its lowest and highest notes,
and `OrnamentsRemoved` takes away ornaments and grace notes, keeping the main notes.
`Augmented` doubles every note value and rewrites the meter so that the barlines fall in the same places, as 2/4 becomes 4/4.
`TopVoiceOnly` keeps only the highest note at each moment of the right hand.
-}
type Adaptation
    = Transposed { semitones : Int, targetFifths : Int }
    | OneHand Hand
    | OctaveShift Hand Int
    | ThinnedChords
    | OrnamentsRemoved
    | Augmented
    | TopVoiceOnly


encode : Exercise -> Encode.Value
encode exercise =
    Encode.object
        [ ( "id", Encode.string exercise.id )
        , ( "pieceId", Encode.string exercise.pieceId )
        , ( "firstMeasure", Encode.int exercise.firstMeasure )
        , ( "lastMeasure", Encode.int exercise.lastMeasure )
        , ( "adaptations", Encode.list encodeAdaptation exercise.adaptations )
        , ( "level", Encode.int exercise.level )
        , ( "patternIds", Encode.list Encode.string exercise.patternIds )
        , ( "tempoBpm", Encode.int exercise.tempoBpm )
        , ( "musicXml", Encode.string exercise.musicXml )
        , ( "createdAt", Encode.int (Time.posixToMillis exercise.createdAt) )
        ]


{-| Records without adaptations or pattern ids decode with empty lists.
-}
decoder : Decoder Exercise
decoder =
    Decode.succeed Exercise
        |> field "id" Decode.string
        |> field "pieceId" Decode.string
        |> field "firstMeasure" Decode.int
        |> field "lastMeasure" Decode.int
        |> Decode.map2 (|>) (listOrEmpty "adaptations" adaptationDecoder)
        |> field "level" Decode.int
        |> Decode.map2 (|>) (listOrEmpty "patternIds" Decode.string)
        |> field "tempoBpm" Decode.int
        |> field "musicXml" Decode.string
        |> field "createdAt" (Decode.map Time.millisToPosix Decode.int)


field : String -> Decoder a -> Decoder (a -> b) -> Decoder b
field name valueDecoder =
    Decode.map2 (|>) (Decode.field name valueDecoder)


listOrEmpty : String -> Decoder a -> Decoder (List a)
listOrEmpty name itemDecoder =
    Decode.maybe (Decode.field name Decode.value)
        |> Decode.andThen
            (\present ->
                if present == Nothing then
                    Decode.succeed []

                else
                    Decode.field name (Decode.list itemDecoder)
            )


{-| An adaptation in the shape the excerpt builder takes.
-}
encodeAdaptation : Adaptation -> Encode.Value
encodeAdaptation adaptation =
    case adaptation of
        Transposed { semitones, targetFifths } ->
            Encode.object [ ( "kind", Encode.string "transpose" ), ( "semitones", Encode.int semitones ), ( "targetFifths", Encode.int targetFifths ) ]

        OneHand hand ->
            Encode.object [ ( "kind", Encode.string "oneHand" ), ( "hand", encodeHand hand ) ]

        OctaveShift hand octaves ->
            Encode.object [ ( "kind", Encode.string "octaveShift" ), ( "hand", encodeHand hand ), ( "octaves", Encode.int octaves ) ]

        ThinnedChords ->
            Encode.object [ ( "kind", Encode.string "thinChords" ) ]

        OrnamentsRemoved ->
            Encode.object [ ( "kind", Encode.string "removeOrnaments" ) ]

        Augmented ->
            Encode.object [ ( "kind", Encode.string "augment" ) ]

        TopVoiceOnly ->
            Encode.object [ ( "kind", Encode.string "topVoice" ) ]


adaptationDecoder : Decoder Adaptation
adaptationDecoder =
    Decode.field "kind" Decode.string
        |> Decode.andThen
            (\kind ->
                case kind of
                    "transpose" ->
                        Decode.map2 (\semitones targetFifths -> Transposed { semitones = semitones, targetFifths = targetFifths })
                            (Decode.field "semitones" Decode.int)
                            (Decode.field "targetFifths" Decode.int)

                    "oneHand" ->
                        Decode.map OneHand (Decode.field "hand" handDecoder)

                    "octaveShift" ->
                        Decode.map2 OctaveShift (Decode.field "hand" handDecoder) (Decode.field "octaves" Decode.int)

                    "thinChords" ->
                        Decode.succeed ThinnedChords

                    "removeOrnaments" ->
                        Decode.succeed OrnamentsRemoved

                    "augment" ->
                        Decode.succeed Augmented

                    "topVoice" ->
                        Decode.succeed TopVoiceOnly

                    _ ->
                        Decode.fail ("Unknown adaptation: " ++ kind)
            )


encodeHand : Hand -> Encode.Value
encodeHand hand =
    Encode.string
        (case hand of
            RightHand ->
                "right"

            LeftHand ->
                "left"
        )


handDecoder : Decoder Hand
handDecoder =
    Decode.string
        |> Decode.andThen
            (\value ->
                case value of
                    "right" ->
                        Decode.succeed RightHand

                    "left" ->
                        Decode.succeed LeftHand

                    _ ->
                        Decode.fail ("Unknown hand: " ++ value)
            )
