//! The connections to the MIDI outputs that have been sent to.

use std::collections::HashMap;

use midir::{MidiOutput, MidiOutputConnection};
use serde::Serialize;
use tauri::{AppHandle, Emitter};

use super::describe;
use super::output_message::OutputMessage;
use super::ports::CLIENT_NAME;
use super::send_scheduler::MessageSink;

const SEND_FAILED_EVENT: &str = "midi-send-failed";

/// Sends messages to MIDI outputs, connecting to each output the first time it is sent to.
/// It tells the page of each message that could not be sent.
pub struct Outputs {
    app: AppHandle,
    connections: HashMap<String, MidiOutputConnection>,
}

/// A message that could not be sent, as the page is told of it.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct SendFailure {
    output_id: String,
    reason: String,
}

impl Outputs {
    pub fn new(app: AppHandle) -> Self {
        let connections = HashMap::new();
        Self { app, connections }
    }

    fn try_send(&mut self, message: &OutputMessage) -> Result<(), String> {
        let id = &message.output_id;
        if !self.connections.contains_key(id) {
            self.connections.insert(id.clone(), connect_output(id)?);
        }
        let output = self.connections.get_mut(id);
        let output = output.ok_or("MIDI output was not connected")?;
        output.send(&message.bytes).map_err(describe)
    }
}

impl MessageSink for Outputs {
    fn send(&mut self, message: &OutputMessage) {
        if let Err(reason) = self.try_send(message) {
            let output_id = message.output_id.clone();
            let failure = SendFailure { output_id, reason };
            let _ = self.app.emit(SEND_FAILED_EVENT, failure);
        }
    }

    /// Drops the connections to other outputs, so that an output that returns is connected afresh.
    fn keep_only(&mut self, output_ids: &[String]) {
        self.connections.retain(|id, _| output_ids.contains(id));
    }
}

fn connect_output(id: &str) -> Result<MidiOutputConnection, String> {
    let output = MidiOutput::new(CLIENT_NAME).map_err(describe)?;
    let port = output
        .find_port_by_id(id)
        .ok_or(format!("MIDI output {id} is not connected"))?;
    output.connect(&port, "output").map_err(describe)
}
