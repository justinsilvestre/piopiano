module Ui.GradeLabel exposing (inline, inlineText, partsText, stacked)

{-| A piece's grade, with the grade its much harder passage reaches, as in "Grade 1" and "(parts at 2)".
-}

import Html exposing (Html)
import Html.Attributes as Attr
import SightReading.PieceGrade as PieceGrade exposing (PieceGrade)


{-| The grade on one line, and the harder passage's grade on a small line below it.
-}
stacked : Maybe PieceGrade -> Html msg
stacked pieceGrade =
    case pieceGrade of
        Just { grade, harderPassage } ->
            Html.span [ Attr.class "grade-label" ]
                (Html.span [] [ Html.text (PieceGrade.label grade) ]
                    :: (harderPassage
                            |> Maybe.map (\passage -> [ Html.span [ Attr.class "grade-label-parts" ] [ Html.text (partsText passage.grade) ] ])
                            |> Maybe.withDefault []
                       )
                )

        Nothing ->
            Html.span [ Attr.class "grade-label grade-label-unknown" ] [ Html.text (inlineText Nothing) ]


inline : Maybe PieceGrade -> Html msg
inline pieceGrade =
    Html.span [ Attr.classList [ ( "grade-label-inline", True ), ( "grade-label-unknown", pieceGrade == Nothing ) ] ]
        [ Html.text (inlineText pieceGrade) ]


{-| The grade and the harder passage's grade on one line, as in "Grade 3 (parts at 4)".
-}
inlineText : Maybe PieceGrade -> String
inlineText pieceGrade =
    case pieceGrade of
        Just { grade, harderPassage } ->
            PieceGrade.label grade ++ (harderPassage |> Maybe.map (\passage -> " " ++ partsText passage.grade) |> Maybe.withDefault "")

        Nothing ->
            "Working out grade"


{-| The grade of a harder passage, as in "(parts at 2)", "(parts at Initial)", or "(parts at Beyond 8)".
-}
partsText : Int -> String
partsText grade =
    "(parts at " ++ shortName grade ++ ")"


shortName : Int -> String
shortName grade =
    if grade >= PieceGrade.beyond then
        "Beyond 8"

    else if grade <= 0 then
        "Initial"

    else
        String.fromInt grade
