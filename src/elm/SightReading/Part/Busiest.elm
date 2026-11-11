module SightReading.Part.Busiest exposing (Busiest, Run, add, most, ofTimes, start)

{-| The busiest stretch of a half note's length, as `SightReading.HandTexture.busiestHalfNote` counts it, found from the strike times of each measure.
A stretch starting at a strike counts the strikes from it on that fall before its end, so only the stretches starting in a measure's last half note can reach into the next measures.
-}


{-| `inside` is the most strikes in a stretch that starts and ends in the measure, and `reaching` holds the end and the count within the measure of each stretch that may reach past it.
`times` are the measure's strike times, in order.
-}
type alias Busiest =
    { inside : Int
    , reaching : List ( Float, Int )
    , times : List Float
    }


halfNote : Float
halfNote =
    0.5


tolerance : Float
tolerance =
    1.0e-6


ofTimes : List Float -> Busiest
ofTimes times =
    let
        last =
            List.foldl max -(1 / 0) times

        stretches =
            stretchesOf times
    in
    { inside = List.foldl (Tuple.second >> max) 0 stretches
    , reaching = List.filter (\( end, _ ) -> end > last) stretches
    , times = times
    }


{-| For each strike, the end of the stretch starting at it and the strikes from it on before that end.
-}
stretchesOf : List Float -> List ( Float, Int )
stretchesOf times =
    case times of
        first :: later ->
            let
                end =
                    first + halfNote - tolerance
            in
            ( end, 1 + countBefore end later ) :: stretchesOf later

        [] ->
            []


countBefore : Float -> List Float -> Int
countBefore end times =
    case times of
        time :: later ->
            if time < end then
                1 + countBefore end later

            else
                0

        [] ->
            0


{-| The busiest stretch of a run of measures so far: the most strikes in a stretch that has ended, and the end and count of each stretch still open.
-}
type alias Run =
    { most : Int
    , open : List ( Float, Int )
    }


start : Run
start =
    { most = 0, open = [] }


{-| Adds the next measure's part to a run.
-}
add : Busiest -> Run -> Run
add part run =
    let
        count =
            List.length part.times

        extended =
            List.map (\( end, counted ) -> ( end, counted + countBefore end part.times, countBefore end part.times == count )) run.open

        closed =
            List.filter (\( _, _, isOpen ) -> not isOpen) extended
    in
    { most = List.foldl (\( _, counted, _ ) -> max counted) (max run.most part.inside) closed
    , open = List.filterMap (\( end, counted, isOpen ) -> ifOpen isOpen ( end, counted )) extended ++ part.reaching
    }


ifOpen : Bool -> a -> Maybe a
ifOpen isOpen value =
    if isOpen then
        Just value

    else
        Nothing


{-| The most strikes in any stretch of the run.
-}
most : Run -> Int
most run =
    List.foldl (Tuple.second >> max) run.most run.open
