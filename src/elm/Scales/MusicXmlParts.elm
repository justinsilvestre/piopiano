module Scales.MusicXmlParts exposing (Header, StaffMeasure, escape, measure)

{-| The MusicXML of one measure of a scale or arpeggio's score, and of the elements inside it.
-}

import Scales.Pitch exposing (Pitch)
import Scales.Rhythm as Rhythm exposing (Beam(..), Event(..), Value)
import Scales.Staffing exposing (Clef(..), Staffing)
import Score.Key exposing (Key, Letter(..))
import Score.KeySignature exposing (Mode(..))


{-| One staff's part of a measure. `number` is the staff's number, 1 for the upper staff.
`fingers` holds the printed fingers of the measure's struck events in order, one for each note.
-}
type alias StaffMeasure =
    { number : Int
    , events : List Event
    , fingers : List (List (Maybe Int))
    , staffing : Staffing
    , changesClef : Bool
    , startsShift : Bool
    , endsShift : Bool
    }


type alias Header a =
    { a | key : Maybe Key, beats : Int, beatType : Int, beatsPerMinute : Int }


measure : Header a -> { number : Int, isLast : Bool, staffCount : Int } -> List StaffMeasure -> String
measure header place staves =
    let
        isFirst =
            place.number == 1

        length =
            Rhythm.measureLength { beats = header.beats, beatType = header.beatType }
    in
    String.concat
        [ "    <measure number=\"" ++ String.fromInt place.number ++ "\">\n"
        , if isFirst then
            firstAttributes header place.staffCount staves ++ tempo header

          else
            clefChanges staves
        , List.map staffContent staves |> String.join ("      <backup><duration>" ++ String.fromInt length ++ "</duration></backup>\n")
        , if place.isLast then
            "      <barline location=\"right\"><bar-style>light-heavy</bar-style></barline>\n"

          else
            ""
        , "    </measure>\n"
        ]


firstAttributes : Header a -> Int -> List StaffMeasure -> String
firstAttributes header staffCount staves =
    String.concat
        [ "      <attributes><divisions>" ++ String.fromInt Rhythm.divisionsPerQuarter ++ "</divisions>"
        , keyElement header.key
        , "<time><beats>" ++ String.fromInt header.beats ++ "</beats><beat-type>" ++ String.fromInt header.beatType ++ "</beat-type></time>"
        , if staffCount > 1 then
            "<staves>" ++ String.fromInt staffCount ++ "</staves>"

          else
            ""
        , String.concat (List.map clefElement staves)
        , "</attributes>\n"
        ]


clefChanges : List StaffMeasure -> String
clefChanges staves =
    case List.filter .changesClef staves of
        [] ->
            ""

        changed ->
            "      <attributes>" ++ String.concat (List.map clefElement changed) ++ "</attributes>\n"


clefElement : StaffMeasure -> String
clefElement staff =
    let
        ( sign, line ) =
            case staff.staffing.clef of
                Treble ->
                    ( "G", "2" )

                Bass ->
                    ( "F", "4" )
    in
    "<clef number=\"" ++ String.fromInt staff.number ++ "\"><sign>" ++ sign ++ "</sign><line>" ++ line ++ "</line></clef>"


{-| A key signature counts sharps as positive fifths and flats as negative ones; a minor key has three fewer than the major key on the same note.
-}
keyElement : Maybe Key -> String
keyElement maybeKey =
    case maybeKey of
        Just key ->
            let
                ( offset, mode ) =
                    if key.mode == Minor then
                        ( -3, "minor" )

                    else
                        ( 0, "major" )
            in
            "<key><fifths>" ++ String.fromInt (fifthsAboveC key.tonic.letter + 7 * key.tonic.alteration + offset) ++ "</fifths><mode>" ++ mode ++ "</mode></key>"

        Nothing ->
            "<key><fifths>0</fifths></key>"


fifthsAboveC : Letter -> Int
fifthsAboveC letter =
    case letter of
        F ->
            -1

        C ->
            0

        G ->
            1

        D ->
            2

        A ->
            3

        E ->
            4

        B ->
            5


