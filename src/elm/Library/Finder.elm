module Library.Finder exposing (Criteria, Order(..), arrange, clear, find, hiddenForUnknownLevel, initial, isChanged, isNarrowed, pageSize, setOrder, showMore)

{-| Finding pieces in a list: a search, filters by genre, period, composer, and level, and a choice of order.
-}

import Dict exposing (Dict)
import Library.Composer as Composer
import Library.Genre exposing (Genre)
import Library.Period exposing (Period)
import Library.Piece as Piece exposing (Piece)
import SightReading.PieceLevel exposing (PieceLevel)
import Time


{-| `SetOrder` keeps the order the pieces are given in, which for a collection is the order of the set.
-}
type Order
    = SetOrder
    | RecentFirst
    | ByTitle
    | ByComposer


{-| What the user has chosen. `defaultOrder` is the order the list is first shown in, to which clearing returns.
A composer is named as written in the pieces' details.
`shownCount` is how many of the matching pieces are shown, so that a search matching a thousand pieces does not show them all at once.
-}
type alias Criteria =
    { search : String
    , genre : Maybe Genre
    , period : Maybe Period
    , composer : Maybe String
    , level : Maybe PieceLevel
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
    { search = "", genre = Nothing, period = Nothing, composer = Nothing, level = Nothing, order = order, defaultOrder = order, shownCount = pageSize }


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
    String.trim criteria.search /= "" || criteria.genre /= Nothing || criteria.period /= Nothing || criteria.composer /= Nothing || criteria.level /= Nothing


{-| Whether anything differs from how the list is first shown, so that there is something to clear.
-}
isChanged : Criteria -> Bool
isChanged criteria =
    isNarrowed criteria || criteria.order /= criteria.defaultOrder


{-| The pieces that match every criterion, in the chosen order. A piece whose level is not known matches no level.
-}
find : Dict String PieceLevel -> Criteria -> List Piece -> List Piece
find levels criteria pieces =
    arrange criteria.order (List.filter (matches levels criteria) pieces)


{-| How many of the pieces match everything but the chosen level, and are left out only because their level is not known.
-}
hiddenForUnknownLevel : Dict String PieceLevel -> Criteria -> List Piece -> Int
hiddenForUnknownLevel levels criteria pieces =
    if criteria.level == Nothing then
        0

    else
        List.filter (\piece -> not (Dict.member piece.id levels) && matches levels { criteria | level = Nothing } piece) pieces
            |> List.length


matches : Dict String PieceLevel -> Criteria -> Piece -> Bool
matches levels criteria piece =
    Piece.matches criteria.search piece
        && Piece.inCategory criteria.genre criteria.period piece
        && (criteria.composer == Nothing || criteria.composer == Just piece.composer)
        && (criteria.level == Nothing || criteria.level == Dict.get piece.id levels)


{-| Orders pieces. Pieces never opened come after the others when ordered by recency, by title among themselves.
-}
arrange : Order -> List Piece -> List Piece
arrange order pieces =
    case order of
        SetOrder ->
            pieces

        RecentFirst ->
            sortByKey (\piece -> ( negate (Time.posixToMillis piece.lastOpenedAt), String.toLower piece.title )) pieces

        ByTitle ->
            sortByKey (\piece -> String.toLower piece.title) pieces

        ByComposer ->
            sortByKey (\piece -> ( Composer.sortKey piece.composer, String.toLower piece.title )) pieces


{-| Sorts by a key worked out once for each piece rather than at each comparison.
-}
sortByKey : (Piece -> comparable) -> List Piece -> List Piece
sortByKey key pieces =
    List.map (\piece -> ( key piece, piece )) pieces
        |> List.sortBy Tuple.first
        |> List.map Tuple.second
