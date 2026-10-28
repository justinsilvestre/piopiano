module Bridge.Outgoing exposing (Store(..), clearStorage, deleteRecords, downloadFile, loadStorage, pickBundle, pickScores, playNotes, playSequence, putRecord, replaceAll, selectMidiInput, startPlayback, stopPlayback, stopSounds)

{-| Commands sent to the bridges. Each function builds one tagged message and sends it.
-}

import Bundle
import Json.Encode as Encode
import Library.Piece as Piece
import Library.Section as Section
import Ports
import Progress.Attempt as Attempt
import Score.Schedule as Schedule exposing (Click, ScheduledNote, ScheduledStep)
import Settings exposing (SoundOutput(..))


type Store
    = Pieces
    | Sections
    | Attempts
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
        , ( "sections", Encode.list Section.encode data.sections )
        , ( "attempts", Encode.list Attempt.encode data.attempts )
        , ( "settings", Settings.encode data.settings )
        ]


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


message : String -> List ( String, Encode.Value ) -> Cmd msg
message tag fields =
    Ports.send (Encode.object (( "tag", Encode.string tag ) :: fields))


encodeStore : Store -> Encode.Value
encodeStore store =
    Encode.string
        (case store of
            Pieces ->
                "pieces"

            Sections ->
                "sections"

            Attempts ->
                "attempts"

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
