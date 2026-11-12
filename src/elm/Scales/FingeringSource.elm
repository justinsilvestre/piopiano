module Scales.FingeringSource exposing (Anchors, ArpeggioRow, arpeggio, diminishedSeventh, dominantSeventh, majorScale, minorScale)

{-| Fingering transcribed from the appendix of Oscar Beringer's _Tägliche technische Studien_ (Bosworth, 1903; IMSLP #240712),
"Tonleitern und Arpeggien mit dem Normal-Fingersatz", pages 90 to 110.
Keys and notes are written as names such as "F#" or "Bb", and each table is looked up by the key's name.
-}

import Dict


{-| A note of each hand that settles the rest of its fingering, going up and going down.
-}
type alias Anchors =
    { right : { up : String, down : String }
    , left : { up : String, down : String }
    }


{-| The note each hand plays with its fourth finger in a major scale.
-}
majorScale : String -> Maybe Anchors
majorScale =
    lookup <|
        List.map same
            [ ( "C", "B", "D" )
            , ( "G", "F#", "A" )
            , ( "D", "C#", "E" )
            , ( "A", "G#", "B" )
            , ( "E", "D#", "F#" )
            , ( "B", "A#", "F#" )
            , ( "F#", "A#", "F#" )
            , ( "Db", "Bb", "Gb" )
            , ( "Ab", "Bb", "Db" )
            , ( "Eb", "Bb", "Ab" )
            , ( "Bb", "Bb", "Eb" )
            , ( "F", "Bb", "G" )
            ]


{-| The note each hand plays with its fourth finger in a minor scale, harmonic or melodic.
A natural minor scale has the notes of the melodic minor scale coming down, so it takes that fingering both ways.
-}
minorScale : { harmonic : String -> Maybe Anchors, melodic : String -> Maybe Anchors }
minorScale =
    { harmonic =
        lookup <|
            List.map same
                [ ( "C", "B", "D" )
                , ( "G", "F#", "A" )
                , ( "D", "C#", "E" )
                , ( "A", "G#", "B" )
                , ( "E", "D#", "F#" )
                , ( "B", "A#", "F#" )
                , ( "F#", "G#", "F#" )
                , ( "C#", "D#", "F#" )
                , ( "G#", "A#", "C#" )
                , ( "Eb", "Bb", "Gb" )
                , ( "Bb", "Bb", "Gb" )
                , ( "F", "Bb", "G" )
                ]
    , melodic =
        lookup
            [ ( "C", { right = { up = "B", down = "Bb" }, left = { up = "D", down = "D" } } )
            , ( "G", { right = { up = "F#", down = "F" }, left = { up = "A", down = "A" } } )
            , ( "D", { right = { up = "C#", down = "C" }, left = { up = "E", down = "E" } } )
            , ( "A", { right = { up = "G#", down = "G" }, left = { up = "B", down = "B" } } )
            , ( "E", { right = { up = "D#", down = "D" }, left = { up = "F#", down = "F#" } } )
            , ( "B", { right = { up = "A#", down = "A" }, left = { up = "F#", down = "F#" } } )
            , ( "F#", { right = { up = "D#", down = "G#" }, left = { up = "F#", down = "F#" } } )
            , ( "C#", { right = { up = "A#", down = "D#" }, left = { up = "F#", down = "F#" } } )
            , ( "G#", { right = { up = "A#", down = "A#" }, left = { up = "C#", down = "F#" } } )
            , ( "Eb", { right = { up = "Bb", down = "Bb" }, left = { up = "Gb", down = "Gb" } } )
            , ( "Bb", { right = { up = "Bb", down = "Bb" }, left = { up = "G", down = "Gb" } } )
            , ( "F", { right = { up = "Bb", down = "Bb" }, left = { up = "G", down = "G" } } )
            ]
    }


