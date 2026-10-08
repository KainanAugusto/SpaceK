import { z } from "zod";

const scalar = z.union([z.string(), z.array(z.string())]).optional()
  .transform((value) => (Array.isArray(value) ? value[0] : value)?.trim() || null)
  .catch(null);
const integer = z.string().regex(/^\d+$/).transform(Number)
  .pipe(z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)).nullable().catch(null);
const country = z.string().regex(/^(?:[a-z]{2}|\?\?)$/i)
  .transform((value) => value.toUpperCase()).nullable().catch(null);

export type RawSearchParams = Record<string, string | string[] | undefined>;

/** Validate edited URLs before they reach the API; malformed fields are ignored individually. */
export function readScalar(raw: RawSearchParams, key: string): string | null {
  return scalar.parse(raw[key]);
}

export function readInteger(raw: RawSearchParams, key: string): number | null {
  return integer.parse(readScalar(raw, key));
}

export function readCountry(raw: RawSearchParams): string | null {
  return country.parse(readScalar(raw, "countryCode"));
}
