/**
 * The value kept under the key, or else the one worked out and kept now. Only the values most recently asked for are kept, up to the number given,
 * so that a cache of values worked out for each place in a long piece stays small as the user moves through it.
 */
export function keptRecently<K, V>(
  values: Map<K, V>,
  key: K,
  most: number,
  workOut: () => V,
): V {
  const isKnown = values.has(key);
  const value = isKnown ? (values.get(key) as V) : workOut();
  values.delete(key);
  values.set(key, value);
  for (const oldest of values.keys()) {
    if (values.size <= most) break;
    values.delete(oldest);
  }
  return value;
}
