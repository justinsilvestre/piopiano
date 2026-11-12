module Bridge.Outgoing exposing (Store(..), askAssistant, buildExcerpt, clearStorage, deleteRecords, downloadFile, extractScore, listAssistantModels, listBuiltIns, loadBuiltIn, loadStorage, pickBundle, pickScores, playNotes, playSequence, putAssistantPassword, putRecord, readBuiltInIndex, readDeclarations, replaceAll, selectMidiInput, setPlaybackClicks, startMetronome, startPlayback, stopPlayback, stopSounds)

{-| Commands sent to the bridges. Each function builds one tagged message and sends it.
-}

import Assistant.Prompt as Prompt exposing (Prompt)
import Bundle
import Json.Encode as Encode
import Library.BuiltIn as BuiltIn
import Library.Piece as Piece
import Library.Section as Section
import Play.Timing exposing (Beat)
import Ports
import Progress.Attempt as Attempt
import Scales
import Scales.Attempt as ScaleAttempt
import Score.Schedule as Schedule exposing (Click, ScheduledNote, ScheduledStep)
import Settings exposing (SoundOutput(..))
import Settings.Assistant exposing (Assistant)
import SightReading
import SightReading.Exercise as Exercise exposing (Adaptation)
import SightReading.ExerciseAttempt as ExerciseAttempt


type Store
    = Pieces
    | BuiltInChoices
    | Sections
    | Attempts
    | Exercises
    | ExerciseAttempts
    | ScaleAttempts
    | Analyses
    | SightReadingStore
    | ScalesStore
    | SettingsStore


loadStorage : Cmd msg
loadStorage =
    message "storage/load" []


putRecord : Store -> Encode.Value -> Cmd msg
putRecord store record =
    message "storage/put" [ ( "store", encodeStore store ), ( "record", record ) ]


deleteRecords : Store -> List String -> Cmd msg
deleteRecords store ids =
    message "storage/delete" [ ( "store", encodeStore store ), ( "ids", Encode.list Encode.string ids ) ]


clearStorage : Cmd msg
clearStorage =
    message "storage/clear" []


{-| Replaces everything in storage in one transaction, so that an import is all or nothing.
-}
replaceAll : Bundle.Data -> Cmd msg
replaceAll data =
    message "storage/replaceAll"
        [ ( "pieces", Encode.list Piece.encode data.pieces )
        , ( "builtInChoices", Encode.list BuiltIn.encodeChoice data.builtInChoices )
        , ( "sections", Encode.list Section.encode data.sections )
        , ( "attempts", Encode.list Attempt.encode data.attempts )
        , ( "exercises", Encode.list Exercise.encode data.exercises )
        , ( "exerciseAttempts", Encode.list ExerciseAttempt.encode data.exerciseAttempts )
        , ( "scaleAttempts", Encode.list ScaleAttempt.encode data.scaleAttempts )
        , ( "sightReading", data.sightReading |> Maybe.map SightReading.encode |> Maybe.withDefault Encode.null )
        , ( "scales", data.scales |> Maybe.map Scales.encode |> Maybe.withDefault Encode.null )
        , ( "settings", Settings.encode data.settings )
        ]


{-| Stores the assistant's password in a record of its own, or removes it.
-}
putAssistantPassword : Maybe String -> Cmd msg
putAssistantPassword password =
    message "storage/putAssistantPassword" [ ( "password", Maybe.withDefault Encode.null (Maybe.map Encode.string password) ) ]


selectMidiInput : Maybe String -> Cmd msg
selectMidiInput id =
    message "midi/selectInput" [ ( "id", Maybe.withDefault Encode.null (Maybe.map Encode.string id) ) ]


{-| Sounds notes right away, for the user's own playing or the accompanying hand.
-}
playNotes : SoundOutput -> List ScheduledNote -> Cmd msg
playNotes output notes =
    message "sound/play" [ ( "output", encodeOutput output ), ( "notes", Encode.list encodeNote notes ) ]


stopSounds : Cmd msg
stopSounds =
    message "sound/stopAll" []


{-| Sounds a short timed run of steps, such as the accompanying hand, without moving the cursor.
-}
playSequence : SoundOutput -> List ScheduledStep -> Cmd msg
playSequence output steps =
    message "sound/sequence" [ ( "output", encodeOutput output ), ( "steps", Schedule.encode steps ) ]


{-| Plays a run of steps with the cursor following, along with any metronome clicks.
-}
startPlayback : SoundOutput -> Bool -> List ScheduledStep -> List Click -> Cmd msg
startPlayback output loop steps clicks =
    message "playback/start" [ ( "output", encodeOutput output ), ( "loop", Encode.bool loop ), ( "steps", Schedule.encode steps ), ( "clicks", Schedule.encodeClicks clicks ) ]


{-| Replaces the metronome clicks of the running playback, keeping its timing. Clicks already past are not played.
-}
setPlaybackClicks : List Click -> Cmd msg
setPlaybackClicks clicks =
    message "playback/clicks" [ ( "clicks", Schedule.encodeClicks clicks ) ]


{-| Clicks every beat until playback stops, accenting the first beat of each measure.
-}
startMetronome : Beat -> Cmd msg
startMetronome beat =
    message "metronome/start" [ ( "beatSeconds", Encode.float beat.seconds ), ( "beatsPerMeasure", Encode.int beat.perMeasure ) ]


stopPlayback : Cmd msg
stopPlayback =
    message "playback/stop" []


