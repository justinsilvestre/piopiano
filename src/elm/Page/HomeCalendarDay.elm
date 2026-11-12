module Page.HomeCalendarDay exposing (Kind(..), description, kindOf)

{-| What was practiced on one square of the practice calendar, and how it is described.
-}

import Calendar exposing (Day)
import Progress.PracticeDays as PracticeDays exposing (PracticeDays)
import Ui.Format as Format


type Kind
    = NoPractice
    | SightReadingOnly
    | PlayingOnly
    | Both


kindOf : Day -> PracticeDays -> Kind
kindOf day practiceDays =
    let
        kinds =
            PracticeDays.kindsOn day practiceDays
    in
    if kinds.sightReading && kinds.playing then
        Both

    else if kinds.sightReading then
        SightReadingOnly

    else if kinds.playing then
        PlayingOnly

    else
        NoPractice


{-| The date and what was practiced, for the hover text and the screen-reader label of a square.
-}
description : Day -> Kind -> String
description day kind =
    Format.calendarDay day ++ ": " ++ practiced kind


practiced : Kind -> String
practiced kind =
    case kind of
        NoPractice ->
            "no practice"

        SightReadingOnly ->
            "sight-reading"

        PlayingOnly ->
            "pieces or scales"

        Both ->
            "sight-reading, and pieces or scales"
