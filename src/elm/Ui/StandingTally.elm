module Ui.StandingTally exposing (Tally, count, view)

{-| How many of a level's patterns, scales, or arpeggios stand where: a bar divided in proportion, with the counts beneath it.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Ui.StandingMark as StandingMark exposing (Mark(..))


type alias Tally =
    { well : Int
    , workedOn : Int
    , comingUp : Int
    }


{-| Counts marks. What is not available yet counts as coming up.
-}
count : List Mark -> Tally
count marks =
    let
        countOf mark =
            List.length (List.filter ((==) mark) marks)
    in
    { well = countOf Well, workedOn = countOf WorkedOn, comingUp = countOf ComingUp + countOf NotAvailable }


{-| `wellLabel` names the best standing, as in "read well" or "played well".
-}
view : String -> Tally -> Html msg
view wellLabel tally =
    let
        parts =
            [ ( Well, tally.well, wellLabel ), ( WorkedOn, tally.workedOn, "being worked on" ), ( ComingUp, tally.comingUp, "coming up" ) ]
    in
    Html.div [ Attr.class "standing-tally" ]
        [ Html.div [ Attr.class "standing-tally-bar", Attr.attribute "aria-hidden" "true" ] (List.filterMap segment parts)
        , Html.div [ Attr.class "standing-tally-counts" ] (List.map counted parts)
        ]


segment : ( Mark, Int, String ) -> Maybe (Html msg)
segment ( mark, amount, _ ) =
    if amount > 0 then
        Just (Html.span [ Attr.class ("standing-tally-segment " ++ segmentClass mark), Attr.style "flex-grow" (String.fromInt amount) ] [])

    else
        Nothing


segmentClass : Mark -> String
segmentClass mark =
    case mark of
        Well ->
            "standing-tally-well"

        WorkedOn ->
            "standing-tally-worked-on"

        _ ->
            "standing-tally-coming-up"


counted : ( Mark, Int, String ) -> Html msg
counted ( mark, amount, label ) =
    StandingMark.view mark (String.fromInt amount ++ " " ++ label)
