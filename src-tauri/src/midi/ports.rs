//! The MIDI ports of the operating system, as the page sees them.

use midir::{MidiInput, MidiOutput};
use serde::Serialize;

use super::describe;

/// The name other programs see for this app's MIDI connections.
pub const CLIENT_NAME: &str = "piopiano";

#[derive(Clone, Default, PartialEq, Serialize)]
pub struct Ports {
    pub inputs: Vec<Device>,
    pub outputs: Vec<Device>,
}

#[derive(Clone, PartialEq, Serialize)]
pub struct Device {
    pub id: String,
    pub name: String,
}

pub fn list_ports() -> Result<Ports, String> {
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
}
