//! A MIDI message on its way to an output.

const CONTROL_CHANGE: u8 = 0xb0;
const ALL_NOTES_OFF_CONTROLLER: u8 = 123;

#[derive(Clone, Debug, PartialEq)]
pub struct OutputMessage {
    pub output_id: String,
    pub bytes: Vec<u8>,
}

impl OutputMessage {
    /// Whether this is the "all notes off" message, which tells an instrument to release every note of a channel.
    pub fn is_all_notes_off(&self) -> bool {
        let is_control_change = self.status() & 0xf0 == CONTROL_CHANGE;
        is_control_change && self.bytes.get(1) == Some(&ALL_NOTES_OFF_CONTROLLER)
    }

    /// Whether `other` is for the same channel of the same output as this message.
    pub fn shares_channel_with(&self, other: &OutputMessage) -> bool {
        let is_same_output = self.output_id == other.output_id;
        is_same_output && self.channel().is_some() && self.channel() == other.channel()
    }

    fn status(&self) -> u8 {
        self.bytes.first().copied().unwrap_or(0)
    }

    /// The channel the message is for, or nothing for a message to the whole instrument.
    fn channel(&self) -> Option<u8> {
        let status = self.status();
        (0x80..0xf0).contains(&status).then_some(status & 0x0f)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn message(output_id: &str, bytes: &[u8]) -> OutputMessage {
        OutputMessage {
            output_id: output_id.into(),
            bytes: bytes.to_vec(),
        }
    }

    #[test]
    fn is_all_notes_off_holds_for_controller_123() {
        assert!(message("synth", &[0xb0, 123, 0]).is_all_notes_off());
    }

    #[test]
    fn is_all_notes_off_holds_on_any_channel() {
        assert!(message("synth", &[0xb5, 123, 0]).is_all_notes_off());
    }

    #[test]
    fn is_all_notes_off_fails_for_another_controller() {
        assert!(!message("synth", &[0xb0, 64, 0]).is_all_notes_off());
    }

    #[test]
    fn is_all_notes_off_fails_for_a_note() {
        assert!(!message("synth", &[0x90, 123, 0]).is_all_notes_off());
    }

    #[test]
    fn is_all_notes_off_fails_for_a_message_without_bytes() {
        assert!(!message("synth", &[]).is_all_notes_off());
    }

    #[test]
    fn shares_channel_with_a_message_for_the_same_output_and_channel() {
        let all_off = message("synth", &[0xb1, 123, 0]);
        assert!(all_off.shares_channel_with(&message("synth", &[0x91, 60, 80])));
    }

    #[test]
    fn shares_no_channel_with_a_message_for_another_channel() {
        let all_off = message("synth", &[0xb1, 123, 0]);
        assert!(!all_off.shares_channel_with(&message("synth", &[0x92, 60, 80])));
    }

    #[test]
    fn shares_no_channel_with_a_message_for_another_output() {
        let all_off = message("synth", &[0xb1, 123, 0]);
        assert!(!all_off.shares_channel_with(&message("piano", &[0x91, 60, 80])));
    }

    #[test]
    fn shares_no_channel_with_a_message_for_the_whole_output() {
        let all_off = message("synth", &[0xb1, 123, 0]);
        assert!(!all_off.shares_channel_with(&message("synth", &[0xf1, 0])));
    }
}
