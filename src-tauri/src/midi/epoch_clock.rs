//! Times in milliseconds since the Unix epoch, which is the clock the page and this side share.

use std::time::{Duration, SystemTime, UNIX_EPOCH};

pub fn now_epoch_ms() -> f64 {
    epoch_ms(SystemTime::now())
}

pub fn epoch_ms(time: SystemTime) -> f64 {
    let since_epoch = time.duration_since(UNIX_EPOCH).unwrap_or_default();
    since_epoch.as_secs_f64() * 1000.0
}

/// How long to wait from `now_epoch_ms` until `at_epoch_ms`: nothing when that time has passed.
pub fn delay_until(at_epoch_ms: f64, now_epoch_ms: f64) -> Duration {
    Duration::from_secs_f64(((at_epoch_ms - now_epoch_ms) / 1000.0).max(0.0))
}

#[cfg(test)]
mod tests {
    use super::*;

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
