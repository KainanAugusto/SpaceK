import type { Launch, Location, Orbit, Pad, Provider, RocketConfig } from "@prisma/client";
import type { LaunchDetail, LaunchImage, LaunchSummary } from "../common/api-types";
import {
  toOrbitRef,
  toPadRef,
  toProviderRef,
  toRocketDetailRef,
  toRocketRef,
} from "../common/entity-refs.mapper";
import { classifyLaunch } from "./rules/classify";
import { computeCountdownMode } from "./rules/countdown-mode";

export type LaunchWithRelations = Launch & {
  provider: Provider | null;
  rocketConfig: RocketConfig | null;
  pad: (Pad & { location: Location | null }) | null;
  orbit: Orbit | null;
};

function toImage(launch: Launch): LaunchImage | null {
  if (!launch.imageUrl) return null;
  return {
    url: launch.imageUrl,
    thumbnailUrl: launch.imageThumbnailUrl,
    credit: launch.imageCredit,
    licenseName: launch.imageLicenseName,
    licenseUrl: launch.imageLicenseUrl,
    singleUse: launch.imageSingleUse ?? false,
  };
}

/** `now` entra como parâmetro — `isAwaitingResult` e `countdownMode` dependem do instante. */
export function toLaunchSummary(launch: LaunchWithRelations, now: Date): LaunchSummary {
  const { isAwaitingResult } = classifyLaunch(launch.status, launch.net, now);

  return {
    slug: launch.slug,
    name: launch.name,
    net: launch.net.toISOString(),
    netPrecision: launch.netPrecision,
    countdownMode: computeCountdownMode(launch.netPrecision),
    windowStart: launch.windowStart?.toISOString() ?? null,
    windowEnd: launch.windowEnd?.toISOString() ?? null,
    status: launch.status,
    isAwaitingResult,
    provider: launch.provider ? toProviderRef(launch.provider) : null,
    rocket: launch.rocketConfig ? toRocketRef(launch.rocketConfig) : null,
    missionName: launch.missionName,
    orbit: launch.orbit ? toOrbitRef(launch.orbit) : null,
    pad: launch.pad ? toPadRef(launch.pad) : null,
    image: toImage(launch),
  };
}

const LL2_LAUNCH_URL_BASE = "https://thespacedevs.com/llapi";

export function toLaunchDetail(launch: LaunchWithRelations, now: Date): LaunchDetail {
  return {
    ...toLaunchSummary(launch, now),
    // Sobrescreve o `rocket` compacto do summary — só o detail carrega
    // `reusable`/`maidenFlight` (docs/06-frontend.md, Mission Detail).
    rocket: launch.rocketConfig ? toRocketDetailRef(launch.rocketConfig) : null,
    launchDesignator: launch.launchDesignator,
    missionType: launch.missionType,
    missionDescription: launch.missionDescription,
    failReason: launch.failReason,
    programNames: launch.programNames,
    agencyAttemptCount: launch.agencyAttemptCount,
    llLastUpdated: launch.llLastUpdated.toISOString(),
    sourceUrl: LL2_LAUNCH_URL_BASE,
  };
}
