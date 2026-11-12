module Library.PieceFixtures exposing (arrangedBy, builtIn, by, collection, inGenre, inPeriod, openedAt, piece)

{-| Builders for library pieces in tests. Every piece starts as the user's own, with its lowercased title as its id and no other details.
-}

import Library.Collection exposing (Collection)
import Library.Genre exposing (Genre)
import Library.Period exposing (Period)
import Library.Piece exposing (Piece)
import Time


piece : String -> Piece
piece title =
    { id = String.toLower title, title = title, composer = "", arranger = "", genre = Nothing, period = Nothing, fileName = "", musicXml = "", chosenKey = Nothing, filledByAssistant = [], addedAt = Time.millisToPosix 0, lastOpenedAt = Time.millisToPosix 0, edition = Nothing }


builtIn : Piece -> Piece
builtIn original =
    { original | edition = Just { file = original.id ++ ".musicxml", license = "", source = "" } }


by : String -> Piece -> Piece
by composer original =
    { original | composer = composer }


arrangedBy : String -> Piece -> Piece
arrangedBy arranger original =
    { original | arranger = arranger }


inGenre : Genre -> Piece -> Piece
inGenre genre original =
    { original | genre = Just genre }


inPeriod : Period -> Piece -> Piece
inPeriod period original =
    { original | period = Just period }


openedAt : Int -> Piece -> Piece
openedAt millis original =
    { original | lastOpenedAt = Time.millisToPosix millis }


{-| A collection of the given pieces, in that order, with its lowercased title as its id.
-}
collection : String -> List Piece -> Collection
collection title members =
    { id = String.toLower title, title = title, description = "", pieces = List.map .id members }
