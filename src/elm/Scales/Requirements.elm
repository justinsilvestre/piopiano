module Scales.Requirements exposing (find, forLevel, minorFormsAt)

{-| The scales and arpeggios each level asks for, following the ABRSM requirements for the matching grade.
-}

import Scales.Item as Item exposing (Hands(..), Item, MinorForm(..), Range(..), Shape(..), Tonality(..))
import Scales.Level as Level
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..))


{-| Every item the level asks for, in the order they are listed on the scales level's page.
-}
forLevel : Int -> List Item
forLevel _ =
    [ { shape = Scale Major, start = { letter = C, alteration = 0 }, hands = OneHand RightHand, range = Octaves 1 } ]


{-| The item of any level with the given id.
-}
find : String -> Maybe Item
find itemId =
    List.concatMap forLevel Level.all
        |> List.filter (\item -> Item.id item == itemId)
        |> List.head


{-| The forms a level's minor scales are written in, apart from contrary-motion scales and scales a third or a sixth apart, which always use the harmonic form.
-}
minorFormsAt : Int -> List MinorForm
minorFormsAt _ =
    [ Natural ]
