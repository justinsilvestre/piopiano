module Scales.MusicXmlTest exposing (suite)

import Expect
import Regex
import Scales.Item exposing (Hands(..), Inversion(..), Item, MinorForm(..), Motion(..), Range(..), Shape(..), Tonality(..))
import Scales.MusicXml as MusicXml
import Scales.Notation as Notation
import Scales.Pitches as Pitches
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..), Spelling)
import Score.KeySignature as KeySignature
import Test exposing (Test, describe, test)


natural : Letter -> Spelling
natural letter =
    { letter = letter, alteration = 0 }


rightHand : Shape -> Spelling -> Range -> Item
rightHand shape start range =
    { shape = shape, start = start, hands = OneHand RightHand, range = range }


together : Shape -> Spelling -> Range -> Item
together shape start range =
    { shape = shape, start = start, hands = Together Similar { left = start, right = start }, range = range }


cMajor : Item
cMajor =
    rightHand (Scale Major) (natural C) (Octaves 1)


{-| Writes an item's notes in C major at a tempo, in 4/4 or 2/2 as the beat type says.
-}
written : Int -> Int -> Item -> String
written beatType beatsPerMinute item =
    let
        { right, left } =
            Pitches.steps item
    in
    MusicXml.write
        { title = "Scale & arpeggio"
        , key = Just { tonic = natural C, mode = KeySignature.Major }
        , beats = beatType
        , beatType = beatType
        , beatsPerMinute = beatsPerMinute
        , right = right
        , left = left
        , fingers = { right = [], left = [] }
        }


count : String -> String -> Int
count part whole =
    List.length (String.indexes part whole)


lastMeasure : String -> String
lastMeasure xml =
    String.split "<measure " xml |> List.reverse |> List.head |> Maybe.withDefault ""


{-| Whether every opening tag is closed in order, ignoring the XML declaration and the document type.
-}
isWellFormed : String -> Bool
isWellFormed xml =
    let
        tags =
            Regex.fromString "<(/?)([A-Za-z][\\w-]*)[^>]*?(/?)>"
                |> Maybe.withDefault Regex.never

        step match stack =
            case ( match.submatches, stack ) of
                ( [ Just "/", Just name, _ ], Just (open :: rest) ) ->
                    if open == name then
                        Just rest

                    else
                        Nothing

                ( [ Just "/", _, _ ], _ ) ->
                    Nothing

                ( [ _, _, Just "/" ], _ ) ->
                    stack

                ( [ _, Just name, _ ], Just open ) ->
                    Just (name :: open)

                _ ->
                    stack
    in
    List.foldl step (Just []) (Regex.find tags xml) == Just []


