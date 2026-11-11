module Scales.AttemptFixtures exposing (arpeggio, attempt, chromatic, scaleC, scaleD, scaleE, scaleF)

import Scales.Attempt exposing (Attempt, Kind)
import Scales.Item exposing (Hands(..), Inversion(..), Item, Range(..), Shape(..), Tonality(..))
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..))
import Time


{-| An attempt of the given item and kind, started at the given millisecond, with the given notes score and a timing score of 1.
-}
attempt : Kind -> Item -> Int -> Float -> Attempt
attempt kind item millis notes =
    { id = String.fromInt millis
    , itemId = Scales.Item.id item
    , kind = kind
    , level = 1
    , notes = notes
    , timing = Just 1
    , flow = 1
    , tempoBpm = 66
    , startedAt = Time.millisToPosix millis
    , durationMs = 10000
    }


scaleStartingOn : Letter -> Item
scaleStartingOn letter =
    { shape = Scale Major, start = { letter = letter, alteration = 0 }, hands = OneHand RightHand, range = Octaves 1 }


scaleC : Item
scaleC =
    scaleStartingOn C


scaleD : Item
scaleD =
    scaleStartingOn D


scaleE : Item
scaleE =
    scaleStartingOn E


scaleF : Item
scaleF =
    scaleStartingOn F


arpeggio : Item
arpeggio =
    { scaleC | shape = Arpeggio Major RootPosition }


chromatic : Item
chromatic =
    { scaleC | shape = Chromatic }
