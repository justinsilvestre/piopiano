/** How a pattern, scale, or arpeggio stands, shown as a small symbol followed by a label. */

/** `Well` is for what is read well or played well. `NotAvailable` is for what cannot be practiced yet. */
export type Mark = "ComingUp" | "WorkedOn" | "Well" | "NotAvailable";

export function className(mark: Mark): string {
  switch (mark) {
    case "ComingUp":
      return "standing-coming-up";
    case "WorkedOn":
      return "standing-worked-on";
    case "Well":
      return "standing-well";
    case "NotAvailable":
      return "standing-not-available";
  }
}
