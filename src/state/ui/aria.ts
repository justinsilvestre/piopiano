/** ARIA attributes for controls that switch something on and off, to spread into an element's props. */

function boolString(value: boolean): "true" | "false" {
  return value ? "true" : "false";
}

/** Marks a toggle button as on or off. */
export function pressed(on: boolean) {
  return { "aria-pressed": boolString(on) } as const;
}

/** Marks a button as having its menu or panel open or closed. */
export function expanded(open: boolean) {
  return { "aria-expanded": boolString(open) } as const;
}

/** Marks a choice in a menu as the chosen one or not. */
export function checked(on: boolean) {
  return { "aria-checked": boolString(on) } as const;
}
