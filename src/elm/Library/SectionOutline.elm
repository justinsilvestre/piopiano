module Library.SectionOutline exposing (Outline, Row, build, next, rows)

{-| A piece's sections arranged as an outline, with the whole piece at the root.
Each section is listed under the smallest other section that contains all of its measures.
-}

import Library.Section exposing (Section)


type Outline
    = Node Section (List Outline)


type alias Row =
    { section : Section
    , depth : Int
    }


{-| Arranges sections under the whole piece. Sections with the same measures stay side by side.
-}
build : Section -> List Section -> Outline
build whole sections =
    let
        ordered =
            List.sortBy (\section -> ( section.startMeasure, negate section.endMeasure )) sections
    in
    Node whole (childrenOf (\section -> isWithin whole section) ordered)


{-| The sections directly under a parent, given whether a section lies inside that parent.
-}
childrenOf : (Section -> Bool) -> List Section -> List Outline
childrenOf isInsideParent candidates =
    let
        inside =
            List.filter isInsideParent candidates

        isDirect section =
            not (List.any (\other -> other.id /= section.id && isWithin other section && not (isWithin section other)) inside)
    in
    List.filter isDirect inside
        |> List.map (\child -> Node child (childrenOf (\section -> isWithin child section && not (isWithin section child)) inside))


isWithin : Section -> Section -> Bool
isWithin outer inner =
    outer.startMeasure <= inner.startMeasure && inner.endMeasure <= outer.endMeasure


{-| The outline's sections in reading order, each with how deeply it is nested.
-}
rows : Outline -> List Row
rows =
    rowsAt 0


rowsAt : Int -> Outline -> List Row
rowsAt depth (Node section children) =
    { section = section, depth = depth } :: List.concatMap (rowsAt (depth + 1)) children


{-| The section to work on after the one with the given id: the next one at the same level, or else the next one at a level above.
-}
next : String -> Outline -> Maybe Section
next sectionId (Node _ children) =
    nextAmong sectionId children Nothing


nextAmong : String -> List Outline -> Maybe Section -> Maybe Section
nextAmong sectionId siblings afterParent =
    case siblings of
        [] ->
            Nothing

        (Node section children) :: rest ->
            let
                following =
                    List.head rest |> Maybe.map rootOf |> orElse afterParent
            in
            if section.id == sectionId then
                following

            else
                case nextAmong sectionId children following of
                    Just found ->
                        Just found

                    Nothing ->
                        nextAmong sectionId rest afterParent


rootOf : Outline -> Section
rootOf (Node section _) =
    section


orElse : Maybe a -> Maybe a -> Maybe a
orElse fallback value =
    case value of
        Just _ ->
            value

        Nothing ->
            fallback
