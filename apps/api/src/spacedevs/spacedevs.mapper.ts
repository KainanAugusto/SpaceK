import type { LaunchStatus, NetPrecision } from "@prisma/client";
import type { Agency, LauncherConfiguration, LaunchListItem } from "./spacedevs.schemas";

/**
 * LL2 -> shapes prontos para upsert do Prisma. Nenhum tipo da LL2 escapa desta
 * pasta a partir daqui. Mapeia por `status.id` e `net_precision.abbrev` — id
 * numérico é a chave estável; `abbrev` de status vem com espaço
 * ("Partial Failure") e não é chave de mapa confortável.
 */

const STATUS_BY_LL2_ID: Record<number, LaunchStatus> = {
  1: "go",
  2: "tbd",
  3: "success",
  4: "failure",
  5: "hold",
  6: "in_flight",
  7: "partial_failure",
  8: "tbc",
};

/**
 * BR-08. ATENÇÃO: "M" é Month, "MIN" é Minute — a armadilha nº1 do projeto.
 * Whitelist explícita; `abbrev` desconhecido cai em `unknown`, nunca em
 * `second`/`minute`. A LL2 pode adicionar valor novo; a falha tem que ser
 * conservadora.
 */
const NET_PRECISION_BY_ABBREV: Record<string, NetPrecision> = {
  SEC: "second",
  MIN: "minute",
  HR: "hour",
  DAY: "day",
  M: "month",
  MONTH: "month",
  Q1: "quarter_1",
  Q2: "quarter_2",
  Q3: "quarter_3",
  Q4: "quarter_4",
  H1: "half_1",
  H2: "half_2",
  Y: "year",
  FY: "year",
};

export function mapLaunchStatus(llId: number): LaunchStatus {
  const status = STATUS_BY_LL2_ID[llId];
  if (status === undefined) {
    throw new Error(`Unknown LL2 launch status id: ${llId}`);
  }
  return status;
}

export function mapNetPrecision(abbrev: string | null): NetPrecision {
  if (abbrev === null) return "unknown"; // BR-08 — medido em produção: 99/100 lançamentos de 1957-1960
  return NET_PRECISION_BY_ABBREV[abbrev] ?? "unknown";
}

export interface MappedProvider {
  id: number;
  slug: string;
  name: string;
  abbrev: string | null;
  type: string | null;
}

export interface MappedRocketConfig {
  id: number;
  slug: string;
  name: string;
  fullName: string;
  variant: string | null;
  families: string[];
}

export interface MappedLocation {
  id: number;
  slug: string;
  name: string;
  countryCode: string | null;
  countryName: string | null;
  timezoneName: string | null;
}

export interface MappedPad {
  id: number;
  slug: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  locationId: number | null;
}

export interface MappedOrbit {
  id: number;
  name: string;
  abbrev: string | null;
  celestialBody: string | null;
}

export interface MappedLaunch {
  externalId: string;
  slug: string;
  name: string;
  launchDesignator: string | null;
  net: Date;
  netPrecision: NetPrecision;
  windowStart: Date | null;
  windowEnd: Date | null;
  status: LaunchStatus;
  providerId: number | null;
  rocketConfigId: number | null;
  padId: number | null;
  orbitId: number | null;
  missionName: string | null;
  missionType: string | null;
  missionDescription: string | null;
  failReason: string | null;
  imageUrl: string | null;
  imageThumbnailUrl: string | null;
  imageCredit: string | null;
  imageLicenseName: string | null;
  imageLicenseUrl: string | null;
  imageSingleUse: boolean | null;
  agencyAttemptCount: number | null;
  agencyAttemptCountYear: number | null;
  orbitalAttemptCount: number | null;
  padAttemptCount: number | null;
  programNames: string[];
  llLastUpdated: Date;
}

/** Todas as dimensões embutidas num item de lançamento, extraídas para upsert. */
export interface MappedLaunchWithDimensions {
  launch: MappedLaunch;
  provider: MappedProvider | null;
  rocketConfig: MappedRocketConfig | null;
  location: MappedLocation | null;
  pad: MappedPad | null;
  orbit: MappedOrbit | null;
}

