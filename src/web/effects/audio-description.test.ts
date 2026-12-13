import { describeAudioOutput } from "#web/effects/audio-description.ts";

const running = {
  state: "running",
  sampleRate: 48000,
  baseLatency: 0.01,
  outputLatency: 0.0425,
};

describe("describeAudioOutput", () => {
  it("gives the output latency in milliseconds", () => {
    expect(describeAudioOutput(running)).toContain("outputLatency = 42.5 ms");
  });

  it("says when the browser does not report the output latency", () => {
    expect(
      describeAudioOutput({ ...running, outputLatency: undefined }),
    ).toContain("outputLatency = (not reported)");
  });

  it("says when there is no audio context yet", () => {
    expect(describeAudioOutput(null)).toEqual(["(no audio context yet)"]);
  });
});
