export function startLabel(doneCount: number): string {
  return doneCount === 0 ? "Start" : "Continue";
}
