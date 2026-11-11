module SightReading.PieceIndex exposing (Excerpt, Fit, PieceIndex, candidatesToFit, decoder, encode, excerptDecoder, excerptOf, isCurrent, ofAnalysis, version, withExcerpts, withoutExcerpts)

{-| What exercise selection needs from the analysis of one piece, worked out once when the analysis is made:
the piece's grade and, for each candidate excerpt, the levels it can be fitted to, how, and the patterns it then contains.
This is what is stored on the device, and what the built-in pieces' exercise index is made of.
-}

import Bitwise
import Json.Decode as Decode exposing (Decoder)
import Json.Encode as Encode
import Set
import SightReading.Adapt as Adapt
import SightReading.AdaptationCode as AdaptationCode
import SightReading.Analysis as Analysis exposing (Analysis, Candidate)
import SightReading.Exercise exposing (Adaptation)
import SightReading.Level as Level
import SightReading.PatternSet as PatternSet exposing (PatternSet)
import SightReading.PieceGrade as PieceGrade exposing (PieceGrade)
import SightReading.RepeatedMelody as RepeatedMelody


type alias PieceIndex =
    { pieceId : String
    , analyserVersion : Int
    , grade : Maybe PieceGrade
    , excerpts : List Excerpt
    }


{-| A candidate excerpt that fits at least one level. `tempoBpm` is the tempo written at its start.
-}
type alias Excerpt =
    { firstMeasure : Int
    , lastMeasure : Int
    , tempoBpm : Int
    , fits : List Fit
    }


{-| How an excerpt is fitted to a level, and the patterns it is expected to contain once adapted.
-}
type alias Fit =
    { level : Int
    , adaptations : List Adaptation
    , patterns : PatternSet
    }


{-| The version of a piece's index, which changes whenever its candidates or what is worked out from them change, so that stored indexes are redone.
It joins the analyser's version, which covers the candidates, with `indexingVersion`.
-}
version : Int
version =
    Analysis.version * 100 + indexingVersion


{-| Increase this whenever the levels' bounds, adaptation, the grade table, the order of the pattern catalog,
or the stored form of a piece's index change. Changing it alone lets the built-in pieces be indexed again from candidates kept from an earlier analysis.
-}
indexingVersion : Int
indexingVersion =
    10


ofAnalysis : Analysis -> PieceIndex
ofAnalysis analysis =
    withExcerpts analysis (List.filterMap excerptOf (candidatesToFit analysis))


{-| The candidates that may become excerpts: those that keep within one section, and of those with the same music,
as when a piece repeats a passage or brings it back in another key, only the first.
The piece's grade still takes every candidate into account.
-}
candidatesToFit : Analysis -> List Candidate
candidatesToFit analysis =
    List.foldl
        (\candidate ( seen, kept ) ->
            if Set.member candidate.fingerprint seen then
                ( seen, kept )

            else
                ( Set.insert candidate.fingerprint seen, candidate :: kept )
        )
        ( Set.empty, [] )
        (List.filter (\candidate -> not candidate.segment.crossesSection) analysis.candidates)
        |> Tuple.second
        |> List.reverse


{-| The index of an analysed piece, given the excerpts of its candidates, as `excerptOf` works them out.
At each level, music whose melody an earlier excerpt already offers, in all measures but at most one, is left out, so that a tune the piece plays again over another accompaniment or with another cadence is offered once.
-}
withExcerpts : Analysis -> List Excerpt -> PieceIndex
withExcerpts analysis excerpts =
    { pieceId = analysis.pieceId
    , analyserVersion = version
    , grade = PieceGrade.ofAnalysis analysis
    , excerpts = RepeatedMelody.onceEachMelody analysis.candidates excerpts
    }


{-| The levels a candidate can be fitted to, or nothing when it fits none or carries on into another section.
-}
excerptOf : Candidate -> Maybe Excerpt
excerptOf candidate =
    if candidate.segment.crossesSection then
        Nothing

    else
        case List.concatMap (fitsAt candidate) Level.all of
            [] ->
                Nothing

            fits ->
                Just { firstMeasure = candidate.segment.firstMeasure, lastMeasure = candidate.segment.lastMeasure, tempoBpm = candidate.tempoBpm, fits = fits }


{-| The ways of fitting a candidate to a level, the preferred one first.
-}
fitsAt : Candidate -> Int -> List Fit
fitsAt candidate level =
    case Adapt.toLevel level candidate of
        Just first ->
            List.map (fitOf level) (first :: Adapt.inNewKeys level candidate)

        Nothing ->
            []


