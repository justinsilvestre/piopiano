//! MIDI for the page, through the operating system's MIDI system.
//! The page lists the ports, chooses the input to listen to, and sends messages to outputs.

use std::collections::HashMap;
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use midir::{MidiInput, MidiInputConnection, MidiOutput, MidiOutputConnection};
use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

/// The name other programs see for this app's MIDI connections.
const CLIENT_NAME: &str = "piopiano";
const MESSAGE_EVENT: &str = "midi-message";
const PORTS_EVENT: &str = "midi-ports-changed";
const PORTS_POLL_INTERVAL: Duration = Duration::from_secs(1);

/// The connection to the input being listened to, and to each output that has been sent to.
#[derive(Default)]
struct Connections {
    input: Mutex<Option<MidiInputConnection<()>>>,
    outputs: Mutex<HashMap<String, MidiOutputConnection>>,
}

#[derive(Clone, PartialEq, Serialize)]
struct Device {
    id: String,
    name: String,
}

#[derive(Clone, Default, PartialEq, Serialize)]
struct Ports {
    inputs: Vec<Device>,
    outputs: Vec<Device>,
}

/// A message from the input, with its arrival time in milliseconds since the Unix epoch.
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct Message {
    bytes: Vec<u8>,
    at_epoch_ms: f64,
}

/// Adds the MIDI commands to the app, and starts telling the page when ports appear or disappear.
pub fn register(builder: tauri::Builder<tauri::Wry>) -> tauri::Builder<tauri::Wry> {
    builder
        .manage(Connections::default())
        .invoke_handler(tauri::generate_handler![
            midi_ports,
            midi_select_input,
            midi_send
        ])
        .setup(|app| {
            watch_ports(app.handle().clone());
            Ok(())
        })
}

#[tauri::command]
fn midi_ports() -> Result<Ports, String> {
    let input = MidiInput::new(CLIENT_NAME).map_err(describe)?;
    let output = MidiOutput::new(CLIENT_NAME).map_err(describe)?;
    let inputs = input
        .ports()
        .into_iter()
        .map(|port| (port.id(), input.port_name(&port).ok()));
    let outputs = output
        .ports()
        .into_iter()
        .map(|port| (port.id(), output.port_name(&port).ok()));
    Ok(Ports {
        inputs: devices(inputs.collect()),
        outputs: devices(outputs.collect()),
    })
}

/// Listens to the input with the given id, or to none. Only one input is listened to at a time.
#[tauri::command]
fn midi_select_input(
    app: AppHandle,
    connections: State<Connections>,
    id: Option<String>,
) -> Result<(), String> {
    let mut input = connections.input.lock().map_err(describe)?;
    *input = None;
    if let Some(id) = id {
        *input = Some(connect_input(app, &id)?);
    }
    Ok(())
}

/// Sends a message to an output, now or at a time given in milliseconds since the Unix epoch.
#[tauri::command]
fn midi_send(
    app: AppHandle,
    output_id: String,
    bytes: Vec<u8>,
    at_epoch_ms: Option<f64>,
) -> Result<(), String> {
    let delay = at_epoch_ms.map(|at| delay_until(at, epoch_ms(SystemTime::now())));
    match delay.filter(|delay| !delay.is_zero()) {
        None => send_now(&app, &output_id, &bytes),
        Some(delay) => {
            thread::spawn(move || {
                thread::sleep(delay);
                let _ = send_now(&app, &output_id, &bytes);
            });
            Ok(())
        }
    }
}

fn connect_input(app: AppHandle, id: &str) -> Result<MidiInputConnection<()>, String> {
    let input = MidiInput::new(CLIENT_NAME).map_err(describe)?;
    let port = input
        .find_port_by_id(id)
        .ok_or(format!("MIDI input {id} is not connected"))?;
    let forward = move |_, bytes: &[u8], _: &mut ()| {
        let at_epoch_ms = epoch_ms(SystemTime::now());
        let _ = app.emit(
            MESSAGE_EVENT,
            Message {
                bytes: bytes.to_vec(),
                at_epoch_ms,
            },
        );
    };
    input.connect(&port, "input", forward, ()).map_err(describe)
}

