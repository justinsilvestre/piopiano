module Score.KeyProfile exposing (KeyProfile, Prepared, bellmanBudge, correlationOf, prepare, rotated)

{-| Reference distributions of the twelve pitch classes in major and minor keys,
and how closely a measured distribution matches one.
A pitch class is a note name regardless of octave, numbered by semitones from C.
-}


{-| How much each pitch class sounds in a typical major and minor key,
listed by semitones above the tonic.
-}
type alias KeyProfile =
    { major : List Float
    , minor : List Float
    }


{-| The Bellman–Budge profiles, measured from chords in classical music, which confuse neighbouring keys less
than profiles derived from melodies do. Values are from the `BellmanBudge` class in music21's
`music21/analysis/discrete.py`, which takes them from <https://extras.humdrum.org/man/keycor/>.
-}
bellmanBudge : KeyProfile
bellmanBudge =
    { major = [ 16.8, 0.86, 12.95, 1.41, 13.49, 11.93, 1.25, 20.28, 1.8, 8.04, 0.62, 10.57 ]
    , minor = [ 18.16, 0.69, 12.99, 13.34, 1.07, 11.15, 1.38, 21.07, 7.49, 1.53, 0.92, 10.21 ]
    }


{-| Turns a profile listed from the tonic into one listed from C, for a key whose tonic is the given pitch class.
-}
rotated : Int -> List Float -> List Float
rotated tonic profile =
    let
        split =
            List.length profile - tonic
    in
    List.drop split profile ++ List.take split profile


{-| A list of numbers made ready for working out many correlations with other lists.
-}
type alias Prepared =
    { deviations : List Float
    , sumOfSquares : Float
    }


prepare : List Float -> Prepared
prepare values =
    let
        found =
            deviations values
    in
    { deviations = found, sumOfSquares = sumOfSquares found }


{-| The Pearson correlation of two prepared lists of the same length, from -1 to 1, or 0 when either list is constant.
-}
correlationOf : Prepared -> Prepared -> Float
correlationOf first second =
    let
        spread =
            sqrt (first.sumOfSquares * second.sumOfSquares)
    in
    if spread == 0 then
        0

    else
        List.sum (List.map2 (*) first.deviations second.deviations) / spread


deviations : List Float -> List Float
deviations values =
    let
        mean =
            List.sum values / toFloat (max 1 (List.length values))
    in
    List.map (\value -> value - mean) values


sumOfSquares : List Float -> Float
sumOfSquares values =
    List.sum (List.map (\value -> value * value) values)
