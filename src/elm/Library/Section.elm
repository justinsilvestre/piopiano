module Library.Section exposing (Section, containing, decoder, divide, encode, forPiece, rangeName, wholePiece)

{-| A named range of measures within a piece, chosen by the user for practice.
The whole piece is represented as a section too, with the piece's own id, so that
progress can be recorded against it without a stored record.
-}

import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import List.Extra
import Score.Key as Key exposing (ChosenKey)
import Time


type alias Section =
    { id : String
    , pieceId : String
    , name : String
    , startMeasure : Int
    , endMeasure : Int
    , chosenKey : Maybe ChosenKey
    , createdAt : Time.Posix
    , updatedAt : Time.Posix
    }


{-| The section covering every measure from the score's first to its last, which may begin with a pickup numbered 0.
-}
wholePiece : String -> Int -> Int -> Section
wholePiece pieceId firstMeasure lastMeasure =
    { id = pieceId, pieceId = pieceId, name = "Whole piece", startMeasure = firstMeasure, endMeasure = max firstMeasure lastMeasure, chosenKey = Nothing, createdAt = Time.millisToPosix 0, updatedAt = Time.millisToPosix 0 }


forPiece : String -> List Section -> List Section
forPiece pieceId sections =
    List.filter (\section -> section.pieceId == pieceId) sections
        |> List.sortBy (\section -> ( section.startMeasure, section.endMeasure ))


{-| The sections whose range includes the given measure, shortest first.
-}
containing : Int -> List Section -> List Section
containing measure sections =
    List.filter (\section -> section.startMeasure <= measure && measure <= section.endMeasure) sections
        |> List.sortBy (\section -> section.endMeasure - section.startMeasure)


{-| The name given to a section the user did not name, such as "Measures 5–12".
-}
rangeName : Int -> Int -> String
rangeName start end =
    if start == end then
        "Measure " ++ String.fromInt start

    else
        "Measures " ++ String.fromInt start ++ "–" ++ String.fromInt end


{-| Splits an inclusive range of measures into consecutive ranges, each new one beginning at
one of the given measures. Measures outside the range, or at its very start, are ignored.
-}
divide : Int -> Int -> List Int -> List ( Int, Int )
divide start end divisions =
    let
        starts =
            start :: List.filter (\measure -> measure > start && measure <= end) divisions |> List.sort |> List.Extra.unique

        ends =
            List.map (\next -> next - 1) (List.drop 1 starts) ++ [ end ]
    in
    List.map2 Tuple.pair starts ends


{-| Encodes a section, leaving out the key the user chose when they have not chosen one.
-}
encode : Section -> Encode.Value
encode section =
    Encode.object
        ([ ( "id", Encode.string section.id )
         , ( "pieceId", Encode.string section.pieceId )
         , ( "name", Encode.string section.name )
         , ( "startMeasure", Encode.int section.startMeasure )
         , ( "endMeasure", Encode.int section.endMeasure )
         , ( "createdAt", Encode.int (Time.posixToMillis section.createdAt) )
         , ( "updatedAt", Encode.int (Time.posixToMillis section.updatedAt) )
         ]
            ++ chosenKeyField section.chosenKey
        )


chosenKeyField : Maybe ChosenKey -> List ( String, Encode.Value )
chosenKeyField chosen =
    chosen |> Maybe.map (\key -> [ ( "chosenKey", Key.encodeChosen key ) ]) |> Maybe.withDefault []


{-| Decodes a section. A section stored before sections recorded when they were last changed is
taken to have been last changed when it was created.
A section stored before the user could choose its key, or without a choice, has no chosen key.
-}
decoder : Decoder Section
decoder =
    Decode.map8 Section
        (Decode.field "id" Decode.string)
        (Decode.field "pieceId" Decode.string)
        (Decode.field "name" Decode.string)
        (Decode.field "startMeasure" Decode.int)
        (Decode.field "endMeasure" Decode.int)
        (Decode.maybe (Decode.field "chosenKey" Key.chosenDecoder))
        (Decode.field "createdAt" posixDecoder)
        (Decode.oneOf [ Decode.field "updatedAt" posixDecoder, Decode.field "createdAt" posixDecoder ])


posixDecoder : Decoder Time.Posix
posixDecoder =
    Decode.map Time.millisToPosix Decode.int