function slugifyName(name: string, id: number | string): string {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // remove diacríticos
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base.length > 0 ? `${base}-${id}` : `item-${id}`;
}

/**
 * `""` OU `null` -> `null`. Amostra recente (mirror): sempre string, "" é o
 * caso comum de "sem falha" (391/400). Produção real, dado histórico
 * (1957-1960): pode vir `null` de origem (85/100 amostrados). Os dois
 * significam a mesma coisa — BR-11: ausência nunca é valor.
 */
function blankToNull(value: string | null): string | null {
  return value === "" || value === null ? null : value;
}

export function mapLaunch(item: LaunchListItem): MappedLaunchWithDimensions {
  const provider = item.launch_service_provider
    ? mapProvider(item.launch_service_provider)
    : null;
  const rocketConfig = item.rocket ? mapRocketConfig(item.rocket.configuration) : null;
  const location = item.pad?.location ? mapLocation(item.pad.location) : null;
  const pad = item.pad ? mapPad(item.pad) : null;
  const orbit = item.mission?.orbit ? mapOrbit(item.mission.orbit) : null;

  const launch: MappedLaunch = {
    externalId: item.id,
    slug: item.slug,
    name: item.name,
    launchDesignator: item.launch_designator,
    net: new Date(item.net),
    netPrecision: mapNetPrecision(item.net_precision?.abbrev ?? null),
    windowStart: item.window_start ? new Date(item.window_start) : null,
    windowEnd: item.window_end ? new Date(item.window_end) : null,
    status: mapLaunchStatus(item.status.id),
    providerId: provider?.id ?? null,
    rocketConfigId: rocketConfig?.id ?? null,
    padId: pad?.id ?? null,
    orbitId: orbit?.id ?? null,
    missionName: item.mission?.name ?? null,
    missionType: item.mission?.type ?? null,
    missionDescription: item.mission?.description ?? null,
    failReason: blankToNull(item.failreason),
    imageUrl: item.image?.image_url ?? null,
    imageThumbnailUrl: item.image?.thumbnail_url ?? null,
    imageCredit: item.image?.credit ?? null,
    imageLicenseName: item.image?.license?.name ?? null,
    imageLicenseUrl: item.image?.license?.link ?? null,
    imageSingleUse: item.image?.single_use ?? null,
    agencyAttemptCount: item.agency_launch_attempt_count,
    agencyAttemptCountYear: item.agency_launch_attempt_count_year,
    orbitalAttemptCount: item.orbital_launch_attempt_count,
    padAttemptCount: item.pad_launch_attempt_count,
    programNames: item.program.map((p) => p.name),
    llLastUpdated: new Date(item.last_updated),
  };

  return { launch, provider, rocketConfig, location, pad, orbit };
}

function mapProvider(ref: {
  id: number;
  name: string;
  abbrev: string | null;
  type: { name: string } | null;
}): MappedProvider {
  return {
    id: ref.id,
    slug: slugifyName(ref.name, ref.id),
    name: ref.name,
    abbrev: ref.abbrev,
    type: ref.type?.name ?? null,
  };
}

function mapRocketConfig(config: {
  id: number;
  name: string;
  full_name: string;
  variant: string | null;
  families: { name: string }[];
}): MappedRocketConfig {
  return {
    id: config.id,
    slug: slugifyName(config.full_name, config.id),
    name: config.name,
    fullName: config.full_name,
    variant: config.variant,
    families: config.families.map((f) => f.name),
  };
}

function mapLocation(location: {
  id: number;
  name: string;
  country: { name: string; alpha_2_code: string } | null;
  timezone_name: string | null;
}): MappedLocation {
  return {
    id: location.id,
    slug: slugifyName(location.name, location.id),
    name: location.name,
    countryCode: location.country?.alpha_2_code ?? null,
    countryName: location.country?.name ?? null,
    timezoneName: location.timezone_name,
  };
}

