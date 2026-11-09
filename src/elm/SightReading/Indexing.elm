module SightReading.Indexing exposing (Indexing, Progress(..), begin, continue, pieceIdOf)

{-| The analysis of a piece on the device, followed by working out its index, carried out a little at a time
so that a long piece does not hold up everything else.
-}

import Score.Measure exposing (Measure)
import Score.Step exposing (Step)
import SightReading.Analysis as Analysis exposing (Analysis, Candidate)
import SightReading.PieceIndex as PieceIndex exposing (Excerpt, PieceIndex)


type Indexing
    = Analysing Analysis.Analysing
    | Fitting { analysis : Analysis, remaining : List Candidate, fitted : List Excerpt }


type Progress
    = Unfinished Indexing
    | Finished PieceIndex


{-| How many candidates `continue` fits to the levels in one turn. At this amount, a turn takes a few tens of milliseconds for the longest built-in pieces.
-}
candidatesPerTurn : Int
candidatesPerTurn =
    40


begin : String -> List Measure -> List Step -> Indexing
begin pieceId measures steps =
    Analysing (Analysis.begin pieceId measures steps)


pieceIdOf : Indexing -> String
pieceIdOf indexing =
    case indexing of
        Analysing analysing ->
            Analysis.pieceIdOf analysing

        Fitting fitting ->
            fitting.analysis.pieceId


{-| Takes the work a step further, given a function that lists the ids of the patterns present in some steps.
-}
continue : (List Step -> List String) -> Indexing -> Progress
continue detectPatterns indexing =
    case indexing of
        Analysing analysing ->
            case Analysis.continue detectPatterns analysing of
                Analysis.Unfinished next ->
                    Unfinished (Analysing next)

                Analysis.Finished analysis ->
                    Unfinished (Fitting { analysis = analysis, remaining = PieceIndex.candidatesToFit analysis, fitted = [] })

        Fitting fitting ->
            case fitting.remaining of
                [] ->
                    Finished (PieceIndex.withExcerpts fitting.analysis (List.reverse fitting.fitted))

                _ ->
                    Unfinished
                        (Fitting
                            { fitting
                                | remaining = List.drop candidatesPerTurn fitting.remaining
                                , fitted = List.reverse (List.filterMap PieceIndex.excerptOf (List.take candidatesPerTurn fitting.remaining)) ++ fitting.fitted
                            }
                        )
