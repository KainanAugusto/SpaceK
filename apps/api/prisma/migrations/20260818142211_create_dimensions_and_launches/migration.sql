-- CreateEnum
CREATE TYPE "LaunchStatus" AS ENUM ('go', 'tbd', 'tbc', 'hold', 'in_flight', 'success', 'failure', 'partial_failure');

-- CreateEnum
CREATE TYPE "NetPrecision" AS ENUM ('second', 'minute', 'hour', 'day', 'month', 'quarter_1', 'quarter_2', 'quarter_3', 'quarter_4', 'half_1', 'half_2', 'year', 'unknown');

-- CreateEnum
CREATE TYPE "ActivityState" AS ENUM ('active', 'dormant', 'historical');

-- CreateEnum
CREATE TYPE "SyncLane" AS ENUM ('backfill', 'upcoming_near', 'recent', 'delta', 'reconcile', 'dimensions', 'derived');

-- CreateEnum
CREATE TYPE "SyncStatus" AS ENUM ('running', 'success', 'partial', 'failed');

-- CreateEnum
CREATE TYPE "RequestSource" AS ENUM ('http', 'fixture');

-- CreateTable
CREATE TABLE "providers" (
    "id" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "abbrev" TEXT,
    "type" TEXT,
    "country_codes" TEXT[],
    "founding_year" INTEGER,
    "parent_name" TEXT,
    "logo_url" TEXT,
    "wiki_url" TEXT,
    "description" TEXT,
    "ll_total_launch_count" INTEGER,
    "ll_successful_launches" INTEGER,
    "ll_failed_launches" INTEGER,
    "ll_pending_launches" INTEGER,
    "ll_consecutive_successes" INTEGER,
    "ll_successful_landings" INTEGER,
    "ll_attempted_landings" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "providers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rocket_configs" (
    "id" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "variant" TEXT,
    "families" TEXT[],
    "manufacturer" TEXT,
    "active" BOOLEAN,
    "reusable" BOOLEAN,
    "maiden_flight" DATE,
    "wiki_url" TEXT,
    "image_url" TEXT,
    "ll_total_launch_count" INTEGER,
    "ll_successful_launches" INTEGER,
    "ll_failed_launches" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "rocket_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "locations" (
    "id" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "country_code" TEXT,
    "country_name" TEXT,
    "timezone_name" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pads" (
    "id" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "location_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "pads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orbits" (
    "id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "abbrev" TEXT,
    "celestial_body" TEXT,

    CONSTRAINT "orbits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "launches" (
    "id" UUID NOT NULL,
    "external_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "launch_designator" TEXT,
    "net" TIMESTAMPTZ(6) NOT NULL,
    "net_precision" "NetPrecision" NOT NULL,
    "window_start" TIMESTAMPTZ(6),
    "window_end" TIMESTAMPTZ(6),
    "status" "LaunchStatus" NOT NULL,
    "provider_id" INTEGER,
    "rocket_config_id" INTEGER,
    "pad_id" INTEGER,
    "orbit_id" INTEGER,
    "mission_name" TEXT,
    "mission_type" TEXT,
    "mission_description" TEXT,
    "fail_reason" TEXT,
    "image_url" TEXT,
    "image_thumbnail_url" TEXT,
    "image_credit" TEXT,
    "image_license_name" TEXT,
    "image_license_url" TEXT,
    "image_single_use" BOOLEAN,
    "agency_attempt_count" INTEGER,
    "agency_attempt_count_year" INTEGER,
    "orbital_attempt_count" INTEGER,
    "pad_attempt_count" INTEGER,
    "webcast_url" TEXT,
    "program_names" TEXT[],
    "ll_last_updated" TIMESTAMPTZ(6) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "launches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_stats" (
    "provider_id" INTEGER NOT NULL,
    "decided_total" INTEGER NOT NULL,
    "success_count" INTEGER NOT NULL,
    "failure_count" INTEGER NOT NULL,
    "partial_failure_count" INTEGER NOT NULL,
    "pending_count" INTEGER NOT NULL,
    "attempted_total" INTEGER NOT NULL,
    "success_credit" DOUBLE PRECISION NOT NULL,
    "trailing_365" INTEGER NOT NULL,
    "previous_365" INTEGER NOT NULL,
    "success_rate_raw" DOUBLE PRECISION,
    "reliability" DOUBLE PRECISION,
    "momentum" DOUBLE PRECISION,
    "cadence" DOUBLE PRECISION,
    "activity_state" "ActivityState" NOT NULL,
    "peak_year" INTEGER,
    "peak_year_count" INTEGER,
    "first_launch_net" TIMESTAMPTZ(6),
    "last_launch_net" TIMESTAMPTZ(6),
    "reliability_c" DOUBLE PRECISION NOT NULL,
    "reliability_m" INTEGER NOT NULL,
    "window_start" TIMESTAMPTZ(6) NOT NULL,
    "computed_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "provider_stats_pkey" PRIMARY KEY ("provider_id")
);

-- CreateTable
CREATE TABLE "sync_runs" (
    "id" UUID NOT NULL,
    "lane" "SyncLane" NOT NULL,
    "status" "SyncStatus" NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ(6),
    "request_count" INTEGER NOT NULL DEFAULT 0,
    "pages_fetched" INTEGER NOT NULL DEFAULT 0,
    "rows_upserted" INTEGER NOT NULL DEFAULT 0,
    "rows_failed" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,

    CONSTRAINT "sync_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sync_cursors" (
    "lane" "SyncLane" NOT NULL,
    "window_index" INTEGER,
    "next_offset" INTEGER,
    "watermark" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "sync_cursors_pkey" PRIMARY KEY ("lane")
);

-- CreateTable
CREATE TABLE "api_requests" (
    "id" BIGSERIAL NOT NULL,
    "requested_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lane" "SyncLane" NOT NULL,
    "endpoint" TEXT NOT NULL,
    "http_status" INTEGER,
    "duration_ms" INTEGER,
    "source" "RequestSource" NOT NULL DEFAULT 'http',

    CONSTRAINT "api_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "providers_slug_key" ON "providers"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "rocket_configs_slug_key" ON "rocket_configs"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "locations_slug_key" ON "locations"("slug");

-- CreateIndex
CREATE INDEX "locations_country_code_idx" ON "locations"("country_code");

-- CreateIndex
CREATE UNIQUE INDEX "pads_slug_key" ON "pads"("slug");

-- CreateIndex
CREATE INDEX "pads_location_id_idx" ON "pads"("location_id");

-- CreateIndex
CREATE UNIQUE INDEX "launches_external_id_key" ON "launches"("external_id");

-- CreateIndex
CREATE UNIQUE INDEX "launches_slug_key" ON "launches"("slug");

-- CreateIndex
CREATE INDEX "launches_net_idx" ON "launches"("net");

-- CreateIndex
CREATE INDEX "launches_status_net_idx" ON "launches"("status", "net");

-- CreateIndex
CREATE INDEX "launches_provider_id_net_idx" ON "launches"("provider_id", "net");

-- CreateIndex
CREATE INDEX "launches_orbit_id_idx" ON "launches"("orbit_id");

-- CreateIndex
CREATE INDEX "launches_pad_id_idx" ON "launches"("pad_id");

-- CreateIndex
CREATE INDEX "launches_rocket_config_id_idx" ON "launches"("rocket_config_id");

-- CreateIndex
CREATE INDEX "launches_ll_last_updated_idx" ON "launches"("ll_last_updated");

-- CreateIndex
CREATE INDEX "provider_stats_reliability_idx" ON "provider_stats"("reliability");

-- CreateIndex
CREATE INDEX "provider_stats_trailing_365_idx" ON "provider_stats"("trailing_365");

-- CreateIndex
CREATE INDEX "sync_runs_lane_started_at_idx" ON "sync_runs"("lane", "started_at" DESC);

-- CreateIndex
CREATE INDEX "sync_runs_status_idx" ON "sync_runs"("status");

-- CreateIndex
CREATE INDEX "api_requests_requested_at_idx" ON "api_requests"("requested_at" DESC);

-- CreateIndex
CREATE INDEX "api_requests_source_requested_at_idx" ON "api_requests"("source", "requested_at" DESC);

-- AddForeignKey
ALTER TABLE "pads" ADD CONSTRAINT "pads_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "launches" ADD CONSTRAINT "launches_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "launches" ADD CONSTRAINT "launches_rocket_config_id_fkey" FOREIGN KEY ("rocket_config_id") REFERENCES "rocket_configs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "launches" ADD CONSTRAINT "launches_pad_id_fkey" FOREIGN KEY ("pad_id") REFERENCES "pads"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "launches" ADD CONSTRAINT "launches_orbit_id_fkey" FOREIGN KEY ("orbit_id") REFERENCES "orbits"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "provider_stats" ADD CONSTRAINT "provider_stats_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;
