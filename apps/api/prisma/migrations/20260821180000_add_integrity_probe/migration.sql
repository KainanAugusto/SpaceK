-- Resultado da última sonda de integridade (lane `reconcile`). Uma linha só.
CREATE TABLE "integrity_probes" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "remote_count" INTEGER NOT NULL,
    "local_count" INTEGER NOT NULL,
    "drift" INTEGER NOT NULL,
    "probed_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "integrity_probes_pkey" PRIMARY KEY ("id")
);