{-| The note each hand plays with its third or fourth finger in an arpeggio, in root position and in its first and second inversions.
-}
arpeggio : { major : String -> Maybe (List ArpeggioRow), minor : String -> Maybe (List ArpeggioRow) }
arpeggio =
    { major =
        lookupRows
            [ ( "C", [ ( ( "G", 3 ), ( "E", 4 ) ), ( ( "C", 4 ), ( "G", 4 ) ), ( ( "E", 4 ), ( "C", 3 ) ) ] )
            , ( "G", [ ( ( "D", 3 ), ( "B", 4 ) ), ( ( "G", 4 ), ( "D", 4 ) ), ( ( "B", 4 ), ( "G", 3 ) ) ] )
            , ( "D", [ ( ( "A", 3 ), ( "F#", 3 ) ), ( ( "F#", 4 ), ( "F#", 4 ) ), ( ( "F#", 4 ), ( "D", 3 ) ) ] )
            , ( "A", [ ( ( "E", 3 ), ( "C#", 3 ) ), ( ( "C#", 4 ), ( "C#", 4 ) ), ( ( "C#", 4 ), ( "A", 3 ) ) ] )
            , ( "E", [ ( ( "B", 3 ), ( "G#", 3 ) ), ( ( "G#", 4 ), ( "G#", 4 ) ), ( ( "G#", 4 ), ( "E", 3 ) ) ] )
            , ( "B", [ ( ( "F#", 3 ), ( "D#", 3 ) ), ( ( "F#", 3 ), ( "D#", 4 ) ), ( ( "F#", 3 ), ( "D#", 3 ) ) ] )
            , ( "F#", [ ( ( "C#", 3 ), ( "A#", 4 ) ), ( ( "F#", 4 ), ( "C#", 4 ) ), ( ( "A#", 4 ), ( "F#", 3 ) ) ] )
            , ( "Db", [ ( ( "Db", 4 ), ( "Ab", 4 ) ), ( ( "Db", 4 ), ( "Ab", 4 ) ), ( ( "Db", 4 ), ( "Ab", 4 ) ) ] )
            , ( "Ab", [ ( ( "Ab", 4 ), ( "Eb", 4 ) ), ( ( "Ab", 4 ), ( "Eb", 4 ) ), ( ( "Ab", 4 ), ( "Eb", 4 ) ) ] )
            , ( "Eb", [ ( ( "Eb", 4 ), ( "Bb", 4 ) ), ( ( "Eb", 4 ), ( "Bb", 4 ) ), ( ( "Eb", 4 ), ( "Bb", 4 ) ) ] )
            , ( "Bb", [ ( ( "Bb", 4 ), ( "Bb", 3 ) ), ( ( "Bb", 4 ), ( "F", 4 ) ), ( ( "D", 4 ), ( "Bb", 3 ) ) ] )
            , ( "F", [ ( ( "C", 3 ), ( "A", 4 ) ), ( ( "F", 4 ), ( "C", 4 ) ), ( ( "A", 4 ), ( "F", 3 ) ) ] )
            ]
    , minor =
        lookupRows
            [ ( "C", [ ( ( "G", 3 ), ( "Eb", 4 ) ), ( ( "Eb", 4 ), ( "Eb", 4 ) ), ( ( "Eb", 3 ), ( "C", 3 ) ) ] )
            , ( "G", [ ( ( "D", 3 ), ( "Bb", 4 ) ), ( ( "Bb", 4 ), ( "Bb", 4 ) ), ( ( "Bb", 3 ), ( "G", 3 ) ) ] )
            , ( "D", [ ( ( "A", 3 ), ( "F", 4 ) ), ( ( "D", 4 ), ( "A", 4 ) ), ( ( "F", 4 ), ( "D", 3 ) ) ] )
            , ( "A", [ ( ( "E", 3 ), ( "C", 4 ) ), ( ( "A", 4 ), ( "E", 4 ) ), ( ( "C", 4 ), ( "A", 3 ) ) ] )
            , ( "E", [ ( ( "B", 3 ), ( "G", 4 ) ), ( ( "E", 4 ), ( "B", 4 ) ), ( ( "G", 4 ), ( "E", 3 ) ) ] )
            , ( "B", [ ( ( "F#", 3 ), ( "D", 4 ) ), ( ( "B", 4 ), ( "F#", 4 ) ), ( ( "F#", 3 ), ( "F#", 4 ) ) ] )
            , ( "F#", [ ( ( "F#", 4 ), ( "C#", 4 ) ), ( ( "F#", 4 ), ( "C#", 4 ) ), ( ( "F#", 4 ), ( "C#", 4 ) ) ] )
            , ( "C#", [ ( ( "C#", 4 ), ( "G#", 4 ) ), ( ( "C#", 4 ), ( "G#", 4 ) ), ( ( "C#", 4 ), ( "G#", 4 ) ) ] )
            , ( "G#", [ ( ( "G#", 4 ), ( "D#", 4 ) ), ( ( "G#", 4 ), ( "D#", 4 ) ), ( ( "G#", 4 ), ( "D#", 4 ) ) ] )
            , ( "Eb", [ ( ( "Bb", 3 ), ( "Gb", 4 ) ), ( ( "Eb", 4 ), ( "Bb", 4 ) ), ( ( "Gb", 3 ), ( "Eb", 3 ) ) ] )
            , ( "Bb", [ ( ( "Db", 3 ), ( "Bb", 3 ) ), ( ( "Db", 3 ), ( "Bb", 3 ) ), ( ( "Db", 3 ), ( "Bb", 3 ) ) ] )
            , ( "F", [ ( ( "C", 3 ), ( "Ab", 4 ) ), ( ( "Ab", 3 ), ( "Ab", 4 ) ), ( ( "Ab", 3 ), ( "F", 3 ) ) ] )
            ]
    }


