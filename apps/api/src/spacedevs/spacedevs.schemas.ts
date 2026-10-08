import { z } from "zod";

// External links may be rendered directly; reject executable URL schemes.
const httpUrlSchema = z
  .string()
  .url()
  .refine((value) => /^https?:\/\//i.test(value), "Expected an HTTP(S) URL");

/**
 * Schemas da resposta da LL2 (2.3.0). Tipo da LL2 nunca sai desta pasta — o
 * resto do código só vê o que spacedevs.mapper.ts produz.
 *
 * Deliberado: cada `z.object({...})` declara só os campos que o produto usa.
 * O resto do payload da LL2 (que é enorme — `mode=normal` chega a 1MB/100
 * lançamentos) é descartado em silêncio pelo Zod, não validado. Falta de um
 * campo NECESSÁRIO ainda lança — é isso que torna a mudança de contrato da
 * LL2 detectável (`SpaceDevsContractError`, `contractHealth: 'degraded'`).
 */

/**
 * A LL2 usa `""` como "sem valor" em muitos campos opcionais, não `null`.
 * Medido nas capturas reais: `rocket.configuration.variant` (103/400),
 * `failreason` (391/400 — aí "" é o normal, ver mapper), `wiki_url`,
 * `abbrev`, `timezone_name`. Sem este helper, `.url().nullable()` rejeita
 * `""` com "Invalid url" — foi assim que isto foi descoberto, contra dado
 * real, não por leitura de documentação.
 */
function emptyStringToNull<T extends z.ZodTypeAny>(inner: T) {
  return z.preprocess((v) => (v === "" ? null : v), inner.nullable());
}

function paginated<T extends z.ZodTypeAny>(item: T) {
  return z.object({
    count: z.number().int().nonnegative(),
    next: httpUrlSchema.nullable(),
    previous: httpUrlSchema.nullable(),
    results: z.array(item),
  });
}

const countrySchema = z.object({
  name: z.string(),
  alpha_2_code: z.string().length(2),
});

const licenseSchema = z.object({
  name: z.string(),
  link: emptyStringToNull(httpUrlSchema),
});

/** `image` é objeto, não string. `credit` vem null com frequência — medido: 78/400. */
const imageSchema = z.object({
  image_url: httpUrlSchema,
  thumbnail_url: emptyStringToNull(httpUrlSchema),
  credit: z.string().nullable(),
  license: licenseSchema.nullable(),
  single_use: z.boolean(),
});

const netPrecisionSchema = z.object({
  // ATENÇÃO: "M" = mês, "MIN" = minuto. Confundir os dois é a armadilha nº1
  // do projeto — ver BR-08. Whitelist explícita, não usada aqui: o mapper
  // decide o enum fino; a tier de exibição é decidida separadamente em
  // launches/rules/countdown-mode.ts a partir do enum já mapeado.
  abbrev: z.string(),
});

/**
 * `net_precision` pode ser o objeto INTEIRO nulo, não só um abbrev
 * desconhecido dentro dele. Medido contra produção real (não o mirror):
 * 99 de 100 lançamentos de 1957-1960 vêm com `net_precision: null` —
 * BR-08 já previa isto ("unknown | qualquer outro, ou null"), só faltava
 * o schema aceitar. O mirror reduzido não expõe este caso porque pesa para
 * dado recente.
 */
const nullableNetPrecisionSchema = netPrecisionSchema.nullable();

const launchStatusSchema = z.object({
  id: z.number().int(),
});

/** Foguete em `mode=normal`. `families[]` traz objeto — só o `name` é usado. */
const rocketFamilySchema = z.object({ name: z.string() });

const rocketConfigurationRefSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  full_name: z.string(),
  variant: emptyStringToNull(z.string()), // medido: 103/400 vêm ""
  families: z.array(rocketFamilySchema),
});

const rocketSchema = z.object({
  configuration: rocketConfigurationRefSchema,
});

const providerTypeSchema = z.object({ name: z.string() });

/** `launch_service_provider` em `mode=normal` é list-mode: sem `country`. */
const providerRefSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  abbrev: emptyStringToNull(z.string()),
  type: providerTypeSchema.nullable(),
});

const celestialBodySchema = z.object({ name: z.string() });

const orbitSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  abbrev: emptyStringToNull(z.string()),
  celestial_body: celestialBodySchema.nullable(),
});

const missionSchema = z.object({
  name: z.string().nullable(),
  type: z.string().nullable(),
  description: z.string().nullable(),
  orbit: orbitSchema.nullable(),
});

const locationSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  country: countrySchema.nullable(),
  timezone_name: emptyStringToNull(z.string()), // medido: 1/400 vem ""
});

/**
 * `pad.latitude`/`longitude` são number|null na origem. `(0,0)` é tratado como
 * ausência na regra de negócio (BR-11), não aqui — o schema só valida tipo.
 */
const padSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  location: locationSchema.nullable(),
});

const programItemSchema = z.object({ name: z.string() });

/**
 * Um item de `/launches/?mode=normal`. Campos verificados contra captura real
 * em `__fixtures__/real/`. `rocket` e `launch_service_provider` nunca vieram
 * nulos em 400 amostras, mas ficam nullable — BR-01 discute operador nulo como
 * cenário real, e o schema tem que tolerar o que a regra de negócio já prevê.
 */
export const launchListItemSchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  launch_designator: emptyStringToNull(z.string()),
  net: z.string().datetime({ offset: true }),
  net_precision: nullableNetPrecisionSchema,
  window_start: z.string().datetime({ offset: true }).nullable(),
  window_end: z.string().datetime({ offset: true }).nullable(),
  status: launchStatusSchema,
  last_updated: z.string().datetime({ offset: true }),
  // Medido em amostra recente (mirror): sempre string, "" quando não há falha.
  // Medido em produção real, dado histórico (1957-1960): pode vir `null` — 85/100
  // amostrados. O mapper normaliza os dois para null.
  failreason: z.string().nullable(),
  image: imageSchema.nullable(),
  launch_service_provider: providerRefSchema.nullable(),
  rocket: rocketSchema.nullable(),
  mission: missionSchema.nullable(),
  pad: padSchema.nullable(),
  program: z.array(programItemSchema),
  agency_launch_attempt_count: z.number().int().nullable(),
  agency_launch_attempt_count_year: z.number().int().nullable(),
  orbital_launch_attempt_count: z.number().int().nullable(),
  pad_launch_attempt_count: z.number().int().nullable(),
});

export type LaunchListItem = z.infer<typeof launchListItemSchema>;

export const launchesPageSchema = paginated(launchListItemSchema);
export type LaunchesPage = z.infer<typeof launchesPageSchema>;

/**
 * `/launcher_configurations/?mode=detailed` — os contadores só existem neste
 * modo. Verificado: ausentes em `mode=normal`/list no mesmo endpoint.
 */
export const launcherConfigurationSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  full_name: z.string(),
  variant: z.string().nullable(),
  families: z.array(rocketFamilySchema),
  active: z.boolean(),
  reusable: z.boolean(),
  maiden_flight: emptyStringToNull(z.string()),
  wiki_url: emptyStringToNull(httpUrlSchema),
  image: imageSchema.nullable(),
  total_launch_count: z.number().int(),
  successful_launches: z.number().int(),
  failed_launches: z.number().int(),
});

export type LauncherConfiguration = z.infer<typeof launcherConfigurationSchema>;
export const launcherConfigurationsPageSchema = paginated(
  launcherConfigurationSchema,
);

/** `/agencies/?mode=detailed`. `parent` é o nome de outra agência, quando existe. */
export const agencySchema = z.object({
  id: z.number().int(),
  name: z.string(),
  abbrev: emptyStringToNull(z.string()), // medido: 1/350 vem ""
  type: providerTypeSchema.nullable(),
  country: z.array(countrySchema),
  founding_year: z.number().int().nullable(),
  parent: emptyStringToNull(z.string()),
  wiki_url: emptyStringToNull(httpUrlSchema), // medido: 3/350 vêm ""
  logo: imageSchema.nullable(),
  total_launch_count: z.number().int(),
  successful_launches: z.number().int(),
  failed_launches: z.number().int(),
  pending_launches: z.number().int(),
  consecutive_successful_launches: z.number().int(),
  successful_landings: z.number().int(),
  attempted_landings: z.number().int(),
});

export type Agency = z.infer<typeof agencySchema>;
export const agenciesPageSchema = paginated(agencySchema);
