module Page.LibraryCollectionCard exposing (Tally, gradeRange, moreText, practicedBar, progressText, view)

{-| A collection in the library's list: its heading with grade range and progress, its description, and a preview of its first matching pieces in the current sort.
-}

import Dict
import Html exposing (Html)
import Html.Attributes as Attr
import Library.Facets as Facets
import Library.Piece exposing (Piece)
import Library.Sort exposing (Credit(..), Group)
import Page.LibraryPieceRow as PieceRow
import Route exposing (LibraryQuery, ListView(..), Route(..))
import SightReading.PieceGrade as PieceGrade
import Ui.Format as Format


{-| How many pieces a group holds, how many of them match the chips, and how many of the matching ones are practiced.
-}
type alias Tally =
    { total : Int, matching : Int, practiced : Int }


previewCount : Int
previewCount =
    3


view : PieceRow.Context -> LibraryQuery -> Group -> Html msg
view found query group =
    let
        narrowed =
            Facets.isNarrowed query.selection

        tally =
            { total = group.total, matching = List.length group.pieces, practiced = group.practiced }

        link =
            Route.toPath (CollectionRoute group.collection.id { query | view = CollectionsView })

        gradeText =
            List.filterMap (\pieceId -> Dict.get pieceId found.grades |> Maybe.map .grade) group.collection.pieces
                |> gradeRange
    in
    Html.section [ Attr.class "collection-card", Attr.attribute "aria-label" group.collection.title ]
        [ Html.div [ Attr.class "collection-card-heading" ]
            [ Html.h2 [ Attr.class "collection-card-title" ]
                [ Html.a [ Attr.href link ] [ Html.text group.collection.title ]
                , credit group.sharedCredit
                ]
            , Html.span [ Attr.class "collection-card-progress" ]
                [ Html.text (String.join " · " (List.filterMap identity [ gradeText, Just (progressText narrowed tally) ]))
                , practicedBar narrowed tally
                ]
            ]
        , if String.isEmpty group.collection.description then
            Html.text ""

          else
            Html.p [ Attr.class "collection-card-description" ] [ Html.text group.collection.description ]
        , Html.ul [ Attr.class "piece-rows", Attr.attribute "aria-label" ("Pieces in " ++ group.collection.title) ]
            (List.map (preview found group) (List.take previewCount group.pieces))
        , Html.a [ Attr.class "collection-card-more", Attr.href link ]
            [ Html.text (moreText narrowed tally (min previewCount tally.matching)) ]
        ]


credit : Maybe Credit -> Html msg
credit shared =
    case shared of
        Just (ComposedBy name) ->
            Html.span [ Attr.class "collection-card-credit" ] [ Html.text (" · " ++ name) ]

        Just (ArrangedBy name) ->
            Html.span [ Attr.class "collection-card-credit" ] [ Html.text (" · arr. " ++ name) ]

        Nothing ->
            Html.text ""


preview : PieceRow.Context -> Group -> Piece -> Html msg
preview found group piece =
    PieceRow.view found
        { number = positionIn group.collection.pieces piece.id
        , withComposer = group.sharedCredit == Nothing
        , withCollection = False
        , actions = []
        , notes = []
        }
        piece


positionIn : List String -> String -> Maybe Int
positionIn pieceIds pieceId =
    List.indexedMap Tuple.pair pieceIds
        |> List.filter (Tuple.second >> (==) pieceId)
        |> List.head
        |> Maybe.map (Tuple.first >> (+) 1)


{-| The easiest and hardest grades among the given ones, as in "Initial to Grade 4", or one grade when they are all the same.
-}
gradeRange : List Int -> Maybe String
gradeRange grades =
    case ( List.minimum grades, List.maximum grades ) of
        ( Just easiest, Just hardest ) ->
            if easiest == hardest then
                Just (PieceGrade.label easiest)

            else
                Just (PieceGrade.label easiest ++ " to " ++ PieceGrade.label hardest)

        _ ->
            Nothing


{-| The size of a group and how much of it is practiced: "19 pieces · 4 practiced", or with chips chosen, "5 of 19 match · 1 practiced", where only matching pieces count.
-}
progressText : Bool -> Tally -> String
progressText narrowed tally =
    if narrowed then
        String.fromInt tally.matching
            ++ " of "
            ++ String.fromInt tally.total
            ++ " match · "
            ++ (if tally.practiced == 0 then
                    "none practiced"

                else
                    String.fromInt tally.practiced ++ " practiced"
               )

    else
        Format.quantity tally.total "piece" "pieces"
            ++ " · "
            ++ (if tally.practiced == 0 then
                    "not started"

                else
                    String.fromInt tally.practiced ++ " practiced"
               )


{-| A small bar showing the share of pieces practiced, out of the matching pieces when chips are chosen. Nothing shows before any are practiced.
-}
practicedBar : Bool -> Tally -> Html msg
practicedBar narrowed tally =
    let
        outOf =
            if narrowed then
                tally.matching

            else
                tally.total
    in
    if tally.practiced == 0 || outOf == 0 then
        Html.text ""

    else
        Html.span [ Attr.class "practiced-bar", Attr.attribute "aria-hidden" "true" ]
            [ Html.span [ Attr.style "width" (String.fromFloat (100 * toFloat tally.practiced / toFloat outOf) ++ "%") ] [] ]


{-| The link to the rest of a group, after the given number of previews: "Open collection (16 more)", or with chips chosen, "Show the 3 other matches".
-}
moreText : Bool -> Tally -> Int -> String
moreText narrowed tally shown =
    if narrowed && tally.matching > shown then
        if tally.matching - shown == 1 then
            "Show the other match"

        else
            "Show the " ++ String.fromInt (tally.matching - shown) ++ " other matches"

    else if not narrowed && tally.total > shown then
        "Open collection (" ++ String.fromInt (tally.total - shown) ++ " more)"

    else
        "Open collection"
