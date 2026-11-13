const GESTURE_EVENTS = ["pointerdown", "touchend", "keydown"] as const;

/**
 * Lets the app's own sounds play on iOS and iPadOS, where an audio context stays silent unless it is
 * started during a tap or key press, and where the silent switch mutes web audio unless the page asks
 * for playback audio. Sounds an empty buffer on each gesture until the audio context is running.
 */
export function unlockAudioOnGesture(getContext: () => AudioContext) {
  preferPlaybackAudio();
  const unlock = () => {
    const context = getContext();
    playSilence(context);
    if (context.state === "running") removeListeners();
  };
  const removeListeners = () => {
    for (const type of GESTURE_EVENTS)
      document.removeEventListener(type, unlock, true);
  };
  for (const type of GESTURE_EVENTS)
    document.addEventListener(type, unlock, true);
}

function playSilence(context: AudioContext) {
  const source = context.createBufferSource();
  source.buffer = context.createBuffer(1, 1, context.sampleRate);
  source.connect(context.destination);
  source.start();
}

/** Asks Safari to treat the page's audio as playback, which the silent switch does not mute. */
function preferPlaybackAudio() {
  const session = (navigator as { audioSession?: { type: string } })
    .audioSession;
  if (session) session.type = "playback";
}
