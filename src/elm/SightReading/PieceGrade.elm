module SightReading.PieceGrade exposing (HarderPassage, PieceGrade, beyond, decoder, encode, label, ofAnalysis)

{-| How hard a whole piece is to learn, as a grade from Initial to Grade 8 like the ABRSM repertoire grades,
together with the passage much harder than the rest, if it has one.
-}

import Dict exposing (Dict)
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import List.Extra
import SightReading.Analysis exposing (Analysis, Candidate)
import SightReading.Pattern as Pattern
import SightReading.PieceGradeTable as Table exposing (Reason(..))


{-| `grade` is the grade of most of the piece's measures: 0 for Initial, 1 to 8 for Grades 1 to 8, or `beyond` when it is beyond Grade 8.
-}
type alias PieceGrade =
    { grade : Int
    , harderPassage : Maybe HarderPassage
    }


{-| A run of measures, counted from 0, that reaches a grade at least two above the piece's grade,
with what in it counts for a grade above the piece's: its patterns first, in catalog order, then its measurements.
-}
type alias HarderPassage =
    { grade : Int
    , firstMeasure : Int
    , lastMeasure : Int
    , reasons : List Reason
    }


{-| The grade that stands for "beyond Grade 8".
-}
beyond : Int
beyond =
    Table.beyond


{-| A grade's name, such as "Initial", "Grade 3", or "Beyond Grade 8".
-}
label : Int -> String
label grade =
    if grade >= beyond then
        "Beyond Grade 8"

    else if grade <= 0 then
        "Initial"

    else
        "Grade " ++ String.fromInt grade


{-| The piece's grade, or nothing when the analysis found no candidates.

The grade is the lowest that covers at least 80% of the measures the candidates cover, so that a feature that appears only briefly does not set it.
A passage counts as much harder when it reaches two grades above that, since one grade of difference is within the estimate's error.

-}
ofAnalysis : Analysis -> Maybe PieceGrade
ofAnalysis analysis =
    let
        measures =
            measureGrades analysis.candidates

        grades =
            List.sort (List.map .grade measures)

        -- Four fifths of the measures, rounded up, in whole numbers so that no rounding error adds a measure.
        covered =
            (4 * List.length grades + 4) // 5
    in
    List.drop (covered - 1) grades
        |> List.head
        |> Maybe.map (\grade -> { grade = grade, harderPassage = hardestPassage grade measures })


type alias MeasureGrade =
    { measure : Int
    , grade : Int
    , demands : List ( Reason, Int )
    }


{-| Gives each measure the grade of the shortest candidates that contain it, and among those the lowest.

Each candidate is graded by its measurements as written, since in the piece the notes tied in at its start are held, not struck as in an excerpt.
Candidates overlap and come in several lengths. A long candidate's grade is that of its hardest part,
so it says little about any one of its measures; the shortest candidate containing a measure is the closest look at it.
Among candidates of the same length, the one with the lowest grade is the one that best leaves out the harder measures around it.

-}
measureGrades : List Candidate -> List MeasureGrade
measureGrades candidates =
    candidates
        |> List.map asWritten
        |> List.map (\candidate -> ( ( candidate.segment.lastMeasure - candidate.segment.firstMeasure, Table.ofCandidate candidate ), candidate ))
        |> List.sortBy Tuple.first
        |> List.foldl claimMeasures Dict.empty
        |> Dict.values


asWritten : Candidate -> Candidate
asWritten candidate =
    let
        segment =
            candidate.segment
    in
    { candidate | segment = { segment | longestLeap = segment.asWritten.longestLeap, notesPerMeasure = segment.asWritten.notesPerMeasure } }


claimMeasures : ( ( Int, Int ), Candidate ) -> Dict Int MeasureGrade -> Dict Int MeasureGrade
claimMeasures ( ( _, grade ), candidate ) claimed =
    List.range candidate.segment.firstMeasure candidate.segment.lastMeasure
        |> List.filter (\measure -> not (Dict.member measure claimed))
        |> List.foldl (\measure -> Dict.insert measure { measure = measure, grade = grade, demands = Table.demands candidate }) claimed


{-| The hardest run of consecutive measures at least two grades above the piece's grade: the one reaching the highest grade, and of those the longest.
-}
hardestPassage : Int -> List MeasureGrade -> Maybe HarderPassage
hardestPassage typical measures =
    measures
        |> List.filter (\measure -> measure.grade >= typical + 2)
        |> runs
        |> List.map (passageOf typical)
        |> List.sortBy (\passage -> ( negate passage.grade, passage.firstMeasure - passage.lastMeasure, passage.firstMeasure ))
        |> List.head


runs : List MeasureGrade -> List (List MeasureGrade)
runs measures =
    List.foldr
        (\measure found ->
            case found of
                (next :: run) :: rest ->
                    if next.measure == measure.measure + 1 then
                        (measure :: next :: run) :: rest

                    else
                        [ measure ] :: found

                _ ->
                    [ measure ] :: found
        )
        []
        measures


passageOf : Int -> List MeasureGrade -> HarderPassage
passageOf typical run =
    let
        raising =
            List.concatMap .demands run
                |> List.filter (\( _, grade ) -> grade > typical)
                |> List.map Tuple.first
    in
    { grade = List.maximum (List.map .grade run) |> Maybe.withDefault typical
    , firstMeasure = List.head run |> Maybe.map .measure |> Maybe.withDefault 0
    , lastMeasure = List.reverse run |> List.head |> Maybe.map .measure |> Maybe.withDefault 0
    , reasons =
        List.filter (\pattern -> List.member (PatternReason pattern.id) raising) Pattern.catalog
            |> List.map (.id >> PatternReason)
            |> (\patterns -> patterns ++ (List.filter (not << isPatternReason) raising |> List.Extra.uniqueBy Table.reasonId |> List.sortBy measurementRank))
    }


isPatternReason : Reason -> Bool
isPatternReason reason =
    case reason of
        PatternReason _ ->
            True

        _ ->
            False


measurementRank : Reason -> Int
measurementRank reason =
    case reason of
        FastNotes ->
            0

        WideLeaps ->
            1

        LargeChords ->
            2

        IrregularTuplets ->
            3

        InKey _ ->
            4

        _ ->
            5



-- ENCODING


{-| Writes a grade as its number, or, with a harder passage, as a list of the grade, the passage's grade, its first and last measures, and its reasons.
No grade is written as null.
-}
encode : Maybe PieceGrade -> Encode.Value
encode pieceGrade =
    case pieceGrade of
        Just { grade, harderPassage } ->
            case harderPassage of
                Just passage ->
                    Encode.list identity
                        (List.map Encode.int [ grade, passage.grade, passage.firstMeasure, passage.lastMeasure ]
                            ++ List.map (Table.reasonId >> Encode.string) passage.reasons
                        )

                Nothing ->
                    Encode.int grade

        Nothing ->
            Encode.null


decoder : Decoder (Maybe PieceGrade)
decoder =
    Decode.oneOf
        [ Decode.map (\grade -> Just { grade = grade, harderPassage = Nothing }) Decode.int
        , Decode.map5 (\grade passageGrade first last ids -> Just { grade = grade, harderPassage = Just (HarderPassage passageGrade first last ids) })
            (Decode.index 0 Decode.int)
            (Decode.index 1 Decode.int)
            (Decode.index 2 Decode.int)
            (Decode.index 3 Decode.int)
            (Decode.list (Decode.maybe Decode.string) |> Decode.map (List.filterMap (Maybe.map Table.reasonFromId)))
        , Decode.null Nothing
        ]
