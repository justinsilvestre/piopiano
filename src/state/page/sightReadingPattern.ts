export const recentOutcomeCount = 5;

export function shareClass(share: number): string {
  if (share >= 0.9) return "share-good";
  if (share >= 0.7) return "share-fair";
  return "share-poor";
}
