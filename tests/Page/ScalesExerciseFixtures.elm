module Page.ScalesExerciseFixtures exposing (cMajor, gMajor, now, sessionWith, steps)

{-| Shared builders for the tests of the scales exercise screen.
-}

import Dict
import Fixtures exposing (note, step)
import Midi
import Scales exposing (Scales)
import Scales.Item exposing (Hands(..), Item, Range(..), Shape(..), Tonality(..))
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Letter(..))
import Score.Step exposing (Step)
import Session exposing (Session)
import Set
import Settings
import Time


now : Time.Posix
now =
    Time.millisToPosix 1000000


{-| A session at `now` with the given scales record and no attempts.
-}
sessionWith : Maybe Scales -> Session
sessionWith scales =
    { data = { pieces = [], builtInChoices = [], sections = [], attempts = [], exercises = [], exerciseAttempts = [], scaleAttempts = [], sightReading = Nothing, scales = scales, settings = Settings.default }
    , midi = Midi.unavailable
    , now = now
    , zone = Time.utc
    , heldKeys = []
    , assistantPassword = Nothing
    , assistant = Dict.empty
    , deviceAnalyses = Dict.empty
    , builtIns = []
    , collections = []
    , shippedAnalysed = Set.empty
    , builtInGrades = Dict.empty
    , deviceGrades = Dict.empty
    , builtInIndex = Session.NotRead
    }


cMajor : Item
cMajor =
    { shape = Scale Major, start = { letter = C, alteration = 0 }, hands = OneHand RightHand, range = Octaves 1 }


gMajor : Item
gMajor =
    { shape = Scale Major, start = { letter = G, alteration = 0 }, hands = OneHand RightHand, range = Octaves 1 }


{-| The steps a rendered score reports: three quarter notes in the right hand.
-}
steps : List Step
steps =
    [ step 0 0 [ note RightHand 60 ], step 1 0.25 [ note RightHand 62 ], step 2 0.5 [ note RightHand 64 ] ]
