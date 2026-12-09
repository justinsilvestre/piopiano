//! The connection to the MIDI input being listened to, whose messages go to the page.

use std::sync::Mutex;

use midir::{MidiInput, MidiInputConnection};
use serde::Serialize;
use tauri::{AppHandle, Emitter};

use super::describe;
use super::epoch_clock::now_epoch_ms;
use super::ports::CLIENT_NAME;

const MESSAGE_EVENT: &str = "midi-message";

/// The connection to the one input being listened to, if any.
#[derive(Default)]
pub struct ListenedInput(Mutex<Option<MidiInputConnection<()>>>);

impl ListenedInput {
    /// Stops listening to the current input, then listens to the one with the given id, if any.
    pub fn select(&self, app: AppHandle, id: Option<String>) -> Result<(), String> {
        let mut connection = self.0.lock().map_err(describe)?;
        *connection = None;
        if let Some(id) = id {
            *connection = Some(connect_input(app, &id)?);
        }
        Ok(())
    }
}

/// A message from the input, with its arrival time in milliseconds since the Unix epoch.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Message {
    bytes: Vec<u8>,
    at_epoch_ms: f64,
}

fn connect_input(app: AppHandle, id: &str) -> Result<MidiInputConnection<()>, String> {
    let input = MidiInput::new(CLIENT_NAME).map_err(describe)?;
    let port = input
        .find_port_by_id(id)
        .ok_or(format!("MIDI input {id} is not connected"))?;
    let forward = move |_, bytes: &[u8], _: &mut ()| {
        let message = Message {
            bytes: bytes.to_vec(),
            at_epoch_ms: now_epoch_ms(),
        };
        let _ = app.emit(MESSAGE_EVENT, message);
    };
    input.connect(&port, "input", forward, ()).map_err(describe)
}
