module Library.Composer exposing (listed, sortKey, tally)

{-| Composers as the library lists them: by family name, so that "Johann Sebastian Bach" is found under B.

A composer is the name as written in a piece's details. Notes in parentheses, such as "(attr. J. S. Bach)", are kept in the name but play no part in sorting.
Names that are not a person's, such as "Traditional", are sorted and listed as written.

-}

import Dict exposing (Dict)


{-| How the composer is listed, family name first: "Bach, Johann Sebastian".
-}
listed : String -> String
listed composer =
    case familyAndGiven composer of
        ( _, "" ) ->
            String.trim composer

        ( family, given ) ->
            family ++ ", " ++ given ++ note composer


{-| A key that sorts composers by family name, then given names, ignoring case and accents.
-}
sortKey : String -> String
sortKey composer =
    let
        ( family, given ) =
            familyAndGiven composer
    in
    String.map plainLetter (String.toLower (family ++ " " ++ given))


{-| Every composer named in the given list, once, with the number of times they are named, sorted by family name.
-}
tally : List String -> List ( String, Int )
tally composers =
    composers
        |> List.filter (not << String.isEmpty << String.trim)
        |> List.foldl (\composer counts -> Dict.update composer (Maybe.withDefault 0 >> (+) 1 >> Just) counts) Dict.empty
        |> Dict.toList
        |> List.sortBy (Tuple.first >> sortKey)


familyAndGiven : String -> ( String, String )
familyAndGiven composer =
    let
        name =
            withoutNote composer
    in
    case String.split "," name of
        [ family, given ] ->
            ( String.trim family, String.trim given )

        _ ->
            if isPersonName name then
                splitLast (String.words name)

            else
                ( name, "" )


splitLast : List String -> ( String, String )
splitLast words =
    case List.reverse words of
        suffix :: family :: given ->
            if List.member suffix generationalSuffixes && not (List.isEmpty given) then
                ( family ++ " " ++ suffix, String.join " " (List.reverse given) )

            else
                ( suffix, String.join " " (List.reverse (family :: given)) )

        [ family ] ->
            ( family, "" )

        [] ->
            ( "", "" )


{-| Endings that tell apart people of the same name, as in "Johann Strauss II".
-}
generationalSuffixes : List String
generationalSuffixes =
    [ "I", "II", "III", "IV", "Jr.", "Sr." ]


isPersonName : String -> Bool
isPersonName name =
    List.length (String.words name) > 1 && not (List.any (\word -> String.startsWith word (String.toLower name)) collectiveNames)


{-| The beginnings of names that stand for no one person.
-}
collectiveNames : List String
collectiveNames =
    [ "traditional", "anonymous", "anon.", "unknown", "folk" ]


withoutNote : String -> String
withoutNote composer =
    case String.split "(" composer of
        name :: _ ->
            String.trim name

        [] ->
            ""


note : String -> String
note composer =
    case String.indexes "(" composer of
        start :: _ ->
            " " ++ String.trim (String.dropLeft start composer)

        [] ->
            ""


plainLetter : Char -> Char
plainLetter letter =
    Dict.get letter accented |> Maybe.withDefault letter


accented : Dict Char Char
accented =
    [ ( "àáâãäåā", 'a' ), ( "çćč", 'c' ), ( "ď", 'd' ), ( "èéêëēěę", 'e' ), ( "ìíîïī", 'i' ), ( "łľ", 'l' ), ( "ñńň", 'n' ), ( "òóôõöøō", 'o' ), ( "řŕ", 'r' ), ( "śšş", 's' ), ( "ťţ", 't' ), ( "ùúûüůū", 'u' ), ( "ýÿ", 'y' ), ( "źžż", 'z' ) ]
        |> List.concatMap (\( letters, plain ) -> List.map (\letter -> ( letter, plain )) (String.toList letters))
        |> Dict.fromList
