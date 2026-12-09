use std::sync::mpsc::{self, Receiver, Sender};
use std::time::Duration;

use super::*;

/// Longer than any time a test asks a message to wait.
const PATIENCE: Duration = Duration::from_secs(2);

#[derive(Debug, PartialEq)]
enum Handled {
    Sent(Vec<u8>),
    Kept(Vec<String>),
}

/// A stand-in for the MIDI outputs, which reports what the scheduler does with it.
struct ReportingSink(Sender<Handled>);

impl MessageSink for ReportingSink {
    fn send(&mut self, message: &OutputMessage) {
        let _ = self.0.send(Handled::Sent(message.bytes.clone()));
    }

    fn keep_only(&mut self, output_ids: &[String]) {
        let _ = self.0.send(Handled::Kept(output_ids.to_vec()));
    }
}

fn start_scheduler() -> (SendScheduler, Receiver<Handled>) {
    let (reports, handled) = mpsc::channel();
    let scheduler = SendScheduler::start_with(move || ReportingSink(reports));
    (scheduler, handled)
}

fn message(bytes: &[u8]) -> OutputMessage {
    OutputMessage {
        output_id: "synth".into(),
        bytes: bytes.to_vec(),
    }
}

/// Collects what the scheduler handles until nothing has come for longer than any test asks a message to wait.
fn handled_in_order(handled: &Receiver<Handled>) -> Vec<Handled> {
    std::iter::from_fn(|| handled.recv_timeout(PATIENCE / 2).ok()).collect()
}

const NOTE_ON: [u8; 3] = [0x90, 60, 80];
const NOTE_OFF: [u8; 3] = [0x80, 60, 0];
const ALL_NOTES_OFF: [u8; 3] = [0xb0, 123, 0];

#[test]
fn sends_a_message_without_a_time_at_once() {
    let (scheduler, handled) = start_scheduler();
    scheduler.send(message(&NOTE_ON), None).unwrap();
    assert_eq!(
        handled.recv_timeout(PATIENCE),
        Ok(Handled::Sent(NOTE_ON.into()))
    );
}

#[test]
fn sends_a_message_whose_time_has_passed() {
    let (scheduler, handled) = start_scheduler();
    let past = now_epoch_ms() - 1000.0;
    scheduler.send(message(&NOTE_ON), Some(past)).unwrap();
    assert_eq!(
        handled.recv_timeout(PATIENCE),
        Ok(Handled::Sent(NOTE_ON.into()))
    );
}

#[test]
fn holds_a_message_back_until_its_time() {
    let (scheduler, handled) = start_scheduler();
    let due_epoch_ms = now_epoch_ms() + 200.0;
    scheduler
        .send(message(&NOTE_ON), Some(due_epoch_ms))
        .unwrap();
    handled.recv_timeout(PATIENCE).unwrap();
    assert!(now_epoch_ms() >= due_epoch_ms);
}

#[test]
fn sends_messages_for_the_same_time_in_the_order_requested() {
    let (scheduler, handled) = start_scheduler();
    let soon = Some(now_epoch_ms() + 100.0);
    scheduler.send(message(&NOTE_OFF), soon).unwrap();
    scheduler.send(message(&NOTE_ON), soon).unwrap();
    assert_eq!(
        handled_in_order(&handled),
        [
            Handled::Sent(NOTE_OFF.into()),
            Handled::Sent(NOTE_ON.into())
        ]
    );
}

#[test]
fn sends_an_earlier_message_first_though_it_was_requested_later() {
    let (scheduler, handled) = start_scheduler();
    let now = now_epoch_ms();
    scheduler
        .send(message(&NOTE_OFF), Some(now + 300.0))
        .unwrap();
    scheduler
        .send(message(&NOTE_ON), Some(now + 100.0))
        .unwrap();
    assert_eq!(
        handled.recv_timeout(PATIENCE),
        Ok(Handled::Sent(NOTE_ON.into()))
    );
}

#[test]
fn withdraws_the_waiting_notes_of_a_channel_when_all_its_notes_are_turned_off_at_once() {
    let (scheduler, handled) = start_scheduler();
    let soon = Some(now_epoch_ms() + 200.0);
    scheduler.send(message(&NOTE_ON), soon).unwrap();
    scheduler.send(message(&ALL_NOTES_OFF), None).unwrap();
    assert_eq!(
        handled_in_order(&handled),
        [Handled::Sent(ALL_NOTES_OFF.into())]
    );
}

#[test]
fn keeps_the_waiting_notes_of_another_channel_when_all_notes_of_one_are_turned_off() {
    let (scheduler, handled) = start_scheduler();
    let soon = Some(now_epoch_ms() + 200.0);
    scheduler.send(message(&[0x91, 60, 80]), soon).unwrap();
    scheduler.send(message(&ALL_NOTES_OFF), None).unwrap();
    assert_eq!(handled_in_order(&handled).len(), 2);
}

#[test]
fn keeps_the_waiting_notes_when_all_notes_are_to_be_turned_off_later() {
    let (scheduler, handled) = start_scheduler();
    let now = now_epoch_ms();
    scheduler
        .send(message(&NOTE_ON), Some(now + 200.0))
        .unwrap();
    scheduler
        .send(message(&ALL_NOTES_OFF), Some(now + 100.0))
        .unwrap();
    assert_eq!(handled_in_order(&handled).len(), 2);
}

#[test]
fn passes_on_which_outputs_to_keep() {
    let (scheduler, handled) = start_scheduler();
    scheduler.keep_only_outputs(vec!["synth".into()]);
    assert_eq!(
        handled.recv_timeout(PATIENCE),
        Ok(Handled::Kept(vec!["synth".into()]))
    );
}
