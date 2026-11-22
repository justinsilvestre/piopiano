/** The value a getter gives, or undefined when it throws. Guards calls into parts of libraries that are not documented. */
export function safely<T>(get: () => T): T | undefined {
  try {
    return get();
  } catch {
    return undefined;
  }
}
