module Page.PieceKeys exposing (WorkedOutKeys, empty, isKeyChange, ofPiece, ofRange, remember, workOut)

{-| The keys the app works out for a piece and for ranges of its measures, kept so that each is
worked out once rather than every time the page is drawn.
-}

import Dict exposing (Dict)
import Score.Key as Key exposing (Key)
import Score.KeyFinding as KeyFinding
import Score.Step as Step exposing (Step)


type WorkedOutKeys
    = WorkedOutKeys
        { piece : Maybe Key
        , ranges : Dict ( Int, Int ) (Maybe Key)
        }


empty : WorkedOutKeys
empty =
    WorkedOutKeys { piece = Nothing, ranges = Dict.empty }


{-| Works out the key of the whole piece and of each of the given ranges of measures.
-}
workOut : List Step -> List ( Int, Int ) -> WorkedOutKeys
workOut steps ranges =
    remember steps ranges (WorkedOutKeys { piece = KeyFinding.ofPiece steps, ranges = Dict.empty })


{-| Works out the keys of any of the given ranges that have not been worked out yet.
-}
remember : List Step -> List ( Int, Int ) -> WorkedOutKeys -> WorkedOutKeys
remember steps ranges (WorkedOutKeys keys) =
    WorkedOutKeys { keys | ranges = List.foldl (rememberRange steps) keys.ranges ranges }


rememberRange : List Step -> ( Int, Int ) -> Dict ( Int, Int ) (Maybe Key) -> Dict ( Int, Int ) (Maybe Key)
rememberRange steps range ranges =
    if Dict.member range ranges then
        ranges

    else
        Dict.insert range (keyOfRange steps range) ranges


ofPiece : WorkedOutKeys -> Maybe Key
ofPiece (WorkedOutKeys keys) =
    keys.piece


{-| The key of an inclusive range of measures, worked out now if it has not been already.
-}
ofRange : List Step -> ( Int, Int ) -> WorkedOutKeys -> Maybe Key
ofRange steps range (WorkedOutKeys keys) =
    case Dict.get range keys.ranges of
        Just key ->
            key

        Nothing ->
            keyOfRange steps range


keyOfRange : List Step -> ( Int, Int ) -> Maybe Key
keyOfRange steps ( first, last ) =
    KeyFinding.ofSteps (Step.inSectionOnce first last steps)


{-| Whether a section's key differs from the piece's. When either has no key, there is no change to point out.
-}
isKeyChange : Maybe Key -> Maybe Key -> Bool
isKeyChange pieceKey sectionKey =
    Maybe.map2 (\inPiece inSection -> not (Key.isSameKey inPiece inSection)) pieceKey sectionKey
        |> Maybe.withDefault False