function mapPad(pad: {
  id: number;
  name: string;
  latitude: number | null;
  longitude: number | null;
  location: { id: number } | null;
}): MappedPad {
  return {
    id: pad.id,
    slug: slugifyName(pad.name, pad.id),
    name: pad.name,
    // (0,0) é ausência, não Golfo da Guiné — decisão de BR-11, aplicada na
    // camada de apresentação/agregação, não aqui. O mapper preserva o dado
    // exatamente como a fonte deu; normalizar aqui esconderia a distinção
    // entre "a LL2 mandou (0,0)" e "nosso pipeline zerou por engano".
    latitude: pad.latitude,
    longitude: pad.longitude,
    locationId: pad.location?.id ?? null,
  };
}

function mapOrbit(orbit: {
  id: number;
  name: string;
  abbrev: string | null;
  celestial_body: { name: string } | null;
}): MappedOrbit {
  return {
    id: orbit.id,
    name: orbit.name,
    abbrev: orbit.abbrev,
    celestialBody: orbit.celestial_body?.name ?? null,
  };
}

export interface MappedRocketConfigDetailed extends MappedRocketConfig {
  manufacturer: null; // LL2 traz objeto complexo; fora de escopo guardar. Ver docs/02.
  active: boolean;
  reusable: boolean;
  maidenFlight: Date | null;
  wikiUrl: string | null;
  imageUrl: string | null;
  llTotalLaunchCount: number;
  llSuccessfulLaunches: number;
  llFailedLaunches: number;
}

/** `/launcher_configurations/?mode=detailed` — preenche os contadores da LL2 (BR-10). */
export function mapLauncherConfigurationDetailed(
  config: LauncherConfiguration,
): MappedRocketConfigDetailed {
  return {
    id: config.id,
    slug: slugifyName(config.full_name, config.id),
    name: config.name,
    fullName: config.full_name,
    variant: config.variant,
    families: config.families.map((f) => f.name),
    manufacturer: null,
    active: config.active,
    reusable: config.reusable,
    maidenFlight: config.maiden_flight ? new Date(config.maiden_flight) : null,
    wikiUrl: config.wiki_url,
    imageUrl: config.image?.image_url ?? null,
    llTotalLaunchCount: config.total_launch_count,
    llSuccessfulLaunches: config.successful_launches,
    llFailedLaunches: config.failed_launches,
  };
}

export interface MappedProviderDetailed extends MappedProvider {
  countryCodes: string[];
  foundingYear: number | null;
  parentName: string | null;
  logoUrl: string | null;
  wikiUrl: string | null;
  llTotalLaunchCount: number;
  llSuccessfulLaunches: number;
  llFailedLaunches: number;
  llPendingLaunches: number;
  llConsecutiveSuccesses: number;
  llSuccessfulLandings: number;
  llAttemptedLandings: number;
}

/** `/agencies/?mode=detailed` — preenche país, ano de fundação, e contadores (BR-10). */
export function mapAgencyDetailed(agency: Agency): MappedProviderDetailed {
  return {
    id: agency.id,
    slug: slugifyName(agency.name, agency.id),
    name: agency.name,
    abbrev: agency.abbrev,
    type: agency.type?.name ?? null,
    countryCodes: agency.country.map((c) => c.alpha_2_code),
    foundingYear: agency.founding_year,
    parentName: agency.parent,
    logoUrl: agency.logo?.image_url ?? null,
    wikiUrl: agency.wiki_url,
    llTotalLaunchCount: agency.total_launch_count,
    llSuccessfulLaunches: agency.successful_launches,
    llFailedLaunches: agency.failed_launches,
    llPendingLaunches: agency.pending_launches,
    llConsecutiveSuccesses: agency.consecutive_successful_launches,
    llSuccessfulLandings: agency.successful_landings,
    llAttemptedLandings: agency.attempted_landings,
  };
}
