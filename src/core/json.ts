/** A value that can be written as JSON, as Elm's `Json.Encode.Value` is. */
export type Json =
  | null
  | boolean
  | number
  | string
  | readonly Json[]
  | { readonly [key: string]: Json };
