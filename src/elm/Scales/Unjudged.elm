module Scales.Unjudged exposing (forLevel)

{-| What the matching ABRSM grade asks of scales and arpeggios that the app does not judge, such as staccato or fingering, each with the reason.
-}


forLevel : Int -> List { requirement : String, reason : String }
forLevel level =
    List.filterMap (\( levels, unjudged ) -> maybeIf (List.member level levels) unjudged)
        [ ( [ 5 ]
          , { requirement = "Staccato, in the A♭ major and F minor scales with one hand"
            , reason = keyHoldingReason
            }
          )
        , ( [ 6 ]
          , { requirement = "Legato or staccato, as the examiner chooses, in the scales and chromatic scales with hands together"
            , reason = keyHoldingReason
            }
          )
        , ( [ 7, 8 ]
          , { requirement = "Legato or staccato, as the examiner chooses, in every scale with hands together"
            , reason = keyHoldingReason
            }
          )
        , ( [ 7 ]
          , { requirement = "A second, staccato scale in thirds"
            , reason = "The app does not judge how long each key is held, so the scale in thirds is played once, at its legato speed."
            }
          )
        , ( [ 8 ]
          , { requirement = "Staccato, in the scale in sixths"
            , reason = keyHoldingReason
            }
          )
        , ( List.range 0 8
          , { requirement = "Fingering"
            , reason = "The app knows which keys you press, but not which fingers you press them with."
            }
          )
        ]


keyHoldingReason : String
keyHoldingReason =
    "The app does not judge how long each key is held, so these are judged by their notes and timing alone."


maybeIf : Bool -> value -> Maybe value
maybeIf condition value =
    if condition then
        Just value

    else
        Nothing