pickScores : Cmd msg
pickScores =
    message "files/pickScores" []


pickBundle : Cmd msg
pickBundle =
    message "files/pickBundle" []


downloadFile : String -> String -> Cmd msg
downloadFile name text =
    message "files/download" [ ( "name", Encode.string name ), ( "text", Encode.string text ) ]


{-| Asks the files bridge for the text a stored score declares about itself.
-}
readDeclarations : Piece.Piece -> Cmd msg
readDeclarations piece =
    message "files/readDeclarations" [ ( "pieceId", Encode.string piece.id ), ( "musicXml", Encode.string piece.musicXml ) ]


{-| Asks for the steps and measures of a piece's score to be worked out without showing it.
-}
extractScore : Piece.Piece -> Cmd msg
extractScore piece =
    message "score/extract" [ ( "pieceId", Encode.string piece.id ), ( "score", encodeScore piece ) ]


{-| Asks for the MusicXML of an excerpt of a piece: the measures at the given written positions, counted from 0 and inclusive, with the adaptations applied
and the given tempo, in quarter notes per minute, written as its only tempo.
The answer comes back with the same request id.
-}
buildExcerpt : String -> Piece.Piece -> { firstMeasure : Int, lastMeasure : Int, adaptations : List Adaptation, tempoBpm : Int } -> Cmd msg
buildExcerpt requestId piece excerpt =
    message "excerpt/build"
        [ ( "requestId", Encode.string requestId )
        , ( "score", encodeScore piece )
        , ( "firstMeasure", Encode.int excerpt.firstMeasure )
        , ( "lastMeasure", Encode.int excerpt.lastMeasure )
        , ( "adaptations", Encode.list Exercise.encodeAdaptation excerpt.adaptations )
        , ( "tempoBpm", Encode.int excerpt.tempoBpm )
        ]


{-| Asks for the entries of the built-in pieces.
-}
listBuiltIns : Cmd msg
listBuiltIns =
    message "builtIn/list" []


{-| Asks for the exercise index of the built-in pieces.
-}
readBuiltInIndex : Cmd msg
readBuiltInIndex =
    message "builtIn/readIndex" []


{-| Asks for the MusicXML of a built-in piece, so that it can be shown.
-}
loadBuiltIn : Piece.Edition -> String -> Cmd msg
loadBuiltIn edition pieceId =
    message "builtIn/load" [ ( "pieceId", Encode.string pieceId ), ( "file", Encode.string edition.file ) ]


{-| A piece's score for the bridges: the stored MusicXML of a piece of the user's own, or the file of a built-in one, which the bridge reads only when it needs it.
-}
encodeScore : Piece.Piece -> Encode.Value
encodeScore piece =
    case piece.edition of
        Just edition ->
            Encode.object [ ( "kind", Encode.string "builtIn" ), ( "file", Encode.string edition.file ) ]

        Nothing ->
            Encode.object [ ( "kind", Encode.string "text" ), ( "musicXml", Encode.string piece.musicXml ) ]


{-| Checks the connection to the assistant's server by listing its models.
-}
listAssistantModels : Assistant -> String -> Cmd msg
listAssistantModels assistant password =
    message "assistant/listModels" [ ( "server", encodeServer assistant password ) ]


{-| Sends a prompt to the assistant. The reply comes back with the same request id.
-}
askAssistant : Assistant -> String -> String -> Prompt -> Cmd msg
askAssistant assistant password requestId prompt =
    message "assistant/chat"
        [ ( "requestId", Encode.string requestId )
        , ( "server", encodeServer assistant password )
        , ( "model", Encode.string assistant.model )
        , ( "messages", Encode.list encodeChatMessage [ ( "system", prompt.system ), ( "user", prompt.user ) ] )
        , ( "format", Prompt.schema )
        , ( "options", Encode.object [ ( "temperature", Encode.float 0.1 ) ] )
        ]


encodeServer : Assistant -> String -> Encode.Value
encodeServer assistant password =
    Encode.object
        [ ( "url", Encode.string (String.trim assistant.serverUrl) )
        , ( "username", Encode.string assistant.username )
        , ( "password", Encode.string password )
        ]


encodeChatMessage : ( String, String ) -> Encode.Value
encodeChatMessage ( role, content ) =
    Encode.object [ ( "role", Encode.string role ), ( "content", Encode.string content ) ]


message : String -> List ( String, Encode.Value ) -> Cmd msg
message tag fields =
    Ports.send (Encode.object (( "tag", Encode.string tag ) :: fields))


encodeStore : Store -> Encode.Value
encodeStore store =
    Encode.string
        (case store of
            Pieces ->
                "pieces"

            BuiltInChoices ->
                "builtInChoices"

            Sections ->
                "sections"

            Attempts ->
                "attempts"

            Exercises ->
                "exercises"

            ExerciseAttempts ->
                "exerciseAttempts"

            ScaleAttempts ->
                "scaleAttempts"

            Analyses ->
                "analyses"

            SightReadingStore ->
                "sightReading"

            ScalesStore ->
                "scales"

            SettingsStore ->
                "settings"
        )


encodeOutput : SoundOutput -> Encode.Value
encodeOutput output =
    Encode.string
        (case output of
            BuiltInSynth ->
                "synth"

            MidiOutput id ->
                "midi:" ++ id
        )


encodeNote : ScheduledNote -> Encode.Value
encodeNote note =
    Encode.object [ ( "midi", Encode.int note.midi ), ( "duration", Encode.float note.durationSeconds ) ]
