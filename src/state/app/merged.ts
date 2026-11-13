/** Combines a tuple of object types into one, keeping each property's own type. */
export type Merged<Parts extends readonly unknown[]> = Parts extends readonly [
  infer First,
  ...infer Rest,
]
  ? First & Merged<Rest>
  : unknown;
