//! Sends MIDI messages to outputs at the times asked for, from one thread, in a dependable order.

use std::sync::mpsc::{self, Receiver, RecvTimeoutError, Sender};
use std::thread;

use tauri::AppHandle;

use super::describe;
use super::epoch_clock::{delay_until, now_epoch_ms};
use super::output_message::OutputMessage;
use super::outputs::Outputs;
use super::send_queue::SendQueue;

/// Takes the messages to send. The thread that sends them stops when every copy of this is dropped.
#[derive(Clone)]
pub struct SendScheduler {
    requests: Sender<Request>,
}

/// Where the scheduler sends the messages whose time has come.
pub trait MessageSink {
    fn send(&mut self, message: &OutputMessage);
    /// Forgets what is held for the outputs that are not listed.
    fn keep_only(&mut self, output_ids: &[String]);
}

enum Request {
    Send(OutputMessage, Option<f64>),
    KeepOnlyOutputs(Vec<String>),
}

impl SendScheduler {
    /// Starts sending to the MIDI outputs, and telling the page of the sends that fail.
    pub fn start(app: AppHandle) -> Self {
        // The connections are made inside the thread and stay there, as not every MIDI system lets them move between threads.
        Self::start_with(move || Outputs::new(app))
    }

    fn start_with<Sink: MessageSink>(open_sink: impl FnOnce() -> Sink + Send + 'static) -> Self {
        let (requests, received) = mpsc::channel();
        thread::spawn(move || send_when_due(received, open_sink()));
        Self { requests }
    }

    /// Sends a message at the given time in milliseconds since the Unix epoch, or at once without a time.
    /// Messages for the same time are sent in the order of these calls, and a message without a time comes after those already due.
    /// An "all notes off" message to be sent at once also withdraws the messages still waiting for its channel,
    /// so that no note starts after it.
    pub fn send(&self, message: OutputMessage, at_epoch_ms: Option<f64>) -> Result<(), String> {
        self.request(Request::Send(message, at_epoch_ms))
    }

    /// Drops the connections to the outputs that are not listed.
    pub fn keep_only_outputs(&self, output_ids: Vec<String>) {
        let _ = self.request(Request::KeepOnlyOutputs(output_ids));
    }

    fn request(&self, request: Request) -> Result<(), String> {
        self.requests.send(request).map_err(describe)
    }
}

fn send_when_due(requests: Receiver<Request>, mut sink: impl MessageSink) {
    let mut queue = SendQueue::new();
    loop {
        match next_request(&requests, &queue) {
            Ok(Request::Send(message, at_epoch_ms)) => enqueue(&mut queue, message, at_epoch_ms),
            Ok(Request::KeepOnlyOutputs(output_ids)) => sink.keep_only(&output_ids),
            Err(RecvTimeoutError::Timeout) => {}
            Err(RecvTimeoutError::Disconnected) => return,
        }
        while let Some(message) = queue.take_due(now_epoch_ms()) {
            sink.send(&message);
        }
    }
}

/// Waits for a request until the next message is due.
fn next_request(
    requests: &Receiver<Request>,
    queue: &SendQueue<OutputMessage>,
) -> Result<Request, RecvTimeoutError> {
    match queue.next_due_epoch_ms() {
        Some(due_epoch_ms) => requests.recv_timeout(delay_until(due_epoch_ms, now_epoch_ms())),
        None => requests.recv().map_err(|_| RecvTimeoutError::Disconnected),
    }
}

fn enqueue(queue: &mut SendQueue<OutputMessage>, message: OutputMessage, at_epoch_ms: Option<f64>) {
    let now_epoch_ms = now_epoch_ms();
    let due_epoch_ms = at_epoch_ms.unwrap_or(now_epoch_ms);
    if due_epoch_ms <= now_epoch_ms && message.is_all_notes_off() {
        queue.discard(|waiting| message.shares_channel_with(waiting));
    }
    queue.add(due_epoch_ms, message);
}

#[cfg(test)]
#[path = "send_scheduler_tests.rs"]
mod tests;