{-| One position of an arpeggio: for each hand, a note and the finger it plays that note with.
-}
type alias ArpeggioRow =
    ( ( String, Int ), ( String, Int ) )


{-| The note each hand plays with its thumb in the dominant seventh of a key, in root position.
-}
dominantSeventh : String -> Maybe { right : String, left : String }
dominantSeventh =
    lookup <|
        List.map thumbs
            [ ( "C", "G", "G" )
            , ( "G", "D", "D" )
            , ( "D", "A", "A" )
            , ( "A", "E", "E" )
            , ( "E", "B", "B" )
            , ( "B", "E", "E" )
            , ( "F#", "E#", "B" )
            , ( "Db", "C", "C" )
            , ( "Ab", "G", "G" )
            , ( "Eb", "D", "F" )
            , ( "Bb", "F", "F" )
            , ( "F", "C", "C" )
            ]


{-| The note each hand plays with its thumb in a diminished seventh, by the note it starts on.
-}
diminishedSeventh : String -> Maybe { right : String, left : String }
diminishedSeventh =
    lookup <|
        List.map thumbs
            [ ( "C", "C", "C" )
            , ( "Eb", "A", "C" )
            , ( "E", "E", "E" )
            , ( "Bb", "E", "G" )
            , ( "G#", "B", "F" )
            , ( "B", "B", "B" )
            ]


same : ( String, String, String ) -> ( String, Anchors )
same ( key, right, left ) =
    ( key, { right = { up = right, down = right }, left = { up = left, down = left } } )


thumbs : ( String, String, String ) -> ( String, { right : String, left : String } )
thumbs ( key, right, left ) =
    ( key, { right = right, left = left } )


lookup : List ( String, a ) -> String -> Maybe a
lookup rows =
    let
        table =
            Dict.fromList rows
    in
    \key -> Dict.get key table


lookupRows : List ( String, List ArpeggioRow ) -> String -> Maybe (List ArpeggioRow)
lookupRows =
    lookup
