module Scales.Notation exposing (musicXml, piece)

{-| The score of a scale or arpeggio at a level, which sets its speed and its time signature: 4/4 up to Level 4 and 2/2 from Level 5.
-}

import Library.Piece exposing (Piece)
import Scales.Item as Item exposing (Item)
import Scales.MusicXml as MusicXml
import Scales.Pitches as Pitches
import Scales.Speed as Speed
import Time


musicXml : Int -> Item -> String
musicXml level item =
    let
        { right, left } =
            Pitches.steps item
    in
    MusicXml.write
        { title = Item.name item
        , key = Nothing
        , beats = 4
        , beatType = 4
        , quarterNotesPerMinute = Speed.notesPerSecond level item * 30
        , right = right
        , left = left
        }


{-| The score as a piece that can be opened with its score but is never stored. Its id is the item's id, and its title the item's name.
-}
piece : Int -> Item -> Piece
piece level item =
    { id = Item.id item
    , title = Item.name item
    , composer = ""
    , arranger = ""
    , genre = Nothing
    , period = Nothing
    , fileName = ""
    , musicXml = musicXml level item
    , chosenKey = Nothing
    , filledByAssistant = []
    , addedAt = Time.millisToPosix 0
    , lastOpenedAt = Time.millisToPosix 0
    , edition = Nothing
    }
