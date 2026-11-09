module Page.PieceSectionOffer exposing (view)

{-| The offer to switch sections, shown after the user taps a measure outside the section they are working on.
-}

import Html exposing (Html)
import Html.Attributes as Attr
import Html.Events as Events
import Library.Section as Section exposing (Section)
import Page.Piece exposing (Model, Msg(..))
import Session exposing (Session)


{-| How many of the user's own sections to offer, besides the whole piece.
-}
offeredSectionLimit : Int
offeredSectionLimit =
    3


{-| Lists the sections that include the tapped measure, with the name of the current section for context.
-}
view : Session -> String -> Int -> Model -> List (Html Msg)
view session currentName measure model =
    Html.span [] [ Html.text ("Measure " ++ String.fromInt measure ++ " is outside " ++ currentName ++ ". Switch to:") ]
        :: List.map sectionButton (offeredSections session measure model)
        ++ [ Html.button [ Attr.class "button", Events.onClick (OfferedSectionChosen Nothing) ] [ Html.text "Whole piece" ]
           , Html.button [ Attr.class "button button-quiet", Events.onClick SectionOfferDismissed ] [ Html.text "Cancel" ]
           ]


offeredSections : Session -> Int -> Model -> List Section
offeredSections session measure model =
    Session.sectionsForPiece model.piece.id session
        |> Section.containing measure
        |> List.filter (\section -> Just section.id /= model.selectedSectionId)
        |> List.take offeredSectionLimit


sectionButton : Section -> Html Msg
sectionButton section =
    Html.button [ Attr.class "button", Events.onClick (OfferedSectionChosen (Just section.id)) ]
        [ Html.text (section.name ++ " · mm. " ++ String.fromInt section.startMeasure ++ "–" ++ String.fromInt section.endMeasure) ]
