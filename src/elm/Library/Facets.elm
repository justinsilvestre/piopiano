module Library.Facets exposing (Condition(..), Counts, Facet(..), Index, Selection, Source(..), clear, counts, hiddenForUnknownGrade, index, isNarrowed, matching, none, relax, relaxations, summary)

{-| Narrowing the library by chips in several facets (where a piece comes from, its grade, period, genre, and composer), by a typed search, and by leaving out pieces with harder passages.
Each facet holds at most one choice.
-}

import Dict exposing (Dict)
import Library.Collection as Collection exposing (Collection)
import Library.Composer as Composer
import Library.Genre as Genre exposing (Genre)
import Library.Period as Period exposing (Period)
import Library.Piece as Piece exposing (Piece)
import Set
import SightReading.PieceGrade as PieceGrade exposing (PieceGrade)


{-| `Yours` stands for the pieces the user added, `BuiltIn` for those that ship with the app.
-}
type Source
    = Yours
    | BuiltIn


{-| What the user has chosen. A composer is named as written in the pieces' details.
-}
type alias Selection =
    { source : Maybe Source
    , grade : Maybe Int
    , period : Maybe Period
    , genre : Maybe Genre
    , composer : Maybe String
    , search : String
    , leaveOutHarderPassages : Bool
    }


type Facet
    = SourceFacet
    | GradeFacet
    | PeriodFacet
    | GenreFacet
    | ComposerFacet


{-| Something that narrows the list, which the user can drop to find more pieces.
-}
type Condition
    = Chosen Facet
    | Searched
    | LeftOutHarderPassages


{-| The number of pieces each chip would show, in the order the chips appear. A source of `Nothing` stands for all pieces.
-}
type alias Counts =
    { sources : List ( Maybe Source, Int )
    , grades : List ( Int, Int )
    , periods : List ( Period, Int )
    , genres : List ( Genre, Int )
    , composers : List ( String, Int )
    }


{-| The library's pieces with what the facets need to know about each, worked out once.
-}
type Index
    = Index
        { entries : List Entry
        , composers : List String
        }


type alias Entry =
    { piece : Piece
    , source : Source
    , grade : Maybe Int
    , hasHarderPassage : Bool
    , collectionId : Maybe String
    }


none : Selection
none =
    { source = Nothing, grade = Nothing, period = Nothing, genre = Nothing, composer = Nothing, search = "", leaveOutHarderPassages = False }


isNarrowed : Selection -> Bool
isNarrowed selection =
    selection /= { none | search = selection.search } || String.trim selection.search /= ""


{-| Clears a facet's choice. Clearing the grade also stops leaving out pieces with harder passages, since that choice is offered only with a grade.
-}
clear : Facet -> Selection -> Selection
clear facet selection =
    if facet == GradeFacet then
        { selection | grade = Nothing, leaveOutHarderPassages = False }

    else
        without facet selection


relax : Condition -> Selection -> Selection
relax condition selection =
    case condition of
        Chosen facet ->
            clear facet selection

        Searched ->
            { selection | search = "" }

        LeftOutHarderPassages ->
            { selection | leaveOutHarderPassages = False }


without : Facet -> Selection -> Selection
without facet selection =
    case facet of
        SourceFacet ->
            { selection | source = Nothing }

        GradeFacet ->
            { selection | grade = Nothing }

        PeriodFacet ->
            { selection | period = Nothing }

        GenreFacet ->
            { selection | genre = Nothing }

        ComposerFacet ->
            { selection | composer = Nothing }


{-| Works out the facets of every piece, for the library's collections and the grades known so far.
-}
index : List Collection -> Dict String PieceGrade -> List Piece -> Index
index collections grades pieces =
    let
        membership =
            Collection.membership collections

        entry piece =
            let
                pieceGrade =
                    Dict.get piece.id grades
            in
            { piece = piece
            , source =
                if Piece.isBuiltIn piece then
                    BuiltIn

                else
                    Yours
            , grade = Maybe.map .grade pieceGrade
            , hasHarderPassage = Maybe.andThen .harderPassage pieceGrade /= Nothing
            , collectionId = Maybe.map .id (Dict.get piece.id membership)
            }
    in
    Index
        { entries = List.map entry pieces
        , composers = List.map Tuple.first (Composer.tally (List.map .composer pieces))
        }


{-| The pieces that match the selection, in the order they were given. A piece whose grade is not known matches no grade.
-}
matching : Selection -> Index -> List Piece
matching selection (Index { entries }) =
    List.filter (isMatch selection) entries |> List.map .piece