fitOf : Int -> Adapt.Fitted -> Fit
fitOf level fitted =
    { level = level, adaptations = fitted.adaptations, patterns = PatternSet.fromIds fitted.patternIds }


isCurrent : PieceIndex -> Bool
isCurrent pieceIndex =
    pieceIndex.analyserVersion == version


{-| A piece with no excerpts and no grade. With an outdated version, it stands for an analysis that is to be redone.
-}
withoutExcerpts : String -> Int -> PieceIndex
withoutExcerpts pieceId analyserVersion =
    { pieceId = pieceId, analyserVersion = analyserVersion, grade = Nothing, excerpts = [] }



-- ENCODING


encode : PieceIndex -> Encode.Value
encode pieceIndex =
    Encode.object
        [ ( "pieceId", Encode.string pieceIndex.pieceId )
        , ( "analyserVersion", Encode.int pieceIndex.analyserVersion )
        , ( "grade", PieceGrade.encode pieceIndex.grade )
        , ( "excerpts", Encode.list encodeExcerpt pieceIndex.excerpts )
        ]


{-| Writes an excerpt as a flat list of numbers: its first and last measures, its tempo,
and then, for each group of levels that share the same adaptations and patterns:
the levels as bits (bit 0 for the Initial level, bit 1 for Level 1), the adaptations' code, how many numbers the pattern set takes, and those numbers.
-}
encodeExcerpt : Excerpt -> Encode.Value
encodeExcerpt excerpt =
    (excerpt.firstMeasure :: excerpt.lastMeasure :: excerpt.tempoBpm :: List.concatMap groupNumbers (groupsOf excerpt.fits))
        |> Encode.list Encode.int


type alias Group =
    { levels : Int
    , code : Int
    , patterns : List Int
    }


groupsOf : List Fit -> List Group
groupsOf fits =
    List.foldl addToGroups [] fits |> List.reverse


addToGroups : Fit -> List Group -> List Group
addToGroups fit groups =
    let
        code =
            AdaptationCode.fromAdaptations fit.adaptations

        patterns =
            PatternSet.toWords fit.patterns

        levelBit =
            Bitwise.shiftLeftBy fit.level 1
    in
    if List.any (\group -> group.code == code && group.patterns == patterns) groups then
        List.map
            (\group ->
                if group.code == code && group.patterns == patterns then
                    { group | levels = Bitwise.or group.levels levelBit }

                else
                    group
            )
            groups

    else
        { levels = levelBit, code = code, patterns = patterns } :: groups


groupNumbers : Group -> List Int
groupNumbers group =
    group.levels :: group.code :: List.length group.patterns :: group.patterns



-- DECODING


{-| Records stored by earlier versions of the analyser, which may have another shape, decode with no excerpts, so that their analysis is redone.
-}
decoder : Decoder PieceIndex
decoder =
    Decode.map2 Tuple.pair (Decode.field "pieceId" Decode.string) (Decode.field "analyserVersion" Decode.int)
        |> Decode.andThen
            (\( pieceId, analyserVersion ) ->
                if analyserVersion == version then
                    Decode.map2 (PieceIndex pieceId analyserVersion)
                        (Decode.field "grade" PieceGrade.decoder)
                        (Decode.field "excerpts" (Decode.list excerptDecoder))

                else
                    Decode.succeed (withoutExcerpts pieceId analyserVersion)
            )


excerptDecoder : Decoder Excerpt
excerptDecoder =
    Decode.list Decode.int
        |> Decode.andThen
            (\numbers ->
                case numbers of
                    firstMeasure :: lastMeasure :: tempoBpm :: groups ->
                        Decode.succeed { firstMeasure = firstMeasure, lastMeasure = lastMeasure, tempoBpm = tempoBpm, fits = List.sortBy .level (fitsFrom groups) }

                    _ ->
                        Decode.fail "An excerpt needs its measures and tempo."
            )


fitsFrom : List Int -> List Fit
fitsFrom numbers =
    case numbers of
        levels :: code :: wordCount :: rest ->
            let
                adaptations =
                    AdaptationCode.toAdaptations code

                patterns =
                    PatternSet.fromWords (List.take wordCount rest)
            in
            List.map (\level -> { level = level, adaptations = adaptations, patterns = patterns }) (levelsIn levels) ++ fitsFrom (List.drop wordCount rest)

        _ ->
            []


levelsIn : Int -> List Int
levelsIn bits =
    Level.all |> List.filter (\level -> Bitwise.and bits (Bitwise.shiftLeftBy level 1) /= 0)
