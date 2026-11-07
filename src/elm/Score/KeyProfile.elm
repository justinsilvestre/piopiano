module Score.KeyProfile exposing (KeyProfile, aardenEssen, correlation, rotated)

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


{-| The Aarden–Essen profiles, derived from folk melodies in the Essen collection.
Values are from the `AardenEssen` class in music21's `music21/analysis/discrete.py`,
which takes them from <https://extras.humdrum.org/man/keycor/>.
-}
aardenEssen : KeyProfile
aardenEssen =
    { major = [ 17.7661, 0.145624, 14.9265, 0.160186, 19.8049, 11.3587, 0.291248, 22.062, 0.145624, 8.15494, 0.232998, 4.95122 ]
    , minor = [ 18.2648, 0.737619, 14.0499, 16.8599, 0.702494, 14.4362, 0.702494, 18.6161, 4.56621, 1.93186, 7.37619, 1.75623 ]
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


{-| The Pearson correlation of two lists of the same length, from -1 to 1, or 0 when either list is constant.
-}
correlation : List Float -> List Float -> Float
correlation first second =
    let
        firstDeviations =
            deviations first

        secondDeviations =
            deviations second

        spread =
            sqrt (sumOfSquares firstDeviations * sumOfSquares secondDeviations)
    in
    if spread == 0 then
        0

    else
        List.sum (List.map2 (*) firstDeviations secondDeviations) / spread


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
