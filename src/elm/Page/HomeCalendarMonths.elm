module Page.HomeCalendarMonths exposing (labels)

{-| The month names above the columns of the practice calendar.
-}

import Calendar exposing (Day)
import Ui.Format as Format


{-| For each week, the name of the month that starts in it, if one does.
-}
labels : List (List Day) -> List (Maybe String)
labels weeks =
    List.map monthStartingIn weeks


monthStartingIn : List Day -> Maybe String
monthStartingIn week =
    week
        |> List.filter (\( _, _, day ) -> day == 1)
        |> List.head
        |> Maybe.map (\( _, month, _ ) -> Format.monthName month)
