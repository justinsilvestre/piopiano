module Page.HomeWelcome exposing (view)

{-| Home on a first visit, before anything is added, opened, or practiced: two ways in, a built-in collection or the user's own files.
-}

import Dict exposing (Dict)
import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Collection exposing (Collection)
import Page.HomeModel exposing (Msg(..))
import Page.LibraryCollectionCard as CollectionCard
import Route exposing (Route(..))
import Session exposing (Session)
import SightReading.PieceGrade exposing (PieceGrade)
import Ui.Format as Format


{-| The collections offered to start with, in the order shown.
-}
featuredCollectionIds : List String
featuredCollectionIds =
    [ "easy-classics", "teaching-pieces" ]


view : Session -> Dict String PieceGrade -> Html Msg
view session grades =
    Html.section [ Attr.class "home-welcome", Attr.attribute "aria-labelledby" "home-welcome-heading" ]
        [ Html.h2 [ Attr.id "home-welcome-heading", Attr.class "home-welcome-title" ] [ Html.text "Welcome to Piopiano" ]
        , Html.p [ Attr.class "home-welcome-intro" ]
            [ Html.text "Pick a piece and Piopiano shows the score and waits for each note as you play it. Pieces you practice show up here." ]
        , Html.div [ Attr.class "home-welcome-panels" ]
            [ Html.div [ Attr.class "home-welcome-panel" ]
                (Html.h3 [] [ Html.text "Start with a built-in piece" ]
                    :: Html.p [ Attr.class "home-welcome-note" ] [ Html.text "Public-domain pieces, from first steps to concert repertoire." ]
                    :: List.map (collectionLink grades) (featured session.collections)
                    ++ [ Html.a [ Attr.class "home-welcome-browse", Attr.href (Route.toPath (LibraryRoute Route.defaultQuery)) ] [ Html.text "Browse the library" ] ]
                )
            , Html.div [ Attr.class "home-welcome-panel" ]
                [ Html.h3 [] [ Html.text "Add your own" ]
                , Html.p [ Attr.class "home-welcome-note" ] [ Html.text "Export a score from your notation app as MusicXML (.musicxml, .xml, or .mxl)." ]
                , Html.button [ Attr.type_ "button", Attr.class "button button-primary", Events.onClick ImportPressed ] [ Html.text "Choose MusicXML files" ]
                ]
            ]
        ]


featured : List Collection -> List Collection
featured collections =
    List.filterMap (\id -> List.filter (\collection -> collection.id == id) collections |> List.head) featuredCollectionIds


collectionLink : Dict String PieceGrade -> Collection -> Html msg
collectionLink grades collection =
    Html.a [ Attr.class "home-welcome-collection", Attr.href (Route.toPath (CollectionRoute collection.id Route.defaultQuery)) ]
        [ Html.span [ Attr.class "home-welcome-collection-title" ] [ Html.text collection.title ]
        , Html.span [ Attr.class "home-welcome-note" ]
            [ Html.text
                (String.join " · "
                    (Format.quantity (List.length collection.pieces) "piece" "pieces"
                        :: (List.filterMap (\pieceId -> Dict.get pieceId grades |> Maybe.map .grade) collection.pieces
                                |> CollectionCard.gradeRange
                                |> Maybe.map List.singleton
                                |> Maybe.withDefault []
                           )
                    )
                )
            ]
        ]
