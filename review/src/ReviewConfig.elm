module ReviewConfig exposing (config)

{-| The elm-review configuration. Type annotations inside `let` blocks are not required,
because the project favors inference for local values. `Main` keeps its `Model` and `Msg` private.
-}

import Docs.ReviewAtDocs
import NoConfusingPrefixOperator
import NoDebug.Log
import NoDebug.TodoOrToString
import NoExposingEverything
import NoImportingEverything
import NoMissingTypeAnnotation
import NoMissingTypeExpose
import NoPrematureLetComputation
import NoSimpleLetBody
import NoUnused.CustomTypeConstructorArgs
import NoUnused.CustomTypeConstructors
import NoUnused.Dependencies
import NoUnused.Exports
import NoUnused.Parameters
import NoUnused.Patterns
import NoUnused.Variables
import Review.Rule as Rule exposing (Rule)
import Simplify


config : List Rule
config =
    [ Docs.ReviewAtDocs.rule
    , NoConfusingPrefixOperator.rule
    , NoDebug.Log.rule
    , NoDebug.TodoOrToString.rule
        |> Rule.ignoreErrorsForDirectories [ "tests/" ]
    , NoExposingEverything.rule
    , NoImportingEverything.rule []
    , NoMissingTypeAnnotation.rule
    , NoMissingTypeExpose.rule
        |> Rule.ignoreErrorsForFiles [ "src/elm/Main.elm" ]
    , NoSimpleLetBody.rule
    , NoPrematureLetComputation.rule
    , NoUnused.CustomTypeConstructors.rule []
        |> Rule.ignoreErrorsForFiles [ "src/elm/Bridge/Outgoing.elm" ]
        |> ignoreScalesStubs
    , NoUnused.CustomTypeConstructorArgs.rule |> ignoreScalesStubs
    , NoUnused.Dependencies.rule
    , NoUnused.Exports.rule |> ignoreScalesStubs
    , NoUnused.Parameters.rule |> ignoreScalesStubs
    , NoUnused.Patterns.rule
    , NoUnused.Variables.rule
    , Simplify.rule Simplify.defaults
    ]


{-| Leaves out the modules of the scales feature whose bodies are still placeholders.
Remove this once every scales module is filled in.
-}
ignoreScalesStubs : Rule -> Rule
ignoreScalesStubs rule =
    rule
        |> Rule.ignoreErrorsForDirectories [ "src/elm/Scales/" ]
        |> Rule.ignoreErrorsForFiles
            [ "src/elm/Page/ScalesExercise.elm"
            , "src/elm/Page/ScalesExerciseRun.elm"
            , "src/elm/Page/ScalesExerciseView.elm"
            , "src/elm/Page/ScalesPanel.elm"
            , "src/elm/Page/ScalesView.elm"
            ]
