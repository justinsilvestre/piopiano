module Bundle exposing (Bundle, Data, decoder, encode, merge)

{-| The export file format: the user's whole library and progress in one JSON document.
-}

import Dict
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Library.BuiltIn as BuiltIn
import Library.Piece as Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import Progress.Attempt as Attempt exposing (Attempt)
import Settings exposing (Settings)
import SightReading exposing (SightReading)
import SightReading.Exercise as Exercise exposing (Exercise)
import SightReading.ExerciseAttempt as ExerciseAttempt exposing (ExerciseAttempt)
import Time


formatVersion : Int
formatVersion =
    3


{-| `pieces` holds only the pieces the user added; `builtInChoices` holds what the user chose for built-in pieces.
-}
type alias Data =
    { pieces : List Piece
    , builtInChoices : List BuiltIn.Choice
    , sections : List Section
    , attempts : List Attempt
    , exercises : List Exercise
    , exerciseAttempts : List ExerciseAttempt
    , sightReading : Maybe SightReading
    , settings : Settings
    }


type alias Bundle =
    { exportedAt : Time.Posix
    , data : Data
    }


{-| Combines imported data into existing data. Pieces and sections with the same id are
replaced when the imported copy is newer, and so are the choices for built-in pieces; attempts, exercises, and exercise attempts are sets by id, keeping the newer copy.
The sight-reading record with the later level date wins, and the imported settings win.
-}
merge : Data -> Data -> Data
merge incoming existing =
    { pieces = mergeById .lastOpenedAt incoming.pieces existing.pieces |> Piece.sortByRecency
    , builtInChoices = mergeById .lastOpenedAt incoming.builtInChoices existing.builtInChoices
    , sections = mergeById .updatedAt incoming.sections existing.sections
    , attempts = mergeById .startedAt incoming.attempts existing.attempts
    , exercises = mergeById .createdAt incoming.exercises existing.exercises
    , exerciseAttempts = mergeById .startedAt incoming.exerciseAttempts existing.exerciseAttempts
    , sightReading = mergeSightReading incoming.sightReading existing.sightReading
    , settings = incoming.settings
    }


mergeSightReading : Maybe SightReading -> Maybe SightReading -> Maybe SightReading
mergeSightReading incoming existing =
    case ( incoming, existing ) of
        ( Just imported, Just current ) ->
            if Time.posixToMillis imported.levelSetAt > Time.posixToMillis current.levelSetAt then
                incoming

            else
                existing

        ( Just _, Nothing ) ->
            incoming

        _ ->
            existing


type alias Identified a =
    { a | id : String }


mergeById : (Identified a -> Time.Posix) -> List (Identified a) -> List (Identified a) -> List (Identified a)
mergeById stamp incoming existing =
    let
        newer current candidate =
            if Time.posixToMillis (stamp candidate) >= Time.posixToMillis (stamp current) then
                candidate

            else
                current

        add record dict =
            Dict.update record.id (Maybe.map (\current -> newer current record) >> Maybe.withDefault record >> Just) dict
    in
    List.foldl add Dict.empty (existing ++ incoming)
        |> Dict.values


encode : Bundle -> Encode.Value
encode bundle =
    Encode.object
        [ ( "formatVersion", Encode.int formatVersion )
        , ( "exportedAt", Encode.int (Time.posixToMillis bundle.exportedAt) )
        , ( "pieces", Encode.list Piece.encode bundle.data.pieces )
        , ( "builtInChoices", Encode.list BuiltIn.encodeChoice bundle.data.builtInChoices )
        , ( "sections", Encode.list Section.encode bundle.data.sections )
        , ( "attempts", Encode.list Attempt.encode bundle.data.attempts )
        , ( "exercises", Encode.list Exercise.encode bundle.data.exercises )
        , ( "exerciseAttempts", Encode.list ExerciseAttempt.encode bundle.data.exerciseAttempts )
        , ( "sightReading", bundle.data.sightReading |> Maybe.map SightReading.encode |> Maybe.withDefault Encode.null )
        , ( "settings", Settings.encode bundle.data.settings )
        ]


decoder : Decoder Bundle
decoder =
    Decode.field "formatVersion" Decode.int
        |> Decode.andThen
            (\version ->
                if version > formatVersion then
                    Decode.fail ("This bundle was made by a newer version of the app (format " ++ String.fromInt version ++ ").")

                else
                    Decode.map2 Bundle
                        (Decode.field "exportedAt" (Decode.map Time.millisToPosix Decode.int))
                        (dataDecoder version)
            )


dataDecoder : Int -> Decoder Data
dataDecoder version =
    Decode.map8 Data
        (Decode.field "pieces" (Decode.list Piece.decoder))
        (since 3 version "builtInChoices" (Decode.list BuiltIn.choiceDecoder) [])
        (Decode.field "sections" (Decode.list Section.decoder))
        (Decode.field "attempts" (Decode.list Attempt.decoder))
        (since 2 version "exercises" (Decode.list Exercise.decoder) [])
        (since 2 version "exerciseAttempts" (Decode.list ExerciseAttempt.decoder) [])
        (since 2 version "sightReading" (Decode.nullable SightReading.decoder) Nothing)
        (Decode.field "settings" Settings.decoder)


{-| Decodes a field that bundles have had since the given format version, using the fallback for older bundles.
-}
since : Int -> Int -> String -> Decoder a -> a -> Decoder a
since firstVersion version name valueDecoder fallback =
    if version < firstVersion then
        Decode.succeed fallback

    else
        Decode.field name valueDecoder
