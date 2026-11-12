module Library.Sort exposing (Credit(..), Group, Lookups, Sort(..), all, collections, creditName, label, lookups, pieces)

{-| The orders the library lists pieces in, and the collections that hold them.
-}

import Dict exposing (Dict)
import Library.Collection as Collection exposing (Collection)
import Library.Composer as Composer
import Library.Genre as Genre exposing (Genre)
import Library.Piece as Piece exposing (Piece)
import Progress.Attempt exposing (Mode(..))
import Progress.PieceProgress exposing (PieceProgress)
import SightReading.PieceGrade exposing (PieceGrade)
import Time


type Sort
    = SetOrder
    | RecentlyPracticed
    | RecentlyOpened
    | BestScores
    | Grade
    | Title
    | Composer


all : List Sort
all =
    [ SetOrder, RecentlyPracticed, RecentlyOpened, BestScores, Grade, Title, Composer ]


label : Sort -> String
label sort =
    case sort of
        SetOrder ->
            "Collection order"

        RecentlyPracticed ->
            "Recently practiced"

        RecentlyOpened ->
            "Recently opened"

        BestScores ->
            "Best scores"

        Grade ->
            "Grade"

        Title ->
            "Title"

        Composer ->
            "Composer"


{-| What sorting needs to know about the library. `collections` are in the order of the set, from beginner to advanced.
-}
type alias Lookups =
    { grades : Dict String PieceGrade
    , progress : Dict String PieceProgress
    , collections : List Collection
    , piecesById : Dict String Piece
    }


lookups : List Collection -> Dict String PieceGrade -> Dict String PieceProgress -> List Piece -> Lookups
lookups collectionList grades progress library =
    { grades = grades
    , progress = progress
    , collections = collectionList
    , piecesById = Dict.fromList (List.map (\piece -> ( piece.id, piece )) library)
    }


{-| A collection with its matching pieces. `total` counts the collection's pieces that are present, matching or not, and `practiced` the matching pieces with progress.
`genres` are the genres of the present pieces, the most common first.
-}
type alias Group =
    { collection : Collection
    , pieces : List Piece
    , total : Int
    , practiced : Int
    , sharedCredit : Maybe Credit
    , genres : List Genre
    }


{-| The composer, or else the arranger, that every piece of a collection has in common.
-}
type Credit
    = ComposedBy String
    | ArrangedBy String


{-| The name of the composer or arranger.
-}
creditName : Credit -> String
creditName credit =
    case credit of
        ComposedBy name ->
            name

        ArrangedBy name ->
            name


{-| Sorts pieces. In the order of the set, the user's own pieces come first in the order given, then built-in pieces by collection.
Pieces with no progress of the kind a sort needs come after the others, in the order of the set, as do pieces whose grade is not known.
-}
pieces : Lookups -> Sort -> List Piece -> List Piece
pieces lookupsUsed sort list =
    arrange (context lookupsUsed list) sort identity list


{-| Groups matching pieces by collection, each group's pieces in the given sort, and orders the groups by the same sort.
-}
collections : Lookups -> Sort -> List Piece -> List Group
collections lookupsUsed sort matching =
    let
        sorting =
            context lookupsUsed matching

        byCollection =
            groupByCollection lookupsUsed.collections matching
    in
    lookupsUsed.collections
        |> List.indexedMap Tuple.pair
        |> List.filterMap
            (\( position, collection ) ->
                Dict.get collection.id byCollection
                    |> Maybe.map (arrange sorting sort identity >> toGroup lookupsUsed collection >> Tuple.pair position)
            )
        |> arrangeGroups sorting sort
        |> List.map Tuple.second


groupByCollection : List Collection -> List Piece -> Dict String (List Piece)
groupByCollection collectionList matching =
    let
        membership =
            Collection.membership collectionList
    in
    List.foldl
        (\piece grouped ->
            case Dict.get piece.id membership of
                Just collection ->
                    Dict.update collection.id (Maybe.withDefault [] >> (::) piece >> Just) grouped

                Nothing ->
                    grouped
        )
        Dict.empty
        (List.filter Piece.isBuiltIn matching)


toGroup : Lookups -> Collection -> List Piece -> Group
toGroup lookupsUsed collection sorted =
    let
        present =
            Collection.presentPieces lookupsUsed.piecesById collection
    in
    { collection = collection
    , pieces = sorted
    , total = List.length present
    , practiced = List.length (List.filter (\piece -> Dict.member piece.id lookupsUsed.progress) sorted)
    , sharedCredit = sharedCredit present
    , genres = Genre.mostCommonFirst (List.filterMap .genre present)
    }


sharedCredit : List Piece -> Maybe Credit
sharedCredit present =
    case ( sharedBy .composer present, sharedBy .arranger present ) of
        ( Just composer, _ ) ->
            Just (ComposedBy composer)

        ( Nothing, Just arranger ) ->
            Just (ArrangedBy arranger)

        ( Nothing, Nothing ) ->
            Nothing


