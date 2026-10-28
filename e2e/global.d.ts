declare global {
  interface Window {
    piopiano: {
      noteOn(midi: number, velocity?: number): void;
      noteOff(midi: number): void;
    };
  }
}

export {};
