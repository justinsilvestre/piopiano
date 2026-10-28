module Bundle exposing (Bundle, Data, decoder, encode, merge)

{-| The export file format: the user's whole library and progress in one JSON document.
-}

import Dict
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Library.Piece as Piece exposing (Piece)
import Library.Section as Section exposing (Section)
import Progress.Attempt as Attempt exposing (Attempt)
import Settings exposing (Settings)
import Time


formatVersion : Int
formatVersion =
    1


type alias Data =
    { pieces : List Piece
    , sections : List Section
    , attempts : List Attempt
    , settings : Settings
    }


type alias Bundle =
    { exportedAt : Time.Posix
    , data : Data
    }


{-| Combines imported data into existing data. Pieces and sections with the same id are
replaced when the imported copy is newer; attempts are a set, so duplicates are dropped.
The imported settings win.
-}
merge : Data -> Data -> Data
merge incoming existing =
    { pieces = mergeById .lastOpenedAt incoming.pieces existing.pieces |> Piece.sortByRecency
    , sections = mergeById .createdAt incoming.sections existing.sections
    , attempts = mergeById .startedAt incoming.attempts existing.attempts
    , settings = incoming.settings
    }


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
        , ( "sections", Encode.list Section.encode bundle.data.sections )
        , ( "attempts", Encode.list Attempt.encode bundle.data.attempts )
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
                        dataDecoder
            )


dataDecoder : Decoder Data
dataDecoder =
    Decode.map4 Data
        (Decode.field "pieces" (Decode.list Piece.decoder))
        (Decode.field "sections" (Decode.list Section.decoder))
        (Decode.field "attempts" (Decode.list Attempt.decoder))
        (Decode.field "settings" Settings.decoder)