{-| The mark names the beat of the time signature, a quarter or a half note, while the playback tempo counts quarter notes, as MusicXML requires.
-}
tempo : Header a -> String
tempo header =
    String.concat
        [ "      <direction placement=\"above\"><direction-type><metronome><beat-unit>"
        , beatUnit header.beatType
        , "</beat-unit><per-minute>" ++ String.fromInt header.beatsPerMinute ++ "</per-minute></metronome></direction-type>"
        , "<staff>1</staff><sound tempo=\"" ++ String.fromInt (header.beatsPerMinute * 4 // header.beatType) ++ "\"/></direction>\n"
        ]


beatUnit : Int -> String
beatUnit beatType =
    case beatType of
        2 ->
            "half"

        8 ->
            "eighth"

        _ ->
            "quarter"


staffContent : StaffMeasure -> String
staffContent staff =
    String.concat
        [ if staff.startsShift then
            octaveShift staff (shiftType staff.staffing.octaveShift)

          else
            ""
        , String.concat (List.map2 (event staff) staff.events (fingersByEvent staff.events staff.fingers))
        , if staff.endsShift then
            octaveShift staff "stop"

          else
            ""
        ]


{-| MusicXML names an octave sign by the way the notes are moved on the page: an 8va sign moves them down.
-}
shiftType : Int -> String
shiftType octaves =
    if octaves > 0 then
        "down"

    else
        "up"


octaveShift : StaffMeasure -> String -> String
octaveShift staff kind =
    "      <direction placement=\""
        ++ (if staff.staffing.octaveShift > 0 then
                "above"

            else
                "below"
           )
        ++ "\"><direction-type><octave-shift type=\""
        ++ kind
        ++ "\" size=\"8\" number=\"1\"/></direction-type><staff>"
        ++ String.fromInt staff.number
        ++ "</staff></direction>\n"


{-| Pairs each event with the fingers of its notes, a rest with none.
-}
fingersByEvent : List Event -> List (List (Maybe Int)) -> List (List (Maybe Int))
fingersByEvent events fingers =
    case ( events, fingers ) of
        ( (Struck _ _ _) :: laterEvents, first :: rest ) ->
            first :: fingersByEvent laterEvents rest

        ( _ :: laterEvents, _ ) ->
            [] :: fingersByEvent laterEvents fingers

        ( [], _ ) ->
            []


event : StaffMeasure -> Event -> List (Maybe Int) -> String
event staff each fingers =
    case each of
        Struck notes value beam ->
            List.indexedMap
                (\index pitch ->
                    note staff.number
                        { value = value, isChord = index > 0, beam = beamIf (index == 0) beam, finger = List.drop index fingers |> List.head |> Maybe.andThen identity }
                        pitch
                )
                notes
                |> String.concat

        Rest value ->
            "      <note><rest/>" ++ timing staff.number value ++ "</note>\n"


beamIf : Bool -> Maybe Beam -> Maybe Beam
beamIf isFirst beam =
    if isFirst then
        beam

    else
        Nothing


note : Int -> { value : Value, isChord : Bool, beam : Maybe Beam, finger : Maybe Int } -> Pitch -> String
note staffNumber { value, isChord, beam, finger } pitch =
    String.concat
        [ "      <note>"
        , if isChord then
            "<chord/>"

          else
            ""
        , pitchElement pitch
        , timing staffNumber value
        , Maybe.map beamElement beam |> Maybe.withDefault ""
        , Maybe.map (fingeringElement staffNumber) finger |> Maybe.withDefault ""
        , "</note>\n"
        ]


{-| Prints a finger above the upper staff and below the lower one.
-}
fingeringElement : Int -> Int -> String
fingeringElement staffNumber finger =
    let
        placement =
            if staffNumber == 1 then
                "above"

            else
                "below"
    in
    "<notations><technical><fingering placement=\"" ++ placement ++ "\">" ++ String.fromInt finger ++ "</fingering></technical></notations>"


timing : Int -> Value -> String
timing staffNumber value =
    String.concat
        [ "<duration>" ++ String.fromInt value.duration ++ "</duration>"
        , "<voice>" ++ String.fromInt staffNumber ++ "</voice>"
        , "<type>" ++ value.name ++ "</type>"
        , if value.dotted then
            "<dot/>"

          else
            ""
        , "<staff>" ++ String.fromInt staffNumber ++ "</staff>"
        ]


pitchElement : Pitch -> String
pitchElement pitch =
    String.concat
        [ "<pitch><step>" ++ letterName pitch.spelling.letter ++ "</step>"
        , if pitch.spelling.alteration == 0 then
            ""

          else
            "<alter>" ++ String.fromInt pitch.spelling.alteration ++ "</alter>"
        , "<octave>" ++ String.fromInt pitch.octave ++ "</octave></pitch>"
        ]


beamElement : Beam -> String
beamElement beam =
    "<beam number=\"1\">"
        ++ (case beam of
                Begin ->
                    "begin"

                Continue ->
                    "continue"

                End ->
                    "end"
           )
        ++ "</beam>"


letterName : Letter -> String
letterName letter =
    case letter of
        C ->
            "C"

        D ->
            "D"

        E ->
            "E"

        F ->
            "F"

        G ->
            "G"

        A ->
            "A"

        B ->
            "B"


escape : String -> String
escape text =
    text
        |> String.replace "&" "&amp;"
        |> String.replace "<" "&lt;"
        |> String.replace ">" "&gt;"