sharedBy : (Piece -> String) -> List Piece -> Maybe String
sharedBy credit present =
    case List.map credit present of
        first :: rest ->
            if String.trim first /= "" && List.all ((==) first) rest then
                Just first

            else
                Nothing

        [] ->
            Nothing


{-| Orders groups by their first piece in the sort, except by title and composer, which go by the collection's title and its first composer.
Each group holds at least one piece.
-}
arrangeGroups : Context -> Sort -> List ( Int, Group ) -> List ( Int, Group )
arrangeGroups sorting sort groups =
    case sort of
        Title ->
            sortByKey (\( position, group ) -> ( String.toLower group.collection.title, position )) groups

        Composer ->
            sortByKey (\( position, group ) -> ( firstComposerKey group.pieces, position )) groups

        _ ->
            List.filterMap (\( position, group ) -> List.head group.pieces |> Maybe.map (\first -> ( first, ( position, group ) ))) groups
                |> arrange sorting sort Tuple.first
                |> List.map Tuple.second


firstComposerKey : List Piece -> String
firstComposerKey list =
    List.map (.composer >> Composer.sortKey) list |> List.minimum |> Maybe.withDefault ""


{-| What a sort needs, with each piece's place in the order of the set worked out once.
-}
type alias Context =
    { lookups : Lookups
    , places : Dict String ( Int, Int, Int )
    }


context : Lookups -> List Piece -> Context
context lookupsUsed list =
    let
        collectionPlaces =
            lookupsUsed.collections
                |> List.indexedMap (\position collection -> List.indexedMap (\inSet pieceId -> ( pieceId, ( 1, position, inSet ) )) collection.pieces)
                |> List.concat
                |> Dict.fromList

        place given piece =
            if Piece.isBuiltIn piece then
                Dict.get piece.id collectionPlaces |> Maybe.withDefault ( 2, given, 0 )

            else
                ( 0, given, 0 )
    in
    { lookups = lookupsUsed
    , places = Dict.fromList (List.indexedMap (\given piece -> ( piece.id, place given piece )) list)
    }


setKey : Context -> Piece -> ( Int, Int, Int )
setKey sorting piece =
    Dict.get piece.id sorting.places |> Maybe.withDefault ( 3, 0, 0 )


arrange : Context -> Sort -> (a -> Piece) -> List a -> List a
arrange sorting sort toPiece items =
    let
        thenSetKey key piece =
            ( key piece, setKey sorting piece )
    in
    case sort of
        SetOrder ->
            sortByKey (toPiece >> setKey sorting) items

        RecentlyPracticed ->
            sortByKey (toPiece >> thenSetKey (practicedKey sorting.lookups.progress)) items

        RecentlyOpened ->
            sortByKey (toPiece >> thenSetKey openedKey) items

        BestScores ->
            sortByKey (toPiece >> thenSetKey (bestKey sorting.lookups.progress)) items

        Grade ->
            sortByKey (toPiece >> thenSetKey (\piece -> gradeKey (Dict.get piece.id sorting.lookups.grades))) items

        Title ->
            sortByKey (toPiece >> thenSetKey (.title >> String.toLower)) items

        Composer ->
            sortByKey (toPiece >> thenSetKey (\piece -> ( Composer.sortKey piece.composer, String.toLower piece.title ))) items


{-| Sorts the latest first, and pieces never practiced after the others.
-}
practicedKey : Dict String PieceProgress -> Piece -> ( Int, Int )
practicedKey progress piece =
    case Dict.get piece.id progress of
        Just { lastPracticedAt } ->
            ( 0, negate (Time.posixToMillis lastPracticedAt) )

        Nothing ->
            ( 1, 0 )


{-| Sorts the latest first, and pieces never opened, whose time is 0, after the others.
-}
openedKey : Piece -> ( Int, Int )
openedKey piece =
    case Time.posixToMillis piece.lastOpenedAt of
        0 ->
            ( 1, 0 )

        millis ->
            ( 0, negate millis )


{-| Sorts the highest first: by percentage, then a perfect run, then Perform before Learn.
-}
bestKey : Dict String PieceProgress -> Piece -> ( Int, ( Float, Int, Int ) )
bestKey progress piece =
    case Dict.get piece.id progress |> Maybe.andThen .best of
        Just { mode, score } ->
            ( 0, ( negate score.percent, rankUnless score.perfect, rankUnless (mode == PerformMode) ) )

        Nothing ->
            ( 1, ( 0, 0, 0 ) )


rankUnless : Bool -> Int
rankUnless isFirst =
    if isFirst then
        0

    else
        1


{-| Sorts known grades first, easiest first, and a harder passage after none.
-}
gradeKey : Maybe PieceGrade -> ( Int, Int )
gradeKey pieceGrade =
    case pieceGrade of
        Just { grade, harderPassage } ->
            ( grade, Maybe.map .grade harderPassage |> Maybe.withDefault 0 )

        Nothing ->
            ( 1000, 0 )


{-| Sorts by a key worked out once for each item rather than at each comparison.
-}
sortByKey : (a -> comparable) -> List a -> List a
sortByKey key items =
    List.map (\item -> ( key item, item )) items
        |> List.sortBy Tuple.first
        |> List.map Tuple.second