{-| How many pieces each chip would show if it were chosen in its facet, with every other choice kept.
-}
counts : Selection -> Index -> Counts
counts selection (Index { entries, composers }) =
    let
        searched =
            List.filter (isSearchMatch selection) entries

        matchingWithout facet =
            List.filter (isFacetMatch (without facet selection)) searched

        bySource =
            matchingWithout SourceFacet

        byGrade =
            tally .grade (matchingWithout GradeFacet)

        byPeriod =
            tally (.piece >> .period >> Maybe.map Period.label) (matchingWithout PeriodFacet)

        byGenre =
            tally (.piece >> .genre >> Maybe.map Genre.label) (matchingWithout GenreFacet)

        byComposer =
            tally (.piece >> .composer >> Just) (matchingWithout ComposerFacet)
    in
    { sources =
        [ ( Nothing, List.length bySource )
        , ( Just Yours, countWhere (.source >> (==) Yours) bySource )
        , ( Just BuiltIn, countWhere (.source >> (==) BuiltIn) bySource )
        ]
    , grades = List.map (\grade -> ( grade, lookup grade byGrade )) (List.range 0 PieceGrade.beyond)
    , periods = List.map (\period -> ( period, lookup (Period.label period) byPeriod )) Period.all
    , genres = List.map (\genre -> ( genre, lookup (Genre.label genre) byGenre )) Genre.all
    , composers = List.map (\composer -> ( composer, lookup composer byComposer )) composers
    }


{-| With a grade chosen, how many of the user's own pieces match everything else but are left out because their grade is not known.
-}
hiddenForUnknownGrade : Selection -> Index -> Int
hiddenForUnknownGrade selection (Index { entries }) =
    if selection.grade == Nothing then
        0

    else
        countWhere (\entry -> entry.source == Yours && entry.grade == Nothing && isMatch (without GradeFacet selection) entry) entries


{-| How many pieces match, and how many collections the matching built-in pieces belong to.
-}
summary : Selection -> Index -> { pieces : Int, collections : Int }
summary selection (Index { entries }) =
    let
        matched =
            List.filter (isMatch selection) entries
    in
    { pieces = List.length matched
    , collections = Set.size (Set.fromList (List.filterMap .collectionId matched))
    }


{-| Each condition that narrows the list, with how many pieces would match were it dropped as `relax` drops it.
-}
relaxations : Selection -> Index -> List ( Condition, Int )
relaxations selection (Index { entries }) =
    conditions selection
        |> List.map (\condition -> ( condition, countWhere (isMatch (relax condition selection)) entries ))


conditions : Selection -> List Condition
conditions selection =
    [ ( Searched, String.trim selection.search /= "" )
    , ( Chosen SourceFacet, selection.source /= Nothing )
    , ( Chosen GradeFacet, selection.grade /= Nothing )
    , ( Chosen PeriodFacet, selection.period /= Nothing )
    , ( Chosen GenreFacet, selection.genre /= Nothing )
    , ( Chosen ComposerFacet, selection.composer /= Nothing )
    , ( LeftOutHarderPassages, selection.leaveOutHarderPassages )
    ]
        |> List.filter Tuple.second
        |> List.map Tuple.first


isMatch : Selection -> Entry -> Bool
isMatch selection entry =
    isSearchMatch selection entry && isFacetMatch selection entry


isSearchMatch : Selection -> Entry -> Bool
isSearchMatch selection entry =
    Piece.matches selection.search entry.piece && not (selection.leaveOutHarderPassages && entry.hasHarderPassage)


isFacetMatch : Selection -> Entry -> Bool
isFacetMatch selection entry =
    allows selection.source (Just entry.source)
        && allows selection.grade entry.grade
        && allows selection.period entry.piece.period
        && allows selection.genre entry.piece.genre
        && allows selection.composer (Just entry.piece.composer)


allows : Maybe a -> Maybe a -> Bool
allows chosen value =
    chosen == Nothing || chosen == value


tally : (Entry -> Maybe comparable) -> List Entry -> Dict comparable Int
tally key entries =
    List.foldl
        (\entry tallied ->
            case key entry of
                Just value ->
                    Dict.insert value (lookup value tallied + 1) tallied

                Nothing ->
                    tallied
        )
        Dict.empty
        entries


lookup : comparable -> Dict comparable Int -> Int
lookup key tallied =
    Dict.get key tallied |> Maybe.withDefault 0


countWhere : (a -> Bool) -> List a -> Int
countWhere isCounted =
    List.foldl
        (\item count ->
            if isCounted item then
                count + 1

            else
                count
        )
        0
