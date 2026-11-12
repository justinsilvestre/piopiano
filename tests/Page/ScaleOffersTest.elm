module Page.ScaleOffersTest exposing (suite)

import Expect
import Html
import Html.Attributes as Attr
import Page.ScaleOffers as ScaleOffers
import Route exposing (Route(..))
import Scales.AttemptFixtures exposing (scaleC)
import Scales.Choice exposing (Action(..), Offer)
import Scales.Item as Item
import Scales.Request exposing (Request(..))
import Test exposing (Test, describe, test)
import Test.Html.Query as Query
import Test.Html.Selector as Selector


offer : Action -> Offer
offer action =
    { item = scaleC, action = action, isNew = False, practicedToday = False }


{-| An offer to play from memory with the given marks.
-}
marked : { isNew : Bool, practicedToday : Bool } -> Offer
marked { isNew, practicedToday } =
    { item = scaleC, action = FromMemory, isNew = isNew, practicedToday = practicedToday }


shown : Offer -> Query.Single msg
shown anOffer =
    ScaleOffers.list [ anOffer ] |> Query.fromHtml


suite : Test
suite =
    describe "Page.ScaleOffers"
        [ describe "actionLabel"
            [ test "is Learn for an item to learn from its score" <|
                \_ -> ScaleOffers.actionLabel Learn |> Expect.equal "Learn"
            , test "is From memory for an item to play from memory" <|
                \_ -> ScaleOffers.actionLabel FromMemory |> Expect.equal "From memory"
            ]
        , describe "actionRoute"
            [ test "opens the item's score to learn it" <|
                \_ -> ScaleOffers.actionRoute (offer Learn) |> Expect.equal (ScaleItemRoute (Item.id scaleC))
            , test "starts a practice sitting to play it from memory" <|
                \_ -> ScaleOffers.actionRoute (offer FromMemory) |> Expect.equal (ScalesExerciseRoute (Practice (Item.id scaleC)))
            ]
        , describe "list"
            [ test "names the item in full" <|
                \_ -> shown (offer Learn) |> Query.has [ Selector.text (Item.name scaleC) ]
            , test "links the action button to its route" <|
                \_ ->
                    shown (offer FromMemory)
                        |> Query.find [ Selector.tag "a" ]
                        |> Query.has [ Selector.attribute (Attr.href (Route.toPath (ScalesExerciseRoute (Practice (Item.id scaleC))))) ]
            , test "marks a new item as new" <|
                \_ -> shown (marked { isNew = True, practicedToday = False }) |> Query.has [ Selector.text "new" ]
            , test "leaves the new mark off an item that is not new" <|
                \_ -> shown (offer Learn) |> Query.hasNot [ Selector.text "new" ]
            , test "marks an item practiced today with a labelled check mark" <|
                \_ -> shown (marked { isNew = False, practicedToday = True }) |> Query.has [ Selector.attribute (ariaLabel "practiced today") ]
            , test "leaves the check mark off an item not practiced today" <|
                \_ -> shown (offer FromMemory) |> Query.hasNot [ Selector.attribute (ariaLabel "practiced today") ]
            ]
        ]


ariaLabel : String -> Html.Attribute msg
ariaLabel =
    Attr.attribute "aria-label"
