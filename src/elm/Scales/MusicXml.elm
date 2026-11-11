module Scales.MusicXml exposing (Score, write)

{-| Writes a scale or arpeggio as MusicXML: one staff for one hand, treble for the right and bass for the left, or a grand staff for both;
every note an eighth note, beamed in fours, the last held to the next beat and followed by rests to the end of the measure, then a final barline.
-}

import List.Extra
import Scales.MusicXmlParts as Parts exposing (StaffMeasure)
import Scales.Pitches exposing (Pitch)
import Scales.Rhythm as Rhythm
import Scales.Staffing as Staffing
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Key)


{-| `key` is `Nothing` for a score with no key signature. `beats` and `beatType` are the time signature,
and `beatsPerMinute` counts its beats, so that the tempo mark shows the beat the metronome clicks. A hand with no steps has no staff.
-}
type alias Score =
    { title : String
    , key : Maybe Key
    , beats : Int
    , beatType : Int
    , beatsPerMinute : Int
    , right : List (List Pitch)
    , left : List (List Pitch)
    }


write : Score -> String
write score =
    let
        staves =
            [ ( RightHand, score.right ), ( LeftHand, score.left ) ]
                |> List.filter (not << List.isEmpty << Tuple.second)
                |> List.indexedMap (\index ( hand, steps ) -> staffMeasures score (index + 1) hand steps)

        measureCount =
            List.map List.length staves |> List.maximum |> Maybe.withDefault 0
    in
    String.concat
        [ """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>"""
        , Parts.escape score.title
        , """</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
"""
        , List.Extra.transpose staves
            |> List.indexedMap (\index measure -> Parts.measure score { number = index + 1, isLast = index + 1 == measureCount, staffCount = List.length staves } measure)
            |> String.concat
        , """  </part>
</score-partwise>
"""
        ]


{-| A staff's measures, each with its events, its staffing, and whether its clef or octave sign changes there.
-}
staffMeasures : Score -> Int -> Hand -> List (List Pitch) -> List StaffMeasure
staffMeasures score number hand steps =
    let
        eventMeasures =
            Rhythm.measures { beats = score.beats, beatType = score.beatType } steps

        staffings =
            Staffing.forMeasures hand (List.map Rhythm.notesOf eventMeasures)

        previous =
            Nothing :: List.map Just staffings

        next =
            List.map Just (List.drop 1 staffings) ++ [ Nothing ]
    in
    List.map4
        (\events staffing before after ->
            { number = number
            , events = events
            , staffing = staffing
            , changesClef = Maybe.map .clef before /= Just staffing.clef
            , startsShift = staffing.octaveShift /= 0 && Maybe.map .octaveShift before /= Just staffing.octaveShift
            , endsShift = staffing.octaveShift /= 0 && Maybe.map .octaveShift after /= Just staffing.octaveShift
            }
        )
        eventMeasures
        staffings
        previous
        next
