import type { Location, Orbit, Pad, Provider, RocketConfig } from "@prisma/client";
import type { OrbitRef, PadRef, ProviderRef, RocketDetailRef, RocketRef } from "./api-types";

/**
 * Entidade Prisma -> Ref da API. Compartilhado entre módulos (launches, pads,
 * e o que vier depois) para nunca ter duas conversões divergentes do mesmo
 * dado — exatamente o erro que BR-10 existe para evitar em outro contexto.
 */

export function toProviderRef(p: Provider): ProviderRef {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    abbrev: p.abbrev,
    type: p.type,
    countryCodes: p.countryCodes,
  };
}

export function toRocketRef(r: RocketConfig): RocketRef {
  return { id: r.id, slug: r.slug, name: r.name, fullName: r.fullName, families: r.families };
}

/** Só a Mission Detail — `reusable`/`maidenFlight` não entram no `RocketRef` compacto de lista. */
export function toRocketDetailRef(r: RocketConfig): RocketDetailRef {
  return { ...toRocketRef(r), reusable: r.reusable, maidenFlight: r.maidenFlight?.toISOString() ?? null };
}

export function toOrbitRef(o: Orbit): OrbitRef {
  return { id: o.id, name: o.name, abbrev: o.abbrev, celestialBody: o.celestialBody };
}

export function toPadRef(pad: Pad & { location: Location | null }): PadRef {
  return {
    id: pad.id,
    slug: pad.slug,
    name: pad.name,
    latitude: pad.latitude,
    longitude: pad.longitude,
    location: pad.location
      ? {
          id: pad.location.id,
          name: pad.location.name,
          countryCode: pad.location.countryCode,
          timezone: pad.location.timezoneName,
        }
      : null,
  };
}
