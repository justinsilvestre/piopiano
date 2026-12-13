/**
 * A pairing of the audio clock, in seconds, with the page's `performance.now()` clock, in milliseconds,
 * for the sound reaching the speakers at that moment.
 */
export type OutputReading = { contextTime: number; performanceTime: number };

/** Computes when a sound scheduled at a time on the audio clock is heard, on the `performance.now()` clock. */
export function heardAtMs(audioSeconds: number, reading: OutputReading) {
  return reading.performanceTime + (audioSeconds - reading.contextTime) * 1000;
}

/**
 * Computes when to send a MIDI message for a time on the audio clock, on the `performance.now()` clock,
 * counting from the audio clock's current time with no allowance for the built-in sound's output latency.
 * A time already past gives `nowMs`, so the message goes out at once.
 */
export function sentAtMs(
  audioSeconds: number,
  contextTime: number,
  nowMs: number,
) {
  return nowMs + Math.max(0, audioSeconds - contextTime) * 1000;
}

/** Computes the time on the audio clock of the sound being heard at a moment on the `performance.now()` clock. */
export function heardAudioSeconds(reading: OutputReading, nowMs: number) {
  return reading.contextTime + (nowMs - reading.performanceTime) / 1000;
}

/**
 * Reads which sound is reaching the speakers now. Sound is heard some time after the audio clock reaches it,
 * because of buffering in the browser and the operating system.
 * Where the browser gives no output timestamp, this estimates from the latency the context reports.
 */
export function readOutput(context: AudioContext): OutputReading {
  const stamp = context.getOutputTimestamp?.();
  if (context.state === "running" && stamp?.performanceTime)
    return {
      contextTime: stamp.contextTime ?? 0,
      performanceTime: stamp.performanceTime,
    };
  const latency = context.outputLatency || context.baseLatency || 0;
  return {
    contextTime: context.currentTime - latency,
    performanceTime: performance.now(),
  };
}

/** Converts a time on the `performance.now()` clock to whole milliseconds since the Unix epoch. */
export function epochMs(performanceMs: number) {
  return Math.round(performance.timeOrigin + performanceMs);
}