fn send_now(app: &AppHandle, output_id: &str, bytes: &[u8]) -> Result<(), String> {
    let connections = app.state::<Connections>();
    let mut outputs = connections.outputs.lock().map_err(describe)?;
    if !outputs.contains_key(output_id) {
        outputs.insert(output_id.to_string(), connect_output(output_id)?);
    }
    let output = outputs
        .get_mut(output_id)
        .ok_or("MIDI output was not connected")?;
    output.send(bytes).map_err(describe)
}

fn connect_output(id: &str) -> Result<MidiOutputConnection, String> {
    let output = MidiOutput::new(CLIENT_NAME).map_err(describe)?;
    let port = output
        .find_port_by_id(id)
        .ok_or(format!("MIDI output {id} is not connected"))?;
    output.connect(&port, "output").map_err(describe)
}

/// Checks the ports at an interval, since the MIDI library does not report changes itself.
/// A MIDI system that cannot be reached counts as having no ports.
fn watch_ports(app: AppHandle) {
    thread::spawn(move || {
        let mut known = midi_ports().unwrap_or_default();
        loop {
            thread::sleep(PORTS_POLL_INTERVAL);
            let ports = midi_ports().unwrap_or_default();
            if ports != known {
                forget_missing_outputs(&app, &ports);
                let _ = app.emit(PORTS_EVENT, ports.clone());
                known = ports;
            }
        }
    });
}

/// Drops the connections to outputs that are gone, so that a returning output is connected afresh.
fn forget_missing_outputs(app: &AppHandle, ports: &Ports) {
    if let Ok(mut outputs) = app.state::<Connections>().outputs.lock() {
        outputs.retain(|id, _| ports.outputs.iter().any(|device| &device.id == id));
    }
}

/// Lists the ports that could be named, without the ones this app opened itself.
fn devices(ports: Vec<(String, Option<String>)>) -> Vec<Device> {
    let named = ports
        .into_iter()
        .filter_map(|(id, name)| Some(Device { id, name: name? }));
    named.filter(|device| !is_own_port(&device.name)).collect()
}

/// ALSA lists this app's own connections among the ports, named after the client.
fn is_own_port(name: &str) -> bool {
    name.starts_with(&format!("{CLIENT_NAME}:"))
}

fn epoch_ms(time: SystemTime) -> f64 {
    let since_epoch = time.duration_since(UNIX_EPOCH).unwrap_or_default();
    since_epoch.as_secs_f64() * 1000.0
}

/// How long to wait from `now_epoch_ms` until `at_epoch_ms`: nothing when that time has passed.
fn delay_until(at_epoch_ms: f64, now_epoch_ms: f64) -> Duration {
    Duration::from_secs_f64(((at_epoch_ms - now_epoch_ms) / 1000.0).max(0.0))
}

fn describe(error: impl std::fmt::Display) -> String {
    error.to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn port(id: &str, name: Option<&str>) -> (String, Option<String>) {
        (id.to_string(), name.map(str::to_string))
    }

    #[test]
    fn devices_keeps_the_id_and_name_of_a_port() {
        let listed = devices(vec![port("20:0", Some("Piano:Piano MIDI 1 20:0"))]);
        assert!(
            listed
                == vec![Device {
                    id: "20:0".into(),
                    name: "Piano:Piano MIDI 1 20:0".into()
                }]
        );
    }

    #[test]
    fn devices_leaves_out_the_ports_this_app_opened() {
        assert!(devices(vec![port("129:0", Some("piopiano:input 129:0"))]).is_empty());
    }

    #[test]
    fn devices_leaves_out_a_port_without_a_name() {
        assert!(devices(vec![port("20:0", None)]).is_empty());
    }

    #[test]
    fn epoch_ms_counts_milliseconds_since_the_unix_epoch() {
        assert_eq!(epoch_ms(UNIX_EPOCH + Duration::from_millis(1500)), 1500.0);
    }

    #[test]
    fn delay_until_is_the_time_left() {
        assert_eq!(delay_until(2500.0, 2000.0), Duration::from_millis(500));
    }

    #[test]
    fn delay_until_is_nothing_for_a_time_that_has_passed() {
        assert_eq!(delay_until(1000.0, 2000.0), Duration::ZERO);
    }
}
