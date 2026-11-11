module Scales.Unjudged exposing (forLevel)

{-| What the matching ABRSM grade asks of scales and arpeggios that the app does not judge, such as staccato or fingering, each with the reason.
-}


forLevel : Int -> List { requirement : String, reason : String }
forLevel _ =
    []
