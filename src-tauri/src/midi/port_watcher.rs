//! Tells the page when MIDI ports appear or disappear.

use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter};

use super::ports::{Ports, list_ports};
use super::send_scheduler::SendScheduler;

const PORTS_EVENT: &str = "midi-ports-changed";
const PORTS_POLL_INTERVAL: Duration = Duration::from_secs(1);

/// Checks the ports at an interval, since the MIDI library does not report changes itself.
/// A MIDI system that cannot be reached counts as having no ports.
pub fn watch_ports(app: AppHandle, scheduler: SendScheduler) {
    thread::spawn(move || {
        let mut known = list_ports().unwrap_or_default();
        loop {
            thread::sleep(PORTS_POLL_INTERVAL);
            let ports = list_ports().unwrap_or_default();
            if ports != known {
                scheduler.keep_only_outputs(output_ids(&ports));
                let _ = app.emit(PORTS_EVENT, ports.clone());
                known = ports;
            }
        }
    });
}

fn output_ids(ports: &Ports) -> Vec<String> {
    let outputs = ports.outputs.iter();
    outputs.map(|device| device.id.clone()).collect()
}
