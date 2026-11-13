/** Checks untrusted values against Zod schemas, giving a `Result` instead of throwing. */
import { z } from "zod";
import { err, ok, type Result } from "#core/result.ts";

export function parse<T>(
  schema: z.ZodType<T>,
  value: unknown,
): Result<string, T> {
  const result = schema.safeParse(value);
  return result.success ? ok(result.data) : err(z.prettifyError(result.error));
}

/** Parses JSON text, then checks the value it holds. */
export function parseJson<T>(
  schema: z.ZodType<T>,
  text: string,
): Result<string, T> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return err(`This is not valid JSON: ${String(error)}`);
  }
  return parse(schema, value);
}

/**
 * Reads a missing field as `undefined`, but fails on a field that is present and does not fit the schema.
 * The parsed object keeps the field, holding `undefined`.
 */
export function missingAsUndefined<T>(
  schema: z.ZodType<T>,
): z.ZodType<T | undefined> {
  // Zod leaves a missing field out of the parsed object unless its schema has a default.
  return schema.default(undefined as never);
}

/** Reads a value that is missing or does not fit the schema as `undefined`. */
export function maybe<T>(schema: z.ZodType<T>) {
  return missingAsUndefined(schema).catch(undefined);
}

/** Accepts `null` as well, reading it as `undefined`. */
export function nullable<T>(schema: z.ZodType<T>) {
  return schema
    .nullable()
    .transform((value) => (value === null ? undefined : value));
}

/** Accepts only the strings the table names, each read as the value the table gives it. */
export function lookup<const T extends Readonly<Record<string, unknown>>>(
  table: T,
) {
  const names = Object.keys(table) as [keyof T & string];
  return z.enum(names).transform((name) => table[name]);
}

/** Accepts the strings `read` understands, giving what it reads them as. */
export function readString<T>(
  read: (text: string) => T | undefined,
  description: string,
) {
  return z.string().transform((text, context) => {
    const value = read(text);
    if (value !== undefined) return value;
    context.addIssue({
      code: "custom",
      message: `Unknown ${description}: ${text}`,
    });
    return z.NEVER;
  });
}

/**
 * Accepts any number, including `NaN` and the infinities, which `z.number()` rejects.
 * Records stored with such a value must keep reading as they did.
 */
export const float = z.custom<number>((value) => typeof value === "number", {
  error: "Expected a number",
});
