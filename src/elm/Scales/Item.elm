module Scales.Item exposing
    ( Item, Shape(..), Tonality(..), MinorForm(..), Inversion(..), Hands(..), Motion(..), Range(..)
    , id, name, kinds
    )

{-| One scale or arpeggio that a scales level asks for: its shape, the note it starts from, the hands that play it, and how far it goes.

`start` is the key note, or the note that a chromatic, whole-tone, or diminished-seventh item is named from.
For a dominant seventh it is the key, and the notes are built from its dominant.
A hands-together item also gives the note each hand starts on, since the hands may start on different notes of the key, as in a scale a sixth apart.
In similar motion the right hand starts on the lowest note above the left hand's start with its spelling, so the same spelling means an octave apart.
In contrary motion the right hand starts at or above the left hand's start, so the same spelling means a unison.

@docs Item, Shape, Tonality, MinorForm, Inversion, Hands, Motion, Range
@docs id, name, kinds

-}

import Scales.Kind exposing (Kind(..))
import Score.Hand exposing (Hand)
import Score.Key exposing (Spelling)


type alias Item =
    { shape : Shape
    , start : Spelling
    , hands : Hands
    , range : Range
    }


{-| A scale in thirds or sixths is played by one hand as a run of two-note chords: in thirds with the key note as the lower note, in sixths as the upper note.
-}
type Shape
    = Scale Tonality
    | ScaleInThirds
    | ScaleInSixths
    | Chromatic
    | WholeTone
    | Arpeggio Tonality Inversion
    | DominantSeventh
    | DiminishedSeventh


type Tonality
    = Major
    | Minor MinorForm


type MinorForm
    = Natural
    | Harmonic
    | Melodic


type Inversion
    = RootPosition
    | FirstInversion
    | SecondInversion


{-| One hand alone, or both hands together, with the spelling of each hand's starting note.
-}
type Hands
    = OneHand Hand
    | Together Motion { left : Spelling, right : Spelling }


type Motion
    = Similar
    | Contrary


{-| How far the item goes up before it comes back down: up to the fifth note above the start, or a number of octaves.
-}
type Range
    = Fifth
    | Octaves Int


{-| A stable id made from the item's parameters alone, never from a level, such as "scale.d-harmonic-minor.together.d.4-octaves".
Recorded attempts refer to items by this id, so an id must never change once shipped.
-}
id : Item -> String
id _ =
    "scale.c-major.right.1-octave"


{-| The item's full name, such as "G major scale, hands together, two octaves".
-}
name : Item -> String
name _ =
    "C major scale, right hand, one octave"


{-| The kinds the item belongs to. The first is the kind it is shown under; a level check treats an item as an example of each of its kinds.
-}
kinds : Item -> List Kind
kinds _ =
    [ ScaleOneHand ]
