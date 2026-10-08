/**
 * Nome de país a partir do código ISO. A API manda **código**, nunca nome
 * traduzido (docs/04-api.md) — a tradução é responsabilidade do cliente, via
 * `Intl.DisplayNames`. É a única formatação de `Intl` que o next-intl não
 * embrulha, daí este helper.
 */
const cache = new Map<string, Intl.DisplayNames>();

function displayNames(locale: string): Intl.DisplayNames {
  const cached = cache.get(locale);
  if (cached) return cached;
  const created = new Intl.DisplayNames([locale], { type: "region", fallback: "code" });
  cache.set(locale, created);
  return created;
}

/** `Intl.DisplayNames.of` exige o FORMATO alpha-2 (`A`–`Z`), não só o tamanho — `"??"` (sítio sem país conhecido na LL2) tem 2 chars e derruba com `RangeError` se for direto. */
const REGION_CODE_PATTERN = /^[A-Z]{2}$/;

/**
 * Código desconhecido volta o próprio código (`fallback: "code"` cobre o
 * caso "bem formado mas sem tradução"; o guard de formato cobre o caso
 * "nem chega a ser um código de país", como o `"??"` que a LL2 usa para
 * sítio sem país conhecido). Nunca string vazia, nunca exceção.
 */
export function formatCountry(code: string, locale: string): string {
  const normalized = code.trim().toUpperCase();
  if (!REGION_CODE_PATTERN.test(normalized)) return code;
  return displayNames(locale).of(normalized) ?? code;
}
