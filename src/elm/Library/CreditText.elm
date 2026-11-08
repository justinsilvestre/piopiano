module Library.CreditText exposing (arrangement, cleanName, isCatalogueNumber, isPlaceholder, isRoleLine)

{-| Recognizes what a line of text printed on a score is: a placeholder left by notation software,
a credit for an arrangement, a catalogue number, or a line that names something other than the
piece or its composer, such as the rights holder or a lyricist.
-}

import Regex exposing (Regex)


{-| Whether the text is one that notation software puts in a new score in place of real details,
such as "Untitled score" or "Composer / arranger".
-}
isPlaceholder : String -> Bool
isPlaceholder text =
    List.member (String.toLower (String.trim text)) placeholders


placeholders : List String
placeholders =
    [ "untitled score", "untitled", "title", "subtitle", "composer", "composer / arranger", "composer/arranger", "arranger", "lyricist", "words", "copyright", "score", "piano", "" ]


{-| Whether a line names something other than the piece, its composer, or its arranger: the rights
holder, a lyricist, a pair of dates, or a placeholder.
-}
isRoleLine : String -> Bool
isRoleLine line =
    isPlaceholder line || Regex.contains rightsOrLyrics line || Regex.contains dates line


rightsOrLyrics : Regex
rightsOrLyrics =
    caseless "^(©|\\(c\\)|copyright|public domain|words|lyrics|text by|poem|lyricist)|all rights reserved"


dates : Regex
dates =
    caseless "^\\(?\\s*(c\\.\\s*)?\\d{3,4}\\s*[-–—]\\s*(\\d{3,4})?\\s*\\)?$"


{-| Splits a line that credits an arrangement, such as "Ludwig van Beethoven, arr. J. Smith", into
the text before the credit and the arranger's name.
-}
arrangement : String -> Maybe { before : String, arranger : String }
arrangement line =
    case Regex.find arrangementCredit line |> List.concatMap .submatches of
        [ before, Just arranger ] ->
            Just { before = trimPunctuation (Maybe.withDefault "" before), arranger = trimPunctuation arranger }

        _ ->
            Nothing


arrangementCredit : Regex
arrangementCredit =
    caseless "^(.*?)\\s*\\b(?:arr\\.|arranged|arrangement|transcribed|transcription)(?:\\s+for\\s+\\w+)?(?:\\s+by)?\\s*:?\\s+(.+)$"


{-| Takes a composer's name out of a line such as "Music by Erik Satie (1866–1925)".
-}
cleanName : String -> String
cleanName line =
    line
        |> Regex.replace namePrefix (always "")
        |> Regex.replace trailingDates (always "")
        |> trimPunctuation


namePrefix : Regex
namePrefix =
    caseless "^\\s*(music|composed|written)?\\s*by\\s+|^\\s*composer\\s*:\\s*"


trailingDates : Regex
trailingDates =
    caseless "[\\s,]*\\(?\\s*(c\\.\\s*)?\\d{3,4}\\s*[-–—]\\s*(\\d{3,4})?\\s*\\)?\\s*$"


{-| Whether the text is only a catalogue number, such as "BWV 846" or "Op. 28 No. 20".
-}
isCatalogueNumber : String -> Bool
isCatalogueNumber text =
    String.length text < 40 && Regex.contains catalogueNumber text


catalogueNumber : Regex
catalogueNumber =
    caseless "^(op\\.?|opus|bwv|hwv|kv|k\\.?|hob\\.?|d\\.?|rv|woo|sz\\.?|twv|no\\.?|nr\\.?)\\s*\\d+[a-z]?([\\s,./-]*(no\\.?|nr\\.?)?\\s*[\\d]+[a-z]?)*$"


trimPunctuation : String -> String
trimPunctuation =
    Regex.replace (caseless "^[\\s,;:/–—-]+|[\\s,;:/–—-]+$") (always "")


caseless : String -> Regex
caseless pattern =
    Regex.fromStringWith { caseInsensitive = True, multiline = False } pattern
        |> Maybe.withDefault Regex.never
