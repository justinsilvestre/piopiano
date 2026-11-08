module Library.FileDetails exposing (FileDetails, fromDeclared)

{-| The details of a piece that its score file gives: the title, composer, and arranger it declares,
or failing that, the ones printed on its first page.
-}

import Library.CreditText as CreditText
import Library.Declared exposing (Credit, Declared)


{-| Each detail is empty when the file does not give it.
-}
type alias FileDetails =
    { title : String
    , composer : String
    , arranger : String
    }


fromDeclared : Declared -> FileDetails
fromDeclared declared =
    let
        credits =
            List.filter (\credit -> credit.page == 1) declared.credits
    in
    { title = firstOf [ meaningful declared.workTitle, meaningful declared.movementTitle, typedTitle credits, printedTitle credits ]
    , composer = firstOf [ creatorNamed "composer" declared |> Maybe.map composerPart, typedLine "composer" credits |> Maybe.map composerPart, printedComposer credits ]
    , arranger = firstOf [ creatorNamed "arranger" declared, typedLine "arranger" credits |> Maybe.map arrangerPart, creditedArranger declared credits ]
    }


firstOf : List (Maybe String) -> String
firstOf candidates =
    List.filterMap identity candidates
        |> List.filter (not << String.isEmpty)
        |> List.head
        |> Maybe.withDefault ""


meaningful : String -> Maybe String
meaningful text =
    if CreditText.isPlaceholder text then
        Nothing

    else
        Just (String.trim text)


creatorNamed : String -> Declared -> Maybe String
creatorNamed role declared =
    List.filter (\creator -> creator.role == role) declared.creators
        |> List.filterMap (.name >> meaningful)
        |> List.head


{-| The first line of the credit the file marks with the given role.
-}
typedLine : String -> List Credit -> Maybe String
typedLine role credits =
    List.filter (\credit -> List.member role credit.types) credits
        |> List.filterMap firstLine
        |> List.head


firstLine : Credit -> Maybe String
firstLine credit =
    List.filter (not << CreditText.isRoleLine) credit.lines |> List.head


typedTitle : List Credit -> Maybe String
typedTitle credits =
    typedLine "title" credits
        |> Maybe.map (withCatalogueNumber (typedLine "subtitle" credits))


{-| The title printed without a stated role: the largest centered text, or the topmost of several
the same size, with a catalogue number printed beneath it added.
-}
printedTitle : List Credit -> Maybe String
printedTitle credits =
    let
        centered =
            List.filter (\credit -> List.isEmpty credit.types && not (isSideAligned credit)) credits
                |> List.sortBy (\credit -> ( negate (Maybe.withDefault 0 credit.fontSize), negate (Maybe.withDefault 0 credit.defaultY) ))
                |> List.filterMap firstLine

        ( catalogueNumbers, others ) =
            List.partition CreditText.isCatalogueNumber centered
    in
    List.filter (\line -> CreditText.arrangement line == Nothing) others
        |> List.head
        |> Maybe.map (withCatalogueNumber (List.head catalogueNumbers))


withCatalogueNumber : Maybe String -> String -> String
withCatalogueNumber subtitle title =
    case subtitle of
        Just number ->
            if CreditText.isCatalogueNumber number && not (String.contains (String.toLower number) (String.toLower title)) then
                title ++ ", " ++ number

            else
                title

        Nothing ->
            title


isSideAligned : Credit -> Bool
isSideAligned credit =
    credit.justify == Just "right" || credit.justify == Just "left"


{-| The composer printed without a stated role: the topmost right-aligned name, as notation
software places it.
-}
printedComposer : List Credit -> Maybe String
printedComposer credits =
    List.filter (\credit -> List.isEmpty credit.types && credit.justify == Just "right") credits
        |> List.sortBy (\credit -> negate (Maybe.withDefault 0 credit.defaultY))
        |> List.filterMap firstLine
        |> List.filter (not << CreditText.isCatalogueNumber)
        |> List.map composerPart
        |> List.filter (not << String.isEmpty)
        |> List.head


composerPart : String -> String
composerPart line =
    CreditText.arrangement line
        |> Maybe.map .before
        |> Maybe.withDefault line
        |> CreditText.cleanName


arrangerPart : String -> String
arrangerPart line =
    CreditText.arrangement line |> Maybe.map .arranger |> Maybe.withDefault line


{-| An arranger credited anywhere in the text, as in "arr. J. Smith".
-}
creditedArranger : Declared -> List Credit -> Maybe String
creditedArranger declared credits =
    (List.map .name declared.creators ++ List.concatMap .lines credits)
        |> List.filterMap CreditText.arrangement
        |> List.head
        |> Maybe.map .arranger
