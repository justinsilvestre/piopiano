module Page.LibraryFilterChip exposing (Chip(..), accessibleName, choose, composerLabels, facetLabel, facetName, hasChoice, isChosen, label, shortName, showLabel, summary, thousands)

{-| The chips that narrow the library, one choice per facet, and the words shown on and around them.
-}

import Library.Composer as Composer
import Library.Facets as Facets exposing (Facet(..), Selection, Source(..))
import Library.Genre as Genre exposing (Genre)
import Library.Period as Period exposing (Period)
import SightReading.PieceGrade as PieceGrade


{-| A chip in one of the facets. `SourceChip Nothing` is the Pieces facet's "All".
-}
type Chip
    = SourceChip (Maybe Source)
    | GradeChip Int
    | PeriodChip Period
    | GenreChip Genre
    | ComposerChip String


{-| Selects the chip in place of any other choice in its facet, or clears the facet when the chip is already selected.
-}
choose : Chip -> Selection -> Selection
choose chip selection =
    if isChosen chip selection then
        Facets.clear (facet chip) selection

    else
        select chip selection


select : Chip -> Selection -> Selection
select chip selection =
    case chip of
        SourceChip source ->
            { selection | source = source }

        GradeChip grade ->
            { selection | grade = Just grade }

        PeriodChip period ->
            { selection | period = Just period }

        GenreChip genre ->
            { selection | genre = Just genre }

        ComposerChip composer ->
            { selection | composer = Just composer }


isChosen : Chip -> Selection -> Bool
isChosen chip selection =
    case chip of
        SourceChip source ->
            selection.source == source

        GradeChip grade ->
            selection.grade == Just grade

        PeriodChip period ->
            selection.period == Just period

        GenreChip genre ->
            selection.genre == Just genre

        ComposerChip composer ->
            selection.composer == Just composer


facet : Chip -> Facet
facet chip =
    case chip of
        SourceChip _ ->
            SourceFacet

        GradeChip _ ->
            GradeFacet

        PeriodChip _ ->
            PeriodFacet

        GenreChip _ ->
            GenreFacet

        ComposerChip _ ->
            ComposerFacet


hasChoice : Facet -> Selection -> Bool
hasChoice shown selection =
    chosenLabel shown selection /= Nothing


{-| The words on a chip in its facet's row, where the facet's name stands beside it: "3" in the Grade row.
-}
label : Chip -> String
label chip =
    case chip of
        SourceChip source ->
            Maybe.map sourceName source |> Maybe.withDefault "All"

        GradeChip grade ->
            if grade >= PieceGrade.beyond then
                "Beyond 8"

            else if grade <= 0 then
                "Initial"

            else
                String.fromInt grade

        PeriodChip period ->
            Period.label period

        GenreChip genre ->
            Genre.label genre

        ComposerChip composer ->
            shortName composer


facetName : Facet -> String
facetName shown =
    case shown of
        SourceFacet ->
            "Pieces"

        GradeFacet ->
            "Grade"

        PeriodFacet ->
            "Period"

        GenreFacet ->
            "Genre"

        ComposerFacet ->
            "Composer"


{-| The words on a facet's button on phones: the choice, such as "Grade 4", or the facet's name when nothing is chosen.
-}
facetLabel : Facet -> Selection -> String
facetLabel shown selection =
    case ( shown, chosenLabel shown selection ) of
        ( _, Just chosen ) ->
            chosen

        ( SourceFacet, Nothing ) ->
            "All"

        ( _, Nothing ) ->
            facetName shown


chosenLabel : Facet -> Selection -> Maybe String
chosenLabel shown selection =
    case shown of
        SourceFacet ->
            Maybe.map sourceName selection.source

        GradeFacet ->
            Maybe.map PieceGrade.label selection.grade

        PeriodFacet ->
            Maybe.map Period.label selection.period

        GenreFacet ->
            Maybe.map Genre.label selection.genre

        ComposerFacet ->
            Maybe.map shortName selection.composer


{-| The family name, or the whole name when it is not a person's: "Bach", "Traditional".
-}
shortName : String -> String
shortName composer =
    String.split "," (Composer.listed composer)
        |> List.head
        |> Maybe.withDefault composer


{-| The names for a row of composer chips: family names, or the listed names of composers who share a family name.
-}
composerLabels : List String -> List String
composerLabels composers =
    let
        shortNames =
            List.map shortName composers

        isShared name =
            List.length (List.filter ((==) name) shortNames) > 1
    in
    List.map2
        (\composer name ->
            if isShared name then
                Composer.listed composer

            else
                name
        )
        composers
        shortNames


sourceName : Source -> String
sourceName source =
    case source of
        Yours ->
            "Added by you"

        BuiltIn ->
            "Built in"


{-| How many pieces match and how many collections they belong to, such as "38 pieces in 9 collections".
-}
summary : { pieces : Int, collections : Int } -> String
summary counted =
    if counted.collections == 0 then
        pieces counted.pieces

    else
        pieces counted.pieces ++ " in " ++ quantity counted.collections "collection" "collections"


{-| What a screen reader announces for a chip with a count: "Romantic, 306 pieces".
-}
accessibleName : String -> Int -> String
accessibleName name count =
    name ++ ", " ++ pieces count


{-| The words on the button that closes a sheet: "Show 38 pieces".
-}
showLabel : Int -> String
showLabel count =
    "Show " ++ pieces count


pieces : Int -> String
pieces count =
    quantity count "piece" "pieces"


quantity : Int -> String -> String -> String
quantity count singular plural =
    thousands count
        ++ " "
        ++ (if count == 1 then
                singular

            else
                plural
           )


{-| A whole number with commas between groups of three digits: "1,008".
-}
thousands : Int -> String
thousands number =
    if abs number < 1000 then
        String.fromInt number

    else
        thousands (number // 1000) ++ "," ++ String.padLeft 3 '0' (String.fromInt (abs (remainderBy 1000 number)))