suite : Test
suite =
    describe "Scales.MusicXml.write"
        [ describe "for the time signature"
            [ test "writes 4/4 up to Level 4" <|
                \_ -> Notation.musicXml 4 cMajor |> String.contains "<beats>4</beats><beat-type>4</beat-type>" |> Expect.equal True
            , test "writes 2/2 from Level 5" <|
                \_ -> Notation.musicXml 5 cMajor |> String.contains "<beats>2</beats><beat-type>2</beat-type>" |> Expect.equal True
            ]
        , describe "for the tempo"
            [ test "marks the half-note beat of 2/2" <|
                \_ -> written 2 76 cMajor |> String.contains "<beat-unit>half</beat-unit><per-minute>76</per-minute>" |> Expect.equal True
            , test "plays back 2/2 in quarter notes per minute" <|
                \_ -> written 2 76 cMajor |> String.contains "<sound tempo=\"152\"/>" |> Expect.equal True
            , test "marks the quarter-note beat of 4/4" <|
                \_ -> written 4 66 cMajor |> String.contains "<beat-unit>quarter</beat-unit><per-minute>66</per-minute>" |> Expect.equal True
            ]
        , describe "for the key signature"
            [ test "writes two sharps for D major" <|
                \_ ->
                    Notation.musicXml 2 (rightHand (Scale Major) (natural D) (Octaves 2))
                        |> String.contains "<key><fifths>2</fifths><mode>major</mode></key>"
                        |> Expect.equal True
            , test "writes five sharps for G sharp minor" <|
                \_ ->
                    Notation.musicXml 6 (together (Scale (Minor Harmonic)) { letter = G, alteration = 1 } (Octaves 4))
                        |> String.contains "<key><fifths>5</fifths><mode>minor</mode></key>"
                        |> Expect.equal True
            , test "writes one flat for D minor" <|
                \_ ->
                    Notation.musicXml 0 (rightHand (Scale (Minor Natural)) (natural D) (Octaves 1))
                        |> String.contains "<fifths>-1</fifths>"
                        |> Expect.equal True
            , test "writes the key of a dominant seventh's key note" <|
                \_ ->
                    Notation.musicXml 6 (together DominantSeventh (natural D) (Octaves 4))
                        |> String.contains "<key><fifths>2</fifths><mode>major</mode></key>"
                        |> Expect.equal True
            , test "writes no key signature for a chromatic scale" <|
                \_ ->
                    Notation.musicXml 2 (rightHand Chromatic (natural D) (Octaves 1))
                        |> String.contains "<key><fifths>0</fifths></key>"
                        |> Expect.equal True
            ]
        , describe "for the notes"
            [ test "beams the eighth notes in fours" <|
                \_ -> written 4 66 cMajor |> count "<beam number=\"1\">begin</beam>" |> Expect.equal 4
            , test "writes every note but the last as an eighth note" <|
                \_ -> written 4 66 cMajor |> count "<type>eighth</type>" |> Expect.equal 14
            , test "holds the last note of a two-octave scale to the next beat and fills the measure with a quarter rest" <|
                \_ ->
                    written 4 66 (rightHand (Scale Major) (natural C) (Octaves 2))
                        |> lastMeasure
                        |> String.contains "<type>quarter</type><staff>1</staff></note>\n      <note><rest/><duration>2</duration>"
                        |> Expect.equal True
            , test "holds the last note of a two-octave scale in 2/2 to the next half-note beat" <|
                \_ ->
                    written 2 76 (rightHand (Scale Major) (natural C) (Octaves 2))
                        |> lastMeasure
                        |> String.contains "<duration>4</duration><voice>1</voice><type>half</type>"
                        |> Expect.equal True
            , test "fills the last measure of a four-octave scale with a quarter rest and a half rest" <|
                \_ ->
                    written 4 66 (together (Scale Major) (natural C) (Octaves 4))
                        |> lastMeasure
                        |> count "<rest/><duration>2</duration><voice>1</voice><type>quarter</type><staff>1</staff></note>\n      <note><rest/><duration>4</duration>"
                        |> Expect.equal 1
            , test "ends with a final barline" <|
                \_ -> written 4 66 cMajor |> lastMeasure |> String.contains "<bar-style>light-heavy</bar-style>" |> Expect.equal True
            , test "writes no fingering" <|
                \_ -> written 4 66 cMajor |> String.contains "<fingering>" |> Expect.equal False
            ]
        , describe "for the staves"
            [ test "writes one staff in the treble clef for the right hand" <|
                \_ -> written 4 66 cMajor |> count "<clef " |> Expect.equal 1
            , test "writes the left hand alone in the bass clef" <|
                \_ ->
                    written 4 66 { cMajor | hands = OneHand LeftHand }
                        |> String.contains "<clef number=\"1\"><sign>F</sign><line>4</line></clef>"
                        |> Expect.equal True
            , test "writes a grand staff for hands together" <|
                \_ -> written 4 66 (together (Scale Major) (natural C) (Octaves 1)) |> String.contains "<staves>2</staves>" |> Expect.equal True
            , test "writes the left hand's notes on the lower staff when the hands play together" <|
                \_ -> written 4 66 (together (Scale Major) (natural C) (Octaves 1)) |> count "<staff>2</staff>" |> Expect.equal 15
            , test "writes an 8va sign over the top of a four-octave scale" <|
                \_ -> written 4 66 (together (Scale Major) (natural C) (Octaves 4)) |> String.contains "type=\"down\" size=\"8\"" |> Expect.equal True
            , test "closes every octave sign it opens" <|
                \_ ->
                    written 4 66 (together (Scale Major) (natural C) (Octaves 4))
                        |> (\xml -> count "type=\"down\" size=\"8\"" xml + count "type=\"up\" size=\"8\"" xml - count "type=\"stop\"" xml)
                        |> Expect.equal 0
            ]
        , describe "for the fingering"
            [ test "prints the right hand's first finger above the staff" <|
                \_ ->
                    Notation.musicXml 1 cMajor
                        |> String.contains "<step>C</step><octave>4</octave></pitch><duration>1</duration><voice>1</voice><type>eighth</type><staff>1</staff><beam number=\"1\">begin</beam><notations><technical><fingering placement=\"above\">1</fingering></technical></notations>"
                        |> Expect.equal True
            , test "prints the fingers of a one-octave C major scale where the source would" <|
                \_ -> Notation.musicXml 1 cMajor |> count "<fingering " |> Expect.equal 7
            , test "prints the left hand's fingers below the lower staff" <|
                \_ -> Notation.musicXml 1 (together (Scale Major) (natural C) (Octaves 1)) |> String.contains "<fingering placement=\"below\">5</fingering>" |> Expect.equal True
            ]
        , describe "for the document"
            [ test "writes the title with its special characters escaped" <|
                \_ -> written 4 66 cMajor |> String.contains "<work-title>Scale &amp; arpeggio</work-title>" |> Expect.equal True
            , test "writes well-formed XML for hands together" <|
                \_ -> Notation.musicXml 8 (together (Arpeggio Major SecondInversion) (natural C) (Octaves 4)) |> isWellFormed |> Expect.equal True
            , test "writes well-formed XML for a scale in thirds" <|
                \_ -> Notation.musicXml 7 (rightHand ScaleInThirds (natural G) (Octaves 2)) |> isWellFormed |> Expect.equal True
            ]
        ]
