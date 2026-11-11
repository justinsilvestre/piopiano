module Page.ExerciseSamples exposing (Excerpt(..), Model, Msg(..), PatternSamples, init, onExcerptBuilt, onExcerptFailed, requestExcerpts, samplesAt, spreadPick, update)

{-| A development-only page that shows a few example exercises for each pattern of a level, taken from the exercise index,
so that the results of a change to the analysis can be looked over.
The picks depend only on the index and the shuffle count, so reloading after the index is rebuilt shows comparable examples.
The view is in `Page.ExerciseSamplesView`.
-}

import Bridge.Outgoing as Outgoing
import Dict exposing (Dict)
import Json.Encode as Encode
import Session exposing (Session)
import SightReading.Exercise as Exercise
import SightReading.ExerciseIndex as ExerciseIndex exposing (Entry)
import SightReading.Level as Level
import SightReading.Pattern as Pattern exposing (Pattern)
import SightReading.PatternSet as PatternSet


type alias Model =
    { level : Int
    , shuffle : Int
    , excerpts : Dict String Excerpt
    }


type Excerpt
    = Building
    | Built String
    | Failed


type Msg
    = LevelChosen Int
    | ShufflePressed


{-| A pattern with the number of entries of the level that contain it and the few picked to show.
-}
type alias PatternSamples =
    { pattern : Pattern
    , total : Int
    , picks : List ( String, Entry )
    }


samplesPerPattern : Int
samplesPerPattern =
    3


init : Model
init =
    { level = Level.first, shuffle = 0, excerpts = Dict.empty }


update : Session -> Msg -> Model -> ( Model, Cmd msg )
update session msg model =
    case msg of
        LevelChosen level ->
            requestExcerpts session { model | level = level }

        ShufflePressed ->
            requestExcerpts session { model | shuffle = model.shuffle + 1 }


{-| The patterns the level introduces, each with its picked entries keyed by the id of the request for their excerpt.
-}
samplesAt : Session -> Model -> List PatternSamples
samplesAt session model =
    let
        entries =
            ExerciseIndex.atLevel model.level (Session.exerciseIndex session)
    in
    Pattern.forLevel model.level
        |> List.map
            (\pattern ->
                let
                    matching =
                        List.filter (\entry -> PatternSet.member pattern.id entry.patterns) entries
                in
                { pattern = pattern
                , total = List.length matching
                , picks = List.map (\entry -> ( excerptKey entry, entry )) (spreadPick model.shuffle samplesPerPattern matching)
                }
            )


excerptKey : Entry -> String
excerptKey entry =
    String.join ":" [ "sample", entry.pieceId, String.fromInt entry.firstMeasure, String.fromInt entry.lastMeasure, Encode.encode 0 (Encode.list Exercise.encodeAdaptation entry.adaptations) ]


{-| Up to `count` items spread evenly over the list, starting at a place that depends on the shuffle count.
-}
spreadPick : Int -> Int -> List a -> List a
spreadPick shuffle count items =
    let
        size =
            List.length items
    in
    if size <= count then
        items

    else
        let
            start =
                -- A large prime moves the start far, and differently, with each shuffle.
                shuffle * 7919
        in
        List.range 0 (count - 1)
            |> List.map (\position -> modBy size (start + position * size // count))
            |> List.filterMap (\index -> List.head (List.drop index items))


{-| Asks for the excerpts of the shown picks that have not been asked for yet.
-}
requestExcerpts : Session -> Model -> ( Model, Cmd msg )
requestExcerpts session model =
    let
        requested =
            samplesAt session model
                |> List.concatMap .picks
                |> List.filter (\( key, _ ) -> not (Dict.member key model.excerpts))
                |> List.map (\( key, entry ) -> ( key, requestExcerpt session key entry ))
    in
    ( { model | excerpts = List.foldl (\( key, ( excerpt, _ ) ) -> Dict.insert key excerpt) model.excerpts requested }
    , Cmd.batch (List.map (Tuple.second >> Tuple.second) requested)
    )


requestExcerpt : Session -> String -> Entry -> ( Excerpt, Cmd msg )
requestExcerpt session key entry =
    case Session.findPiece entry.pieceId session of
        Just piece ->
            ( Building, Outgoing.buildExcerpt key piece { firstMeasure = entry.firstMeasure, lastMeasure = entry.lastMeasure, adaptations = entry.adaptations, tempoBpm = entry.tempoBpm } )

        Nothing ->
            ( Failed, Cmd.none )


onExcerptBuilt : String -> String -> Model -> Model
onExcerptBuilt key musicXml model =
    settle key (Built musicXml) model


onExcerptFailed : String -> Model -> Model
onExcerptFailed key model =
    settle key Failed model


settle : String -> Excerpt -> Model -> Model
settle key excerpt model =
    if Dict.member key model.excerpts then
        { model | excerpts = Dict.insert key excerpt model.excerpts }

    else
        model
