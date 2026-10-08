-- Busca tolerante a erro de digitação sobre o nome do lançamento.
-- Documentado em docs/02-modelo-de-dados.md. O Prisma não modela extensão nem
-- índice de expressão, então esta migration é escrita à mão.

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;

-- `unaccent` não é IMMUTABLE, e índice de expressão exige que seja. Fixar o
-- dicionário explicitamente é o que torna o wrapper seguro.
CREATE OR REPLACE FUNCTION immutable_unaccent(text)
  RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
AS $$ SELECT public.unaccent('public.unaccent', $1) $$;

-- O nome da LL2 já embute foguete e missão:
--   "Falcon 9 Block 5 | Starlink Group 12-5"
CREATE INDEX IF NOT EXISTS launches_name_trgm_idx
  ON launches USING GIN (immutable_unaccent(name) gin_trgm_ops);
