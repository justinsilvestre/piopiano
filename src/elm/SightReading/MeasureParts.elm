module SightReading.MeasureParts exposing (MeasureParts, forgetBefore, init, measured, measuredAsWritten, notesMeasured, stepsAt)

{-| The parts of a piece's measures, each measured once for each version of its music that some candidate needs, and kept for the candidates that share the measure.
A version is the music as written or as some adaptations leave it. A measure that opens a candidate has a part of its own
when notes are tied in at its first step, since they count as struck in an excerpt that starts there.
The music of the candidates that begin at one measure is measured in one pass, so that a longer candidate carries on from a shorter one.
-}

import Array exposing (Array)
import Dict exposing (Dict)
import Score.Hand exposing (Hand(..))
import Score.Step exposing (Step)
import SightReading.AdaptationCode as AdaptationCode
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Measured as Measured exposing (Measured)
import SightReading.Part as Part exposing (Part)
import SightReading.Reworking as Reworking
import SightReading.TopVoice as TopVoice


type MeasureParts
    = MeasureParts Store


{-| The written steps of each measure, the right hand's top line through the whole piece once it is needed, with the line sounding into each measure,
the top line followed afresh from a candidate's first measure until it agrees with the line through the whole piece, by that first measure,
the parts by position, version, and the first measure they are followed from (or `inThePiece` when they carry on from the whole piece),
the music measured so far for each version, and as the piece has it, from the latest start, and how many notes the parts took.
-}
type alias Store =
    { written : Array (List Step)
    , topVoice : Maybe (Array ( List Step, TopVoice.Line ))
    , freshLines : Dict Int (List (List Step))
    , parts : Dict ( Int, Int, Int ) (Maybe Part)
    , runs : Dict Int Run
    , notesMeasured : Int
    }


{-| The music of one version measured from the measure at `first` through the one at `through`, or nothing when a measure of it cannot be made.
-}
type alias Run =
    { first : Int
    , through : Int
    , measured : Maybe Measured
    }


{-| Parts to be measured from the steps of each measure, by its position in the score.
-}
init : Array (List Step) -> MeasureParts
init written =
    MeasureParts { written = written, topVoice = Nothing, freshLines = Dict.empty, parts = Dict.empty, runs = Dict.empty, notesMeasured = 0 }


{-| The steps of the measure at a position, as written.
-}
stepsAt : Int -> MeasureParts -> List Step
stepsAt position (MeasureParts store) =
    Array.get position store.written |> Maybe.withDefault []


{-| How many notes have been looked at so far in measuring parts, which tells how much work they took.
-}
notesMeasured : MeasureParts -> Int
notesMeasured (MeasureParts store) =
    store.notesMeasured


{-| Lets go of the parts of the measures before a position, which no later candidate needs.
-}
forgetBefore : Int -> MeasureParts -> MeasureParts
forgetBefore position (MeasureParts store) =
    MeasureParts { store | parts = Dict.filter (\( at, _, _ ) _ -> at >= position) store.parts, freshLines = Dict.filter (\at _ -> at >= position) store.freshLines }


{-| The music of the measures from the first position to the last, the first opening the run, measured as the adaptations leave it;
or nothing when a measure has no steps or an adaptation cannot be made to it.
Keeping the top voice follows the right hand's notes from measure to measure, so after the first measure it carries on from the measures before, as in the whole piece.
-}
measured : List Adaptation -> Int -> Int -> MeasureParts -> ( Maybe Measured, MeasureParts )
measured adaptations first last given =
    let
        (MeasureParts store) =
            if List.member TopVoiceOnly adaptations then
                withTopVoice given

            else
                given
    in
    measureRun ( AdaptationCode.fromAdaptations adaptations, adaptations ) first last store


{-| The music of the measures from the first position to the last as the piece has it, with the notes tied into the first measure held rather than struck;
or nothing when a measure has no steps.
-}
measuredAsWritten : Int -> Int -> MeasureParts -> ( Maybe Measured, MeasureParts )
measuredAsWritten first last (MeasureParts store) =
    if opensTiedIn first store then
        measureRun ( asWrittenCode, [] ) first last store

    else
        measured [] first last (MeasureParts store)


{-| The code under which runs of the music as the piece has it are kept. Adaptations always have a code of 0 or more.
-}
asWrittenCode : Int
asWrittenCode =
    -1


{-| The position that stands for no first measure, for parts that are the same as in the whole piece.
-}
inThePiece : Int
inThePiece =
    -1


{-| Measures a version, given by its code and adaptations, from the measure at `first` through the one at `last`,
carrying on from the run of that version measured last when it starts at the same measure.
-}
measureRun : ( Int, List Adaptation ) -> Int -> Int -> Store -> ( Maybe Measured, MeasureParts )
measureRun ( code, adaptations ) first last store =
    let
        opening =
            if code == asWrittenCode then
                inThePiece

            else
                first

        from =
            case Dict.get code store.runs of
                Just run ->
                    if run.first == first && run.through <= last then
                        run

                    else
                        { first = first, through = first - 1, measured = Just Measured.start }

                Nothing ->
                    { first = first, through = first - 1, measured = Just Measured.start }

        ( result, next ) =
            List.foldl (addPart adaptations opening) ( from.measured, store ) (List.range (from.through + 1) last)
    in
    ( result, MeasureParts { next | runs = Dict.insert code { first = first, through = last, measured = result } next.runs } )


addPart : List Adaptation -> Int -> Int -> ( Maybe Measured, Store ) -> ( Maybe Measured, Store )
addPart adaptations opening position ( found, store ) =
    case found of
        Just measuredSoFar ->
            let
                ( part, next ) =
                    partAt adaptations opening position store
            in
            ( Maybe.map (\each -> Measured.add each measuredSoFar) part, next )

        Nothing ->
            ( Nothing, store )


