module Assistant.Words exposing (catalogueNumbers, isFullerForm, isGenericTitle, words)

{-| Compares titles and names word by word, ignoring case, accents, and punctuation.
-}

import Dict exposing (Dict)
import Regex exposing (Regex)


{-| The words of a text in lower case without accents, so that "Frédéric" and "frederic" are the same word.
-}
words : String -> List String
words text =
    String.toLower text
        |> String.map (\char -> Dict.get char unaccented |> Maybe.withDefault char)
        |> Regex.split nonWord
        |> List.filter (not << String.isEmpty)


nonWord : Regex
nonWord =
    Regex.fromString "[^a-z0-9]+" |> Maybe.withDefault Regex.never


unaccented : Dict Char Char
unaccented =
    List.map2 Tuple.pair (String.toList "àáâãäåçèéêëìíîïñòóôõöøùúûüýÿ") (String.toList "aaaaaaceeeeiiiinoooooouuuuyy")
        |> Dict.fromList


{-| Whether `fuller` names the same thing as `short`, with more of it written out: "Frédéric
Chopin" for "Chopin", "J. S. Bach" written as "Johann Sebastian Bach", or a title with its key added.
Every word of the short form must appear in the fuller one in the same order, and a single letter
counts as the initial of a word.
-}
isFullerForm : String -> String -> Bool
isFullerForm short fuller =
    short /= fuller && not (List.isEmpty (words short)) && appearInOrder (words short) (words fuller)


appearInOrder : List String -> List String -> Bool
appearInOrder needed available =
    case ( needed, available ) of
        ( [], _ ) ->
            True

        ( _, [] ) ->
            False

        ( word :: restNeeded, candidate :: restAvailable ) ->
            if word == candidate || (String.length word == 1 && String.startsWith word candidate) then
                appearInOrder restNeeded restAvailable

            else
                appearInOrder needed restAvailable


{-| The catalogue numbers in a title, written the same way whatever their spelling, so that
"Op.28 No. 20" gives `[ "op 28", "no 20" ]`.
-}
catalogueNumbers : String -> List String
catalogueNumbers title =
    Regex.find catalogueNumber (String.toLower title)
        |> List.filterMap
            (\match ->
                case match.submatches of
                    [ Just marker, Just number ] ->
                        Just (normalMarker marker ++ " " ++ number)

                    _ ->
                        Nothing
            )


catalogueNumber : Regex
catalogueNumber =
    Regex.fromString "\\b(opus|op|bwv|hwv|kv|k|hob|rv|woo|sz|twv|no|nr)\\.?\\s*(\\d+[a-z]?)\\b" |> Maybe.withDefault Regex.never


normalMarker : String -> String
normalMarker marker =
    case marker of
        "opus" ->
            "op"

        "nr" ->
            "no"

        "kv" ->
            "k"

        _ ->
            marker


{-| Whether a title only names a form that many composers wrote in, such as "Prelude in E minor" or
"Impromptu in A-flat, Op. 12", so that it gives no basis for knowing the composer. A catalogue
belonging to one composer, such as BWV for Bach, makes a title specific.
-}
isGenericTitle : String -> Bool
isGenericTitle title =
    let
        remaining =
            List.filter (\word -> not (List.member word neutralWords || String.all Char.isDigit word)) (words title)
    in
    not (Regex.contains composerCatalogue (String.toLower title))
        && List.any (\word -> List.member word formWords) remaining
        && List.all (\word -> List.member word formWords) remaining


composerCatalogue : Regex
composerCatalogue =
    Regex.fromString "\\b(bwv|hwv|kv|k|hob|d|rv|woo|sz|twv|l|s)\\.?\\s*\\d" |> Maybe.withDefault Regex.never


{-| Words that say nothing about who wrote a piece: keys, numbering, and joining words.
-}
neutralWords : List String
neutralWords =
    [ "a", "b", "c", "d", "e", "f", "g", "h", "flat", "sharp", "major", "minor", "dur", "moll", "in", "and", "for", "piano", "no", "nr", "op", "opus", "number", "the", "of", "en", "de", "i", "ii", "iii", "iv", "v", "vi" ]


formWords : List String
formWords =
    [ "prelude", "praeludium", "preludio", "fugue", "fuga", "sonata", "sonate", "sonatina", "sonatine", "impromptu", "etude", "study", "studie", "waltz", "valse", "walzer", "vals", "nocturne", "notturno", "mazurka", "polonaise", "minuet", "menuet", "minuetto", "invention", "inventio", "sinfonia", "ballade", "ballad", "scherzo", "rondo", "march", "marche", "marsch", "toccata", "fantasia", "fantasy", "fantaisie", "variations", "variation", "theme", "gavotte", "bourree", "sarabande", "allemande", "courante", "gigue", "aria", "air", "song", "lied", "piece", "pieces", "intermezzo", "rhapsody", "rhapsodie", "berceuse", "barcarolle", "barcarole", "lullaby", "partita", "suite", "allegro", "andante", "adagio", "largo", "presto", "moderato", "allegretto", "exercise", "chorale", "choral", "canon", "romance", "romanze", "serenade", "elegy", "elegie", "caprice", "capriccio", "humoresque", "bagatelle", "divertimento", "dance", "tango" ]
