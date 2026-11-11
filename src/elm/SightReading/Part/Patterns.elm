module SightReading.Part.Patterns exposing (Patterns, Run, Side, SideRun, add, ofSteps, present, start, wholeExcerptIds)

{-| What finding the patterns of the catalog needs from the music of one measure, so that the patterns in a run of measures can be found from their parts
with the result that `SightReading.Pattern.present` gives for all their steps, or for one hand's part of them alone.
The steps of each part are a measure's, in time order.
-}

import Bitwise
import List.Extra
import Score.Hand exposing (Hand(..))
import Score.Key exposing (Key)
import Score.Step exposing (Step)
import SightReading.Detect as Detect exposing (Struck)
import SightReading.DetectPitch as DetectPitch
import SightReading.DetectTexture as DetectTexture
import SightReading.DetectTiming as DetectTiming
import SightReading.Part.HandPatterns as HandPatterns exposing (HandPatterns)
import SightReading.Pattern as Pattern exposing (Detector(..))


{-| What the measure holds: `bothBits` has a bit for each pattern tested on each struck note, set when a note passes the test with both hands' notes in view;
then what it holds for each hand, its first and last steps, the time of its last step,
and the index of the first step after the first at which the tempo changes.
-}
type alias Patterns =
    { bothBits : List Int
    , right : Side
    , left : Side
    , first : Maybe Step
    , last : Maybe Step
    , lastTime : Float
    , tempoChange : Maybe Int
    }


{-| One hand's share of a measure. `struckBits` has a bit for each pattern tested on each struck note, set when one of the hand's notes passes the test
in the hand's part alone, without the other hand's notes.
`accidentals` are its struck notes with an accidental, the only ones that the patterns depending on the key can cover.
`soundsUntil` is when its last note or rest ends, and `latestStruck` the highest index of a step at which it strikes a note.
-}
type alias Side =
    { struckBits : List Int
    , accidentals : List Struck
    , hand : HandPatterns
    , soundsUntil : Float
    , latestStruck : Maybe Int
    }


ofSteps : List Step -> Patterns
ofSteps steps =
    let
        struck =
            Detect.struck steps
    in
    { bothBits = bitsOf struck
    , right = sideOf RightHand struck steps
    , left = sideOf LeftHand struck steps
    , first = List.head steps
    , last = List.Extra.last steps
    , lastTime = List.foldl (.timestamp >> max) 0 steps
    , tempoChange = List.map2 (\previous step -> ( DetectTiming.isTempoChange previous step, step.index )) steps (List.drop 1 steps) |> earliestMarked
    }


sideOf : Hand -> List Struck -> List Step -> Side
sideOf hand allStruck steps =
    let
        struck =
            List.filter (.note >> .hand >> (==) hand) allStruck
    in
    { struckBits = bitsOf (Detect.struck (List.map (\step -> { step | notes = List.filter (.hand >> (==) hand) step.notes }) steps))
    , accidentals = List.filter DetectPitch.hasAccidental struck
    , hand = HandPatterns.ofSteps hand steps
    , soundsUntil = List.foldl (\step until -> max until (step.timestamp + longest hand step)) 0 steps
    , latestStruck = List.map (.step >> .index) struck |> List.maximum
    }


earliestMarked : List ( Bool, Int ) -> Maybe Int
earliestMarked marked =
    List.filter Tuple.first marked |> List.map Tuple.second |> List.minimum


longest : Hand -> Step -> Float
longest hand step =
    (List.filter (.hand >> (==) hand) step.rests |> List.map .durationWholeNotes)
        ++ (List.filter (.hand >> (==) hand) step.notes |> List.map .durationWholeNotes)
        |> List.maximum
        |> Maybe.withDefault 0


{-| The tests of the patterns tested on each struck note, in catalog order.
-}
eachStruck : List (Struck -> Bool)
eachStruck =
    List.filterMap
        (\pattern ->
            case Pattern.detectorFor pattern.id of
                EachStruck isCovered ->
                    Just isCovered

                _ ->
                    Nothing
        )
        Pattern.catalog


bitsPerWord : Int
bitsPerWord =
    30


wordCount : Int
wordCount =
    List.length eachStruck // bitsPerWord + 1


bitsOf : List Struck -> List Int
bitsOf struck =
    List.indexedMap (\position isCovered -> ( position, List.any isCovered struck )) eachStruck
        |> List.foldl
            (\( position, isFound ) words ->
                if isFound then
                    List.indexedMap (setBit position) words

                else
                    words
            )
            (List.repeat wordCount 0)


setBit : Int -> Int -> Int -> Int
setBit position word value =
    if word == position // bitsPerWord then
        Bitwise.or value (Bitwise.shiftLeftBy (modBy bitsPerWord position) 1)

    else
        value


