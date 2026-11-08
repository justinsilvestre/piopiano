module Score.Step exposing (Clefs, Note, Rest, Step, inMeasures, listDecoder, notesFor, requiredMidis)

{-| The step model of a score: the sequence of moments at which notes begin, in performance order.
Step `n` corresponds to the renderer's cursor after `n` advances, so the two never disagree.
-}

import Json.Decode as Decode exposing (Decoder)
import Score.Hand as Hand exposing (Hand, Hands)
import Score.KeySignature as KeySignature exposing (KeySignature)
import Score.Measure as Measure exposing (TimeSignature)
import Score.Notation as Notation exposing (Articulation, Clef, NoteValue, Ornament, Spelling)


{-| A moment in the score. `measureIndex` is the position of its measure in the score as written, from 0,
and `measureNumber` the number printed for that measure.
Positions and lengths are in whole notes: `timestamp` is where the step
begins, `measureStart` where its measure begins, and `beatLength` the length of one beat in that
measure's time signature. `keySignature`, `timeSignature`, and `clefs` are those in effect at the step.
`notes` are the notes that begin or are held over here, and `rests` the rests that begin here, at most one per hand.
-}
type alias Step =
    { index : Int
    , measureIndex : Int
    , measureNumber : Int
    , timestamp : Float
    , measureStart : Float
    , beatLength : Float
    , bpm : Float
    , keySignature : KeySignature
    , timeSignature : TimeSignature
    , clefs : Clefs
    , notes : List Note
    , rests : List Rest
    }


{-| The clefs on the piano's upper and lower staves.
-}
type alias Clefs =
    { upper : Clef
    , lower : Clef
    }


{-| A note as played and as written. `durationWholeNotes` is how long it sounds, including any notes tied to it.
`spelling` is the written pitch, `voice` the MusicXML voice number, and `value` and `dots` the printed note type.
`tuplet` is the number of notes in the tuplet the note belongs to, such as 3 for a triplet.
`octaveShift` is the number of octaves an octave sign moves the printed note away from the sounding pitch `midi`:
1 under an 8va sign, -1 under an 8vb sign, and 0 when no sign applies.
`isSpread` is true when the note belongs to a chord marked to be played quickly from the bottom up.
-}
type alias Note =
    { midi : Int
    , hand : Hand
    , durationWholeNotes : Float
    , tiedFromPrevious : Bool
    , spelling : Spelling
    , voice : Int
    , value : NoteValue
    , dots : Int
    , tuplet : Maybe Int
    , articulations : List Articulation
    , ornament : Maybe Ornament
    , octaveShift : Int
    , isSpread : Bool
    }


{-| A printed rest in one hand. `wholeMeasure` is true when it fills its whole measure.
-}
type alias Rest =
    { hand : Hand
    , durationWholeNotes : Float
    , value : NoteValue
    , dots : Int
    , wholeMeasure : Bool
    }


{-| The notes of a step that the chosen hands play.
-}
notesFor : Hands -> Step -> List Note
notesFor hands step =
    List.filter (\note -> Hand.includes hands note.hand) step.notes


{-| The keys the user must press at a step: notes of the chosen hands that are struck here
rather than held over from an earlier step.
-}
requiredMidis : Hands -> Step -> List Int
requiredMidis hands step =
    notesFor hands step
        |> List.filter (not << .tiedFromPrevious)
        |> List.map .midi


{-| The steps that fall within an inclusive range of measure numbers.
-}
inMeasures : Int -> Int -> List Step -> List Step
inMeasures first last =
    List.filter (\step -> step.measureNumber >= first && step.measureNumber <= last)


listDecoder : Decoder (List Step)
listDecoder =
    Decode.list decoder


decoder : Decoder Step
decoder =
    Decode.map8 Step
        (Decode.field "index" Decode.int)
        (Decode.field "measureIndex" Decode.int)
        (Decode.field "measureNumber" Decode.int)
        (Decode.field "timestamp" Decode.float)
        (Decode.field "measureStart" Decode.float)
        (Decode.field "beatLength" Decode.float)
        (Decode.field "bpm" Decode.float)
        (Decode.field "keySignature" KeySignature.decoder)
        |> andMap (Decode.field "timeSignature" Measure.timeSignatureDecoder)
        |> andMap (Decode.field "clefs" clefsDecoder)
        |> andMap (Decode.field "notes" (Decode.list noteDecoder))
        |> andMap (Decode.field "rests" (Decode.list restDecoder))


clefsDecoder : Decoder Clefs
clefsDecoder =
    Decode.map2 Clefs
        (Decode.field "upper" Notation.clefDecoder)
        (Decode.field "lower" Notation.clefDecoder)


noteDecoder : Decoder Note
noteDecoder =
    Decode.map8 Note
        (Decode.field "midi" Decode.int)
        (Decode.field "hand" Hand.decoder)
        (Decode.field "duration" Decode.float)
        (Decode.field "tiedFromPrevious" Decode.bool)
        (Decode.field "spelling" Notation.spellingDecoder)
        (Decode.field "voice" Decode.int)
        (Decode.field "value" Notation.noteValueDecoder)
        (Decode.field "dots" Decode.int)
        |> andMap (optionalField "tuplet" Decode.int)
        |> andMap (Decode.field "articulations" (knownOnly Notation.articulationDecoder))
        |> andMap (optionalField "ornament" Notation.ornamentDecoder)
        |> andMap (withDefault 0 (Decode.field "octaveShift" Decode.int))
        |> andMap (withDefault False (Decode.field "isSpread" Decode.bool))


restDecoder : Decoder Rest
restDecoder =
    Decode.map5 Rest
        (Decode.field "hand" Hand.decoder)
        (Decode.field "durationWholeNotes" Decode.float)
        (Decode.field "value" Notation.noteValueDecoder)
        (Decode.field "dots" Decode.int)
        (Decode.field "wholeMeasure" Decode.bool)


andMap : Decoder a -> Decoder (a -> b) -> Decoder b
andMap =
    Decode.map2 (|>)


withDefault : a -> Decoder a -> Decoder a
withDefault fallback valueDecoder =
    Decode.oneOf [ valueDecoder, Decode.succeed fallback ]


{-| Decodes a field that may be missing, null, or a value this app does not know, as `Nothing` in each case.
-}
optionalField : String -> Decoder a -> Decoder (Maybe a)
optionalField name valueDecoder =
    Decode.oneOf [ Decode.field name (Decode.nullable valueDecoder), Decode.succeed Nothing ]


{-| Decodes a list, dropping the items this app does not know.
-}
knownOnly : Decoder a -> Decoder (List a)
knownOnly itemDecoder =
    Decode.list (Decode.maybe itemDecoder)
        |> Decode.map (List.filterMap identity)
