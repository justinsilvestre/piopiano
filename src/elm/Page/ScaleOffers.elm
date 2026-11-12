module Page.ScaleOffers exposing (actionLabel, actionRoute, list, view)

{-| The scales and arpeggios offered for practice today, each with one button to learn it or to play it from memory.
Shown on Home, on the scales home, and in the scales panel of the sight-reading home.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Route exposing (Route(..))
import Scales.Choice as Choice exposing (Action(..), Offer)
import Scales.Item as Item
import Scales.Request exposing (Request(..))
import Session exposing (Session)


{-| The offers for the given scales level.
-}
view : Session -> Int -> Html msg
view session level =
    list (Choice.forHome session.zone session.now level session.data.scaleAttempts)


list : List Offer -> Html msg
list offers =
    Html.ul [ Attr.class "scale-offers" ] (List.map offerRow offers)


offerRow : Offer -> Html msg
offerRow offer =
    Html.li [ Attr.class "scale-offer" ]
        [ Html.span [ Attr.class "scale-offer-name" ]
            [ if offer.practicedToday then
                Html.span [ Attr.class "scale-offer-done", Attr.attribute "role" "img", Attr.attribute "aria-label" "practiced today" ] [ Html.text "✓" ]

              else
                Html.text ""
            , Html.text (Item.name offer.item)
            , if offer.isNew then
                Html.span [ Attr.class "scale-offer-new" ] [ Html.text "new" ]

              else
                Html.text ""
            ]
        , Html.a [ Attr.class "button button-small scale-offer-action", Attr.href (Route.toPath (actionRoute offer)) ]
            [ Html.text (actionLabel offer.action) ]
        ]


actionLabel : Action -> String
actionLabel action =
    case action of
        Learn ->
            "Learn"

        FromMemory ->
            "From memory"


{-| Where the offer's button leads: the item's score to learn it, or a practice sitting to play it from memory.
-}
actionRoute : Offer -> Route
actionRoute offer =
    case offer.action of
        Learn ->
            ScaleItemRoute (Item.id offer.item)

        FromMemory ->
            ScalesExerciseRoute (Practice (Item.id offer.item))