{-| The part of a measure as the adaptations leave it, in a candidate opening at the given position, or as in the whole piece at `inThePiece`. The adaptations that rework single steps are left out
where they would change nothing, so that the part of the version they leave the same is used.
-}
partAt : List Adaptation -> Int -> Int -> Store -> ( Maybe Part, Store )
partAt adaptations opening position store =
    let
        base =
            List.filter (\adaptation -> adaptation == TopVoiceOnly || adaptation == Augmented) adaptations
    in
    if List.length base == List.length adaptations then
        storedPart base opening position store

    else
        let
            ( basePart, next ) =
                partAt base opening position store
        in
        case basePart of
            Just found ->
                let
                    effective =
                        base ++ List.filter (changes found) adaptations
                in
                if List.length effective == List.length base then
                    ( basePart, next )

                else
                    storedPart effective opening position next

            Nothing ->
                ( Nothing, next )


{-| Whether a reworking of single steps changes a measure, judged from its part before the reworking.
-}
changes : Part -> Adaptation -> Bool
changes part adaptation =
    case adaptation of
        OrnamentsRemoved ->
            part.removals.hasOrnaments

        ThinnedChords ->
            part.removals.hasThickChords

        OctaveShift RightHand _ ->
            part.right.range /= Nothing

        OctaveShift LeftHand _ ->
            part.left.range /= Nothing

        _ ->
            False


storedPart : List Adaptation -> Int -> Int -> Store -> ( Maybe Part, Store )
storedPart adaptations opening position given =
    let
        ( steps, store ) =
            versionSteps adaptations opening position given

        key =
            ( position, AdaptationCode.fromAdaptations adaptations, Tuple.first steps )
    in
    case Dict.get key store.parts of
        Just part ->
            ( part, store )

        Nothing ->
            let
                reworked =
                    Tuple.second steps |> Maybe.andThen (Reworking.stepsAfter adaptations)

                part =
                    Maybe.andThen Part.ofSteps reworked
            in
            ( part
            , { store
                | parts = Dict.insert key part store.parts
                , notesMeasured = store.notesMeasured + (reworked |> Maybe.map (List.concatMap .notes >> List.length) |> Maybe.withDefault 0)
              }
            )


{-| The steps of a measure before the reworkings of single steps, with the first measure they are followed from, or `inThePiece` when they are the same in any candidate.
The first measure of a candidate has its tied notes counted as struck, and the top line is followed afresh from it.
-}
versionSteps : List Adaptation -> Int -> Int -> Store -> ( ( Int, Maybe (List Step) ), Store )
versionSteps adaptations opening position store =
    if List.member TopVoiceOnly adaptations then
        let
            ( fresh, withFresh ) =
                freshLineFrom opening store
        in
        case List.drop (position - opening) fresh |> List.head of
            Just steps ->
                ( ( opening, Just steps ), withFresh )

            Nothing ->
                ( ( inThePiece, Maybe.andThen (Array.get position >> Maybe.map Tuple.first) withFresh.topVoice ), withFresh )

    else if position == opening && opensTiedIn position store then
        ( ( opening, Maybe.map untieFirst (Array.get position store.written) ), store )

    else
        ( ( inThePiece, Array.get position store.written ), store )


opensTiedIn : Int -> Store -> Bool
opensTiedIn position store =
    Array.get position store.written |> Maybe.andThen List.head |> Maybe.map (.notes >> List.any .tiedFromPrevious) |> Maybe.withDefault False


{-| The right hand's top line followed afresh from a measure, its tied notes counted as struck, measure by measure until it agrees with the line through the whole piece.
-}
freshLineFrom : Int -> Store -> ( List (List Step), Store )
freshLineFrom first store =
    case Dict.get first store.freshLines of
        Just found ->
            ( found, store )

        Nothing ->
            let
                found =
                    followFresh (first + 1) (TopVoice.follow (Array.get first store.written |> Maybe.map untieFirst |> Maybe.withDefault []) TopVoice.fresh) store
            in
            ( found, { store | freshLines = Dict.insert first found store.freshLines } )


followFresh : Int -> ( List Step, TopVoice.Line ) -> Store -> List (List Step)
followFresh position ( steps, line ) store =
    case ( Array.get position store.written, Maybe.andThen (Array.get position) store.topVoice ) of
        ( Just next, Just ( _, wholeLine ) ) ->
            if List.isEmpty next || TopVoice.agrees (List.head next |> Maybe.map .timestamp |> Maybe.withDefault 0) line wholeLine then
                [ steps ]

            else
                steps :: followFresh (position + 1) (TopVoice.follow next line) store

        _ ->
            [ steps ]


{-| Works out the right hand's top line through the whole piece, once.
-}
withTopVoice : MeasureParts -> MeasureParts
withTopVoice (MeasureParts store) =
    case store.topVoice of
        Just _ ->
            MeasureParts store

        Nothing ->
            MeasureParts { store | topVoice = Just (topVoiceOf store.written) }


{-| Each measure's steps with only the right hand's top line, followed from the start of the piece, with the line sounding into the measure.
-}
topVoiceOf : Array (List Step) -> Array ( List Step, TopVoice.Line )
topVoiceOf written =
    Array.foldl
        (\steps ( measures, line ) ->
            let
                ( followed, after ) =
                    TopVoice.follow steps line
            in
            ( ( followed, line ) :: measures, after )
        )
        ( [], TopVoice.fresh )
        written
        |> Tuple.first
        |> List.reverse
        |> Array.fromList


untieFirst : List Step -> List Step
untieFirst steps =
    case steps of
        first :: rest ->
            { first | notes = List.map (\note -> { note | tiedFromPrevious = False }) first.notes } :: rest

        [] ->
            []
