module SightReading.RepeatedMelody exposing (Excerpt, onceEachMelody)

{-| Offers a melody that a piece plays more than once only the first time at each level,
whether it comes back over another accompaniment or with another cadence.
-}

import Dict
import Score.Hand exposing (Hand(..))
import SightReading.Analysis exposing (Candidate)
import SightReading.Exercise exposing (Adaptation(..))
import SightReading.Level exposing (HandFit)
import SightReading.Melody as Melody


{-| An excerpt of the piece and the ways it is fitted to levels.
-}
type alias Excerpt a fit =
    { a | firstMeasure : Int, lastMeasure : Int, fits : List { fit | level : Int, adaptations : List Adaptation } }


{-| The excerpts, given with the piece's candidates, without the fits whose melody an earlier excerpt offers at the same level,
and without excerpts left with no fits.
-}
onceEachMelody : List Candidate -> List (Excerpt a fit) -> List (Excerpt a fit)
onceEachMelody candidates excerpts =
    let
        byMeasures =
            Dict.fromList (List.map (\candidate -> ( ( candidate.segment.firstMeasure, candidate.segment.lastMeasure ), candidate )) candidates)

        melodyOf excerpt fit =
            Dict.get ( excerpt.firstMeasure, excerpt.lastMeasure ) byMeasures
                |> Maybe.map (\candidate -> ( fit.level, melodyPrints candidate fit.adaptations ))

        isOffered offered ( level, prints ) =
            List.any (\( offeredLevel, offeredPrints ) -> offeredLevel == level && isSameMelody offeredPrints prints) offered
    in
    List.foldl
        (\excerpt ( offered, kept ) ->
            let
                fits =
                    List.filter (\fit -> melodyOf excerpt fit |> Maybe.map (not << isOffered offered) |> Maybe.withDefault True) excerpt.fits
            in
            ( List.filterMap (melodyOf excerpt) fits ++ offered
            , if List.isEmpty fits then
                kept

              else
                { excerpt | fits = fits } :: kept
            )
        )
        ( [], [] )
        excerpts
        |> Tuple.second
        |> List.reverse


{-| Whether two melodies, given by the numbers that identify their measures, are the same in all measures but at most one in four or more.
-}
isSameMelody : List Int -> List Int -> Bool
isSameMelody first second =
    (List.length first == List.length second)
        && (List.length (List.filter identity (List.map2 (/=) first second)) <= mostDifferingMeasures (List.length first))


mostDifferingMeasures : Int -> Int
mostDifferingMeasures measures =
    if measures >= 4 then
        1

    else
        0


{-| Identifies each measure of the melody of a candidate as fitted with the given adaptations: the music of the hand read alone, or of the hand carrying the melody.
-}
melodyPrints : Candidate -> List Adaptation -> List Int
melodyPrints candidate adaptations =
    melodyHandOf candidate adaptations |> Maybe.map .measurePrints |> Maybe.withDefault [ candidate.fingerprint ]


melodyHandOf : Candidate -> List Adaptation -> Maybe HandFit
melodyHandOf candidate adaptations =
    let
        ( rightHand, leftHand ) =
            handsAfter candidate adaptations
    in
    case ( List.filterMap keptHand adaptations, rightHand, leftHand ) of
        ( RightHand :: _, right, _ ) ->
            right

        ( LeftHand :: _, _, left ) ->
            left

        ( [], Just right, Just left ) ->
            if Melody.melodyHand right left == LeftHand then
                Just left

            else
                Just right

        ( [], Nothing, left ) ->
            left

        ( [], right, Nothing ) ->
            right


{-| The hands' measurements once the adaptations that change the notes or rhythm are made.
-}
handsAfter : Candidate -> List Adaptation -> ( Maybe HandFit, Maybe HandFit )
handsAfter candidate adaptations =
    let
        variants =
            candidate.variants

        variant =
            case ( List.member Augmented adaptations, List.member TopVoiceOnly adaptations ) of
                ( True, True ) ->
                    variants.augmentedTopVoice

                ( True, False ) ->
                    variants.augmented

                ( False, True ) ->
                    variants.topVoice

                ( False, False ) ->
                    Nothing
    in
    variant
        |> Maybe.map (\each -> ( each.rightHand, each.leftHand ))
        |> Maybe.withDefault ( candidate.rightHand, candidate.leftHand )


keptHand : Adaptation -> Maybe Hand
keptHand adaptation =
    case adaptation of
        OneHand hand ->
            Just hand

        _ ->
            Nothing
