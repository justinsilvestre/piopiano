module Library.Section exposing (Section, decoder, encode, forPiece, wholePiece)

{-| A named range of measures within a piece, chosen by the user for practice.
The whole piece is represented as a section too, with the piece's own id, so that
progress can be recorded against it without a stored record.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Time


type alias Section =
    { id : String
    , pieceId : String
    , name : String
    , startMeasure : Int
    , endMeasure : Int
    , createdAt : Time.Posix
    }


wholePiece : String -> Int -> Section
wholePiece pieceId measureCount =
    { id = pieceId, pieceId = pieceId, name = "Whole piece", startMeasure = 1, endMeasure = max 1 measureCount, createdAt = Time.millisToPosix 0 }


forPiece : String -> List Section -> List Section
forPiece pieceId sections =
    List.filter (\section -> section.pieceId == pieceId) sections
        |> List.sortBy (\section -> ( section.startMeasure, section.endMeasure ))


encode : Section -> Encode.Value
encode section =
    Encode.object
        [ ( "id", Encode.string section.id )
        , ( "pieceId", Encode.string section.pieceId )
        , ( "name", Encode.string section.name )
        , ( "startMeasure", Encode.int section.startMeasure )
        , ( "endMeasure", Encode.int section.endMeasure )
        , ( "createdAt", Encode.int (Time.posixToMillis section.createdAt) )
        ]


decoder : Decoder Section
decoder =
    Decode.map6 Section
        (Decode.field "id" Decode.string)
        (Decode.field "pieceId" Decode.string)
        (Decode.field "name" Decode.string)
        (Decode.field "startMeasure" Decode.int)
        (Decode.field "endMeasure" Decode.int)
        (Decode.field "createdAt" (Decode.map Time.millisToPosix Decode.int))
