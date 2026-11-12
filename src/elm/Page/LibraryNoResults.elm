module Page.LibraryNoResults exposing (explanation, relaxationLabel, startHint, view)

{-| What the library shows when a typed search, with the chosen chips, matches nothing: why, and nearby searches that do match.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Facets as Facets exposing (Condition(..), Facet(..), Selection, Source(..))
import Library.Genre as Genre
import Library.Period as Period
import SightReading.PieceGrade as PieceGrade
import Ui.Format as Format


{-| `gradeCounts` are the counts on the grade chips, which leave the chosen grade out of account.
`relaxations` pair each condition with the number of pieces that match once it is dropped.
-}
view : (Selection -> msg) -> Selection -> List ( Int, Int ) -> List ( Condition, Int ) -> Html msg
view onChoose selection gradeCounts relaxations =
    Html.div [ Attr.class "library-no-results" ]
        [ Html.h2 [] [ Html.text "No pieces match" ]
        , Html.p [ Attr.class "library-no-results-why" ]
            [ Html.text (String.join " " (explanation selection :: (startHint selection gradeCounts |> Maybe.map List.singleton |> Maybe.withDefault []))) ]
        , Html.ul [ Attr.class "library-no-results-options", Attr.attribute "aria-label" "Nearby searches" ]
            (relaxations
                |> List.filter (\( _, count ) -> count > 0)
                |> List.map (option onChoose selection)
            )
        ]


option : (Selection -> msg) -> Selection -> ( Condition, Int ) -> Html msg
option onChoose selection ( condition, count ) =
    Html.li []
        [ Html.button [ Attr.type_ "button", Attr.class "library-no-results-option", Events.onClick (onChoose (Facets.relax condition selection)) ]
            [ Html.span [] [ Html.text (relaxationLabel selection condition) ]
            , Html.span [ Attr.class "library-no-results-count" ] [ Html.text (Format.quantity count "piece" "pieces") ]
            ]
        ]


{-| Why nothing matches, naming the search and the chips: "Nothing called "nocturne" is at Grade 2."
-}
explanation : Selection -> String
explanation selection =
    case ( searched selection, phrases selection ) of
        ( Just search, [] ) ->
            "Nothing is called " ++ quoted search ++ "."

        ( Just search, chosen ) ->
            "Nothing called " ++ quoted search ++ " is " ++ joinWithAnd chosen ++ "."

        ( Nothing, [] ) ->
            "The library is empty."

        ( Nothing, chosen ) ->
            "Nothing is " ++ joinWithAnd chosen ++ "."


{-| With a grade chosen, the easiest grade at which pieces match everything else: "Pieces called "nocturne" start at Grade 4."
-}
startHint : Selection -> List ( Int, Int ) -> Maybe String
startHint selection gradeCounts =
    let
        easiest =
            gradeCounts |> List.filter (\( _, count ) -> count > 0) |> List.map Tuple.first |> List.minimum
    in
    case ( selection.grade, easiest ) of
        ( Just _, Just grade ) ->
            Just
                ((searched selection |> Maybe.map (\search -> "Pieces called " ++ quoted search) |> Maybe.withDefault "Matching pieces")
                    ++ " start at "
                    ++ PieceGrade.label grade
                    ++ "."
                )

        _ ->
            Nothing


{-| The search that drops one condition, as in ""nocturne" at any grade" or "Everything at Grade 2".
-}
relaxationLabel : Selection -> Condition -> String
relaxationLabel selection condition =
    let
        relaxed =
            Facets.relax condition selection

        subject =
            searched relaxed |> Maybe.map quoted |> Maybe.withDefault "Everything"

        dropped =
            case condition of
                Chosen facet ->
                    [ anyPhrase facet ]

                Searched ->
                    []

                LeftOutHarderPassages ->
                    [ "including pieces with harder passages" ]
    in
    String.join " " (subject :: phrases relaxed ++ dropped)


anyPhrase : Facet -> String
anyPhrase facet =
    case facet of
        SourceFacet ->
            "built in or your own"

        GradeFacet ->
            "at any grade"

        PeriodFacet ->
            "from any period"

        GenreFacet ->
            "in any genre"

        ComposerFacet ->
            "by any composer"


searched : Selection -> Maybe String
searched selection =
    if String.trim selection.search == "" then
        Nothing

    else
        Just (String.trim selection.search)


quoted : String -> String
quoted text =
    "\"" ++ text ++ "\""


{-| The chosen chips as phrases that follow "is", as in "at Grade 2" or "by Chopin".
-}
phrases : Selection -> List String
phrases selection =
    List.filterMap identity
        [ selection.source |> Maybe.map sourcePhrase
        , selection.grade |> Maybe.map gradePhrase
        , selection.period |> Maybe.map (\period -> "from the " ++ Period.label period ++ " period")
        , selection.genre |> Maybe.map (\genre -> "in the " ++ String.toLower (Genre.label genre) ++ " genre")
        , selection.composer |> Maybe.map (\composer -> "by " ++ composer)
        , if selection.leaveOutHarderPassages then
            Just "without harder passages"

          else
            Nothing
        ]


sourcePhrase : Source -> String
sourcePhrase source =
    case source of
        Yours ->
            "among your pieces"

        BuiltIn ->
            "among the built-in pieces"


gradePhrase : Int -> String
gradePhrase grade =
    if grade <= 0 then
        "at Initial grade"

    else if grade >= PieceGrade.beyond then
        "beyond Grade 8"

    else
        "at " ++ PieceGrade.label grade


joinWithAnd : List String -> String
joinWithAnd items =
    case List.reverse items of
        [] ->
            ""

        [ only ] ->
            only

        [ last, first ] ->
            first ++ " and " ++ last

        last :: earlier ->
            String.join ", " (List.reverse earlier) ++ ", and " ++ last
