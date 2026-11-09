module Library.Finder exposing (Criteria, Order(..), arrange, clear, find, hiddenForUnknownGrade, initial, isChanged, isNarrowed, pageSize, setOrder, showMore)

{-| Finding pieces in a list: a search, filters by genre, period, composer, and grade, and a choice of order.
-}

import Dict exposing (Dict)
import Library.Composer as Composer
import Library.Genre exposing (Genre)
import Library.Period exposing (Period)
import Library.Piece as Piece exposing (Piece)
import SightReading.PieceGrade exposing (PieceGrade)
import Time


{-| `SetOrder` keeps the order the pieces are given in, which for a collection is the order of the set.
-}
type Order
    = SetOrder
    | RecentFirst
    | ByTitle
    | ByComposer
    | ByGrade


{-| What the user has chosen. `defaultOrder` is the order the list is first shown in, to which clearing returns.
A composer is named as written in the pieces' details.
`shownCount` is how many of the matching pieces are shown, so that a search matching a thousand pieces does not show them all at once.
-}
type alias Criteria =
    { search : String
    , genre : Maybe Genre
    , period : Maybe Period
    , composer : Maybe String
    , grade : Maybe Int
    , leaveOutHarderPassages : Bool
    , order : Order
    , defaultOrder : Order
    , shownCount : Int
    }


{-| How many more matching pieces are shown at a time.
-}
pageSize : Int
pageSize =
    100


{-| No search or filters, in the given order.
-}
initial : Order -> Criteria
initial order =
    { search = "", genre = Nothing, period = Nothing, composer = Nothing, grade = Nothing, leaveOutHarderPassages = False, order = order, defaultOrder = order, shownCount = pageSize }


clear : Criteria -> Criteria
clear criteria =
    initial criteria.defaultOrder


showMore : Criteria -> Criteria
showMore criteria =
    { criteria | shownCount = criteria.shownCount + pageSize }


setOrder : Order -> Criteria -> Criteria
setOrder order criteria =
    { criteria | order = order }


{-| Whether a search or any filter narrows the list.
-}
isNarrowed : Criteria -> Bool
isNarrowed criteria =
    String.trim criteria.search /= "" || criteria.genre /= Nothing || criteria.period /= Nothing || criteria.composer /= Nothing || criteria.grade /= Nothing || criteria.leaveOutHarderPassages


{-| Whether anything differs from how the list is first shown, so that there is something to clear.
-}
isChanged : Criteria -> Bool
isChanged criteria =
    isNarrowed criteria || criteria.order /= criteria.defaultOrder


{-| The pieces that match every criterion, in the chosen order. A piece whose grade is not known matches no grade,
and is not left out for harder passages.
-}
find : Dict String PieceGrade -> Criteria -> List Piece -> List Piece
find grades criteria pieces =
    arrange grades criteria.order (List.filter (matches grades criteria) pieces)


{-| How many of the pieces match everything but the chosen grade, and are left out only because their grade is not known.
-}
hiddenForUnknownGrade : Dict String PieceGrade -> Criteria -> List Piece -> Int
hiddenForUnknownGrade grades criteria pieces =
    if criteria.grade == Nothing then
        0

    else
        List.filter (\piece -> not (Dict.member piece.id grades) && matches grades { criteria | grade = Nothing } piece) pieces
            |> List.length


matches : Dict String PieceGrade -> Criteria -> Piece -> Bool
matches grades criteria piece =
    let
        pieceGrade =
            Dict.get piece.id grades
    in
    Piece.matches criteria.search piece
        && Piece.inCategory criteria.genre criteria.period piece
        && (criteria.composer == Nothing || criteria.composer == Just piece.composer)
        && (criteria.grade == Nothing || criteria.grade == Maybe.map .grade pieceGrade)
        && not (criteria.leaveOutHarderPassages && Maybe.andThen .harderPassage pieceGrade /= Nothing)


{-| Orders pieces. Pieces never opened come after the others when ordered by recency, by title among themselves.
By grade, a piece with a harder passage comes after the others of its grade, and pieces whose grade is not known come last.
-}
arrange : Dict String PieceGrade -> Order -> List Piece -> List Piece
arrange grades order pieces =
    case order of
        SetOrder ->
            pieces

        RecentFirst ->
            sortByKey (\piece -> ( negate (Time.posixToMillis piece.lastOpenedAt), String.toLower piece.title )) pieces

        ByTitle ->
            sortByKey (\piece -> String.toLower piece.title) pieces

        ByComposer ->
            sortByKey (\piece -> ( Composer.sortKey piece.composer, String.toLower piece.title )) pieces

        ByGrade ->
            sortByKey (\piece -> ( gradeKey (Dict.get piece.id grades), String.toLower piece.title )) pieces


{-| Sorts known grades first, easiest first, and a harder passage after none.
-}
gradeKey : Maybe PieceGrade -> ( Int, Int )
gradeKey pieceGrade =
    case pieceGrade of
        Just { grade, harderPassage } ->
            ( grade, Maybe.map .grade harderPassage |> Maybe.withDefault 0 )

        Nothing ->
            ( 1000, 0 )


{-| Sorts by a key worked out once for each piece rather than at each comparison.
-}
sortByKey : (Piece -> comparable) -> List Piece -> List Piece
sortByKey key pieces =
    List.map (\piece -> ( key piece, piece )) pieces
        |> List.sortBy Tuple.first
        |> List.map Tuple.second
