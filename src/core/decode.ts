/**
 * JSON decoders that work like Elm's `Json.Decode`: a decoder checks an untrusted value and either gives
 * a typed value or explains what was wrong with it.
 */
import { err, ok, type Result } from "#core/result.ts";

export type Decoder<T> = (value: unknown) => Result<string, T>;

/** The type a decoder produces. */
export type Decoded<D> = D extends Decoder<infer T> ? T : never;

export function decodeValue<T>(
  decoder: Decoder<T>,
  value: unknown,
): Result<string, T> {
  return decoder(value);
}

export function decodeString<T>(
  decoder: Decoder<T>,
  text: string,
): Result<string, T> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return err(`This is not valid JSON: ${String(error)}`);
  }
  return decoder(value);
}

const show = (value: unknown) =>
  JSON.stringify(value)?.slice(0, 200) ?? String(value);
const expecting = (what: string, value: unknown) =>
  err(`Expecting ${what} but got ${show(value)}`);

export const string: Decoder<string> = (value) =>
  typeof value === "string" ? ok(value) : expecting("a STRING", value);

export const int: Decoder<number> = (value) =>
  typeof value === "number" && Number.isInteger(value)
    ? ok(value)
    : expecting("an INT", value);

export const float: Decoder<number> = (value) =>
  typeof value === "number" ? ok(value) : expecting("a FLOAT", value);

export const bool: Decoder<boolean> = (value) =>
  typeof value === "boolean" ? ok(value) : expecting("a BOOL", value);

/** Accepts any value as it is, like Elm's `Decode.value`. */
export const value: Decoder<unknown> = (input) => ok(input);

/** Accepts `null` only, giving the fallback. */
export function null_<T>(fallback: T): Decoder<T> {
  return (input) => (input === null ? ok(fallback) : expecting("null", input));
}

export function succeed<T>(result: T): Decoder<T> {
  return () => ok(result);
}

export function fail<T = never>(message: string): Decoder<T> {
  return () => err(message);
}

export function list<T>(item: Decoder<T>): Decoder<T[]> {
  return (input) => {
    if (!Array.isArray(input)) return expecting("a LIST", input);
    const items: T[] = [];
    for (const [index, element] of input.entries()) {
      const result = item(element);
      if (!result.ok) return err(`At index ${index}: ${result.error}`);
      items.push(result.value);
    }
    return ok(items);
  };
}

/** Decodes an object's values into a map from its keys, like Elm's `Decode.dict`. */
export function dict<T>(item: Decoder<T>): Decoder<Map<string, T>> {
  return map(
    (pairs: [string, T][]) => new Map<string, T>(pairs),
    keyValuePairs(item),
  );
}

export function keyValuePairs<T>(item: Decoder<T>): Decoder<[string, T][]> {
  return (input) => {
    if (typeof input !== "object" || input === null || Array.isArray(input))
      return expecting("an OBJECT", input);
    const pairs: [string, T][] = [];
    for (const [key, element] of Object.entries(input)) {
      const result = item(element);
      if (!result.ok) return err(`At field "${key}": ${result.error}`);
      pairs.push([key, result.value]);
    }
    return ok(pairs);
  };
}

export function field<T>(name: string, item: Decoder<T>): Decoder<T> {
  return (input) => {
    if (typeof input !== "object" || input === null || !(name in input))
      return expecting(`an OBJECT with a field named \`${name}\``, input);
    const result = item((input as Record<string, unknown>)[name]);
    return result.ok ? result : err(`At field "${name}": ${result.error}`);
  };
}

export function at<T>(path: readonly string[], item: Decoder<T>): Decoder<T> {
  return path.reduceRight<Decoder<unknown>>(
    (inner, name) => field(name, inner),
    item,
  ) as Decoder<T>;
}

export function index<T>(position: number, item: Decoder<T>): Decoder<T> {
  return (input) => {
    if (!Array.isArray(input) || position >= input.length)
      return expecting(
        `a LONGER array, with an element at index ${position}`,
        input,
      );
    const result = item(input[position]);
    return result.ok ? result : err(`At index ${position}: ${result.error}`);
  };
}

/** Gives `undefined` instead of failing, like Elm's `Decode.maybe`. */
export function maybe<T>(item: Decoder<T>): Decoder<T | undefined> {
  return (input) => {
    const result = item(input);
    return result.ok ? result : ok(undefined);
  };
}

/** Gives `undefined` for `null`, like Elm's `Decode.nullable`. */
export function nullable<T>(item: Decoder<T>): Decoder<T | undefined> {
  return (input) => (input === null ? ok(undefined) : item(input));
}

/** Tries each decoder in turn and gives the first success, like Elm's `Decode.oneOf`. */
export function oneOf<T>(decoders: readonly Decoder<T>[]): Decoder<T> {
  return (input) => {
    const errors: string[] = [];
    for (const decoder of decoders) {
      const result = decoder(input);
      if (result.ok) return result;
      errors.push(result.error);
    }
    return err(`None of these worked: ${errors.join("; ")}`);
  };
}

export function map<A, B>(
  change: (a: A) => B,
  decoder: Decoder<A>,
): Decoder<B> {
  return (input) => {
    const result = decoder(input);
    return result.ok ? ok(change(result.value)) : result;
  };
}

export function andThen<A, B>(
  next: (a: A) => Decoder<B>,
  decoder: Decoder<A>,
): Decoder<B> {
  return (input) => {
    const result = decoder(input);
    return result.ok ? next(result.value)(input) : result;
  };
}

/** Defers building a decoder, for decoders of recursive structures. */
export function lazy<T>(build: () => Decoder<T>): Decoder<T> {
  return (input) => build()(input);
}

/**
 * Decodes one value with several decoders and gathers their results under the same keys,
 * standing in for Elm's `Decode.map2` to `Decode.map8` with a record constructor.
 */
export function combine<T extends Record<string, unknown>>(
  decoders: { readonly [K in keyof T]: Decoder<T[K]> },
): Decoder<T> {
  return (input) => {
    const combined: Record<string, unknown> = {};
    for (const key of Object.keys(decoders)) {
      const result = (decoders as Record<string, Decoder<unknown>>)[key]?.(
        input,
      );
      if (!result?.ok) return result ?? err(`No decoder for ${key}`);
      combined[key] = result.value;
    }
    return ok(combined as T);
  };
}