isSet : List Int -> Int -> Bool
isSet bits position =
    List.drop (position // bitsPerWord) bits
        |> List.head
        |> Maybe.map (\word -> Bitwise.and word (Bitwise.shiftLeftBy (modBy bitsPerWord position) 1) /= 0)
        |> Maybe.withDefault False


{-| What finding the patterns of a run of measures needs: the bits found with both hands in view, what is found so far for each hand, the first measure's part and where the second starts,
which tells a pickup, the last step so far, the earliest step at which the tempo changes,
and whether only one hand strikes in each measure, which hands strike, and whether both strike in one measure.
-}
type alias Run =
    { bothBits : List Int
    , right : SideRun
    , left : SideRun
    , first : Maybe Patterns
    , secondStart : Maybe Float
    , last : Maybe Step
    , tempoChange : Maybe Int
    , isOneHandAtATime : Bool
    , hands : List Hand
    , isTogether : Bool
    }


{-| One hand's share of a run: the bits of the patterns found on its struck notes, its struck notes with accidentals, measure by measure, latest first,
what its strikes one after another hold, and the latest step at which it strikes.
-}
type alias SideRun =
    { bits : List Int
    , accidentals : List (List Struck)
    , hand : HandPatterns.Run
    , latestStruck : Maybe Int
    }


start : Run
start =
    { bothBits = List.repeat wordCount 0
    , right = startSide
    , left = startSide
    , first = Nothing
    , secondStart = Nothing
    , last = Nothing
    , tempoChange = Nothing
    , isOneHandAtATime = True
    , hands = []
    , isTogether = False
    }


startSide : SideRun
startSide =
    { bits = List.repeat wordCount 0, accidentals = [], hand = HandPatterns.start, latestStruck = Nothing }


{-| Adds the next measure's part to a run.
-}
add : Patterns -> Run -> Run
add part run =
    let
        striking =
            List.filter (\hand -> strikesIn (sideIn hand part)) [ RightHand, LeftHand ]

        atBarline =
            case ( run.last, part.first ) of
                ( Just before, Just after ) ->
                    if DetectTiming.isTempoChange before after then
                        Just after.index

                    else
                        Nothing

                _ ->
                    Nothing
    in
    { bothBits = List.map2 Bitwise.or part.bothBits run.bothBits
    , right = addSide part.right run.right
    , left = addSide part.left run.left
    , first = orElse part run.first
    , secondStart =
        case ( run.first, run.secondStart ) of
            ( Just _, Nothing ) ->
                Maybe.map .measureStart part.first

            _ ->
                run.secondStart
    , last = part.last
    , tempoChange = List.filterMap identity [ run.tempoChange, atBarline, part.tempoChange ] |> List.minimum
    , isOneHandAtATime = run.isOneHandAtATime && List.length striking <= 1
    , hands = List.Extra.unique (run.hands ++ striking)
    , isTogether = run.isTogether || List.length striking == 2
    }


addSide : Side -> SideRun -> SideRun
addSide side run =
    { bits = List.map2 Bitwise.or side.struckBits run.bits
    , accidentals =
        if List.isEmpty side.accidentals then
            run.accidentals

        else
            side.accidentals :: run.accidentals
    , hand = HandPatterns.add side.hand run.hand
    , latestStruck = orElseMaybe run.latestStruck side.latestStruck
    }


orElse : a -> Maybe a -> Maybe a
orElse value found =
    case found of
        Just _ ->
            found

        Nothing ->
            Just value


orElseMaybe : Maybe a -> Maybe a -> Maybe a
orElseMaybe fallback value =
    case value of
        Just _ ->
            value

        Nothing ->
            fallback


{-| The ids of the patterns present in the given hands' parts of a run of measures, in catalog order.
The key is the one worked out from the notes of those hands.
-}
present : Maybe Key -> List Hand -> Run -> List String
present key hands run =
    let
        sides =
            List.map (\hand -> sideRunIn hand run) hands

        combined =
            { key = key
            , run = run
            , isBothHands = List.length hands == 2
            , sides = sides
            , hands = List.map .hand sides
            , firstSides = Maybe.map (\first -> List.map (\hand -> sideIn hand first) hands) run.first |> Maybe.withDefault []
            , bits =
                if List.length hands == 2 then
                    run.bothBits

                else
                    List.foldl (\side -> List.map2 Bitwise.or side.bits) (List.repeat wordCount 0) sides
            }
    in
    detectors
        |> List.foldl (addIfPresent combined) { counts = { struck = 0, rests = 0, pairs = 0 }, ids = [] }
        |> .ids
        |> List.reverse


sideIn : Hand -> Patterns -> Side
sideIn hand part =
    case hand of
        RightHand ->
            part.right

        LeftHand ->
            part.left


sideRunIn : Hand -> Run -> SideRun
sideRunIn hand run =
    case hand of
        RightHand ->
            run.right

        LeftHand ->
            run.left


{-| The run and, for the hands looked at: whether both are, what is found for each, its strikes one after another, its share of the first measure,
and the bits of all their struck notes.
-}
type alias Combined =
    { key : Maybe Key
    , run : Run
    , isBothHands : Bool
    , sides : List SideRun
    , hands : List HandPatterns.Run
    , firstSides : List Side
    , bits : List Int
    }


{-| How many patterns have been passed of each kind that keeps its parts in a list, so that the next one's place in its list is known.
-}
type alias Counts =
    { struck : Int
    , rests : Int
    , pairs : Int
    }


type alias Found =
    { counts : Counts
    , ids : List String
    }


{-| Each pattern's id with its detector, in catalog order.
-}
detectors : List ( String, Detector )
detectors =
    List.map (\pattern -> ( pattern.id, Pattern.detectorFor pattern.id )) Pattern.catalog


addIfPresent : Combined -> ( String, Detector ) -> Found -> Found
addIfPresent combined ( id, detector ) found =
    let
        ( isFound, counts ) =
            find combined found.counts id detector
    in
    { counts = counts
    , ids =
        if isFound then
            id :: found.ids

        else
            found.ids
    }


find : Combined -> Counts -> String -> Detector -> ( Bool, Counts )
find combined counts id detector =
    case detector of
        EachStruck _ ->
            ( isSet combined.bits counts.struck, { counts | struck = counts.struck + 1 } )

        EachStruckInKey isCovered ->
            ( List.any (.accidentals >> List.any (List.any (isCovered combined.key))) combined.sides, counts )

        AfterRests _ ->
            ( List.any (HandPatterns.hasRestBefore counts.rests) combined.hands, { counts | rests = counts.rests + 1 } )

        DottedPair _ _ ->
            ( List.any (HandPatterns.hasDottedPair counts.pairs) combined.hands, { counts | pairs = counts.pairs + 1 } )

        Notes _ ->
            ( hasNotes id combined, counts )


{-| The ids of the patterns found by looking at an excerpt as a whole, all of which `hasNotes` knows.
-}
wholeExcerptIds : List String
wholeExcerptIds =
    [ "hands-in-turn", "five-finger-position", "ties", "hands-together", "two-note-chords", "outside-five-finger-position", "leaps-beyond-a-fifth", "pickup", "clef-changes", "double-notes", "tempo-changes", "three-part-chords" ]


hasNotes : String -> Combined -> Bool
hasNotes id combined =
    case id of
        "ties" ->
            List.any HandPatterns.hasTie combined.hands

        "pickup" ->
            hasPickup combined

        "hands-in-turn" ->
            combined.isBothHands && combined.run.isOneHandAtATime && List.length combined.run.hands == 2

        "hands-together" ->
            combined.isBothHands && combined.run.isTogether

        "two-note-chords" ->
            List.any HandPatterns.hasTwoNoteChord combined.hands

        "double-notes" ->
            List.any HandPatterns.hasDoubleNotes combined.hands

        "three-part-chords" ->
            List.any HandPatterns.hasThickChord combined.hands

        "clef-changes" ->
            List.any HandPatterns.hasClefChange combined.hands

        "five-finger-position" ->
            List.all (\hand -> spanOf hand <= fifth) combined.hands

        "outside-five-finger-position" ->
            List.any (\hand -> spanOf hand > fifth) combined.hands

        "leaps-beyond-a-fifth" ->
            List.any HandPatterns.hasLeap combined.hands

        "tempo-changes" ->
            hasTempoChange combined

        _ ->
            False


fifth : Int
fifth =
    7


spanOf : HandPatterns.Run -> Int
spanOf hand =
    HandPatterns.struckRange hand |> Maybe.map (\( low, high ) -> high - low) |> Maybe.withDefault 0


strikesIn : Side -> Bool
strikesIn side =
    case side.latestStruck of
        Just _ ->
            True

        Nothing ->
            False


{-| Whether the first measure begins after its downbeat or is short, judged by where the next measure starts, or else by where its last sound ends.
-}
hasPickup : Combined -> Bool
hasPickup combined =
    case combined.run.first of
        Just first ->
            List.any strikesIn combined.firstSides
                && (Maybe.map (\step -> DetectTexture.isShort step (combined.run.secondStart |> Maybe.withDefault (List.foldl (.soundsUntil >> max) first.lastTime combined.firstSides))) first.first
                        |> Maybe.withDefault False
                   )

        Nothing ->
            False


{-| Whether the tempo changes, inside a measure or at a barline, at or before the last step at which the hands looked at strike a note, counted by step index.
-}
hasTempoChange : Combined -> Bool
hasTempoChange combined =
    Maybe.map2 (<=) combined.run.tempoChange (List.filterMap .latestStruck combined.sides |> List.maximum)
        |> Maybe.withDefault False
