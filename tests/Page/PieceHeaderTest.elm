module Page.PieceHeaderTest exposing (suite)

import Html.Attributes as Attr
import Page.Piece as Piece
import Page.PieceHeader as PieceHeader
import Page.ScalesExerciseFixtures exposing (cMajor, sessionWith)
import Route exposing (Route(..))
import Scales.Item as Item
import Scales.Notation as Notation
import Scales.Request exposing (Request(..))
import Test exposing (Test, describe, test)
import Test.Html.Query as Query
import Test.Html.Selector as Selector
import Ui.InstrumentBadge as InstrumentBadge


suite : Test
suite =
    describe "Page.PieceHeader"
        [ describe "for a scale's score"
            [ test "links to playing the scale from memory" <|
                \_ ->
                    PieceHeader.view (sessionWith Nothing) InstrumentBadge.closed (Piece.initGenerated (Notation.piece 1 cMajor))
                        |> Query.fromHtml
                        |> Query.find [ Selector.attribute (Attr.href (Route.toPath (ScalesExerciseRoute (Practice (Item.id cMajor))))) ]
                        |> Query.has [ Selector.text "Play from memory" ]
            ]
        ]
