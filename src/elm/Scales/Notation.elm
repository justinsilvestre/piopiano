module Scales.Notation exposing (musicXml, piece)

{-| The score of a scale or arpeggio at a level, which sets its speed and its time signature: 4/4 up to Level 4 and 2/2 from Level 5.
-}

import Library.Piece exposing (Piece)
import Scales.Fingering as Fingering
import Scales.Item as Item exposing (Item, Shape(..), Tonality(..))
import Scales.MusicXml as MusicXml
import Scales.Pitches as Pitches
import Scales.Speed as Speed
import Score.Key exposing (Key)
import Score.KeySignature as KeySignature
import Time


musicXml : Int -> Item -> String
musicXml level item =
    let
        steps =
            Pitches.steps item

        fingers =
            Fingering.fingers item steps

        ( beats, beatType ) =
            if level >= 5 then
                ( 2, 2 )

            else
                ( 4, 4 )
    in
    MusicXml.write
        { title = Item.name item
        , key = keyOf item
        , beats = beats
        , beatType = beatType
        , beatsPerMinute = Speed.beatsPerMinute level item
        , right = steps.right
        , left = steps.left
        , fingers = { right = Fingering.printed steps.right fingers.right, left = Fingering.printed steps.left fingers.left }
        }


{-| The key whose signature the score is written in. A dominant seventh is written in the major key it belongs to;
chromatic, whole-tone, and diminished-seventh shapes have no key.
-}
keyOf : Item -> Maybe Key
keyOf item =
    let
        inKey tonality =
            case tonality of
                Major ->
                    Just { tonic = item.start, mode = KeySignature.Major }

                Minor _ ->
                    Just { tonic = item.start, mode = KeySignature.Minor }
    in
    case item.shape of
        Scale tonality ->
            inKey tonality

        Arpeggio tonality _ ->
            inKey tonality

        ScaleInThirds ->
            inKey Major

        ScaleInSixths ->
            inKey Major

        DominantSeventh ->
            inKey Major

        Chromatic ->
            Nothing

        WholeTone ->
            Nothing

        DiminishedSeventh ->
            Nothing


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
