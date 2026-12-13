/** The parts of an audio context that tell how late its sound is heard. Some browsers do not report `outputLatency`. */
type AudioOutput = Readonly<{
  state: string;
  sampleRate: number;
  baseLatency: number | undefined;
  outputLatency: number | undefined;
}>;

/** Describes an audio context's state and latencies as lines of `field = value`, for a feedback report. */
export function describeAudioOutput(context: AudioOutput | null): string[] {
  if (context === null) return ["(no audio context yet)"];
  return [
    `state = ${context.state}`,
    `sampleRate = ${context.sampleRate} Hz`,
    `baseLatency = ${milliseconds(context.baseLatency)}`,
    `outputLatency = ${milliseconds(context.outputLatency)}`,
  ];
}

function milliseconds(seconds: number | undefined): string {
  return seconds === undefined
    ? "(not reported)"
    : `${(seconds * 1000).toFixed(1)} ms`;
}
