//! The order in which messages waiting to be sent are released.

use std::collections::BTreeMap;

/// Messages waiting for their due time.
/// They are released earliest first, and messages due at the same time in the order they were added.
/// Times are in milliseconds since the Unix epoch, and the caller says what time it is.
pub struct SendQueue<Message> {
    /// Keyed by the due time in microseconds since the Unix epoch, then by the order of adding.
    waiting: BTreeMap<(u64, u64), Message>,
    added_count: u64,
}

impl<Message> SendQueue<Message> {
    pub fn new() -> Self {
        let waiting = BTreeMap::new();
        let added_count = 0;
        Self {
            waiting,
            added_count,
        }
    }

    pub fn add(&mut self, due_epoch_ms: f64, message: Message) {
        let due_epoch_micros = (due_epoch_ms * 1000.0) as u64;
        self.waiting
            .insert((due_epoch_micros, self.added_count), message);
        self.added_count += 1;
    }

    /// When the next message is due, or nothing when no message is waiting.
    pub fn next_due_epoch_ms(&self) -> Option<f64> {
        let (due_epoch_micros, _) = self.waiting.keys().next()?;
        Some(*due_epoch_micros as f64 / 1000.0)
    }

    /// Removes and returns the next message when its time has come.
    pub fn take_due(&mut self, now_epoch_ms: f64) -> Option<Message> {
        let is_due = self.next_due_epoch_ms()? <= now_epoch_ms;
        let (_, message) = is_due.then(|| self.waiting.pop_first())??;
        Some(message)
    }

    /// Removes the waiting messages for which `is_discarded` holds, without releasing them.
    pub fn discard(&mut self, is_discarded: impl Fn(&Message) -> bool) {
        self.waiting.retain(|_, message| !is_discarded(message));
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn queue(messages: &[(f64, &'static str)]) -> SendQueue<&'static str> {
        let mut queue = SendQueue::new();
        for (due_epoch_ms, message) in messages {
            queue.add(*due_epoch_ms, *message);
        }
        queue
    }

    fn take_all_due(queue: &mut SendQueue<&'static str>, now_epoch_ms: f64) -> Vec<&'static str> {
        std::iter::from_fn(|| queue.take_due(now_epoch_ms)).collect()
    }

    #[test]
    fn releases_messages_due_at_the_same_time_in_the_order_they_were_added() {
        let mut queue = queue(&[(100.0, "note off"), (100.0, "note on"), (100.0, "pedal")]);
        assert_eq!(
            take_all_due(&mut queue, 100.0),
            ["note off", "note on", "pedal"]
        );
    }

    #[test]
    fn releases_an_earlier_message_first_though_it_was_added_later() {
        let mut queue = queue(&[(200.0, "later"), (100.0, "earlier")]);
        assert_eq!(take_all_due(&mut queue, 200.0), ["earlier", "later"]);
    }

    #[test]
    fn releases_nothing_before_its_time() {
        assert_eq!(queue(&[(100.0, "note on")]).take_due(99.9), None);
    }

    #[test]
    fn releases_a_message_at_its_time() {
        assert_eq!(
            queue(&[(100.0, "note on")]).take_due(100.0),
            Some("note on")
        );
    }

    #[test]
    fn releases_a_message_after_its_time() {
        assert_eq!(
            queue(&[(100.0, "note on")]).take_due(250.0),
            Some("note on")
        );
    }

    #[test]
    fn keeps_back_the_messages_that_are_not_yet_due() {
        let mut queue = queue(&[(100.0, "due"), (300.0, "not due")]);
        assert_eq!(take_all_due(&mut queue, 200.0), ["due"]);
    }

    #[test]
    fn releases_each_message_once() {
        let mut queue = queue(&[(100.0, "note on")]);
        queue.take_due(100.0);
        assert_eq!(queue.take_due(100.0), None);
    }

    #[test]
    fn tells_when_the_earliest_message_is_due() {
        let queue = queue(&[(200.0, "later"), (100.5, "earlier")]);
        assert_eq!(queue.next_due_epoch_ms(), Some(100.5));
    }

    #[test]
    fn tells_of_no_due_time_when_nothing_is_waiting() {
        assert_eq!(queue(&[]).next_due_epoch_ms(), None);
    }

    #[test]
    fn never_releases_a_discarded_message() {
        let mut queue = queue(&[(100.0, "note on"), (100.0, "note off")]);
        queue.discard(|message| *message == "note on");
        assert_eq!(take_all_due(&mut queue, 100.0), ["note off"]);
    }
}
