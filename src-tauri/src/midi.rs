//! MIDI for the page, through the operating system's MIDI system.
//! The page lists the ports, chooses the input to listen to, and sends messages to outputs.

mod epoch_clock;
mod input;
mod output_message;
mod outputs;
mod port_watcher;
mod ports;
mod send_queue;
mod send_scheduler;

use tauri::{AppHandle, Manager, State};

use input::ListenedInput;
use output_message::OutputMessage;
use ports::Ports;
use send_scheduler::SendScheduler;

/// Adds the MIDI commands to the app, and starts telling the page when ports appear or disappear.
pub fn register(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
    builder
        .manage(ListenedInput::default())
        .invoke_handler(tauri::generate_handler![
            midi_ports,
            midi_select_input,
            midi_send
        ])
        .setup(|app| {
            let scheduler = SendScheduler::start(app.handle().clone());
            port_watcher::watch_ports(app.handle().clone(), scheduler.clone());
            app.manage(scheduler);
            Ok(())
        })
}

#[tauri::command]
fn midi_ports() -> Result<Ports, String> {
    ports::list_ports()
}

/// Listens to the input with the given id, or to none. Only one input is listened to at a time.
#[tauri::command]
fn midi_select_input(
    app: AppHandle,
    input: State<ListenedInput>,
    id: Option<String>,
) -> Result<(), String> {
    input.select(app, id)
}

/// Sends a message to an output, now or at a time given in milliseconds since the Unix epoch.
/// Messages for the same time are sent in the order they were requested.
/// A send that fails is reported to the page in a `midi-send-failed` event.
#[tauri::command]
fn midi_send(
    scheduler: State<SendScheduler>,
    output_id: String,
    bytes: Vec<u8>,
    at_epoch_ms: Option<f64>,
) -> Result<(), String> {
    scheduler.send(OutputMessage { output_id, bytes }, at_epoch_ms)
}

fn describe(error: impl std::fmt::Display) -> String {
    error.to_string()
}
