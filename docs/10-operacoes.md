# 10 — Operações

## Produção no servidor existente

Demo: `https://kainan.site/portfolio/spacek/`. Nginx faz TLS e encaminha o prefixo para
`127.0.0.1:3005`. O web usa Next.js standalone; a API NestJS fica somente na rede Docker
`apps-internal`. O PostgreSQL 16 nativo possui banco/role `spacek` separados das outras aplicações.

Não há um segundo PostgreSQL, Caddy, Redis, worker ou serviço de mapas em produção. O mapa
SVG é calculado no aplicativo. O compose local continua disponível para desenvolvimento.

| Recurso | Política |
|---|---|
| API/web | Uma instância de cada; `restart: unless-stopped`, readiness HTTP |
| Memória | 256 MB por container; heap Node 160 MB; cache Next 16 MB |
| Privilégios | Usuário `node`, filesystem read-only, capabilities removidas, no-new-privileges |
| Escrita temporária | `/tmp` 64 MB; cache Next em tmpfs 32 MB |
| Logs | Driver local, três arquivos de no máximo 10 MB |
| Banco | Role sem superuser, sem criação de roles/bancos, oito conexões no máximo |
| Consultas | Pool Prisma de duas conexões, connect timeout 5 s, statement timeout 8 s |
| Navegação | Cliente web interrompe leitura após 8 s e oferece recuperação localizada |
| Fonte LL2 | Timeout 30 s, ledger com reserva antes do envio, retentativas e circuit breaker |

Swap de 2 GB já disponível no servidor absorve picos; não substitui RAM nem resolve carga
contínua alta. Builds são locais, não no VPS de 1 GB. Limites protegem os demais aplicativos.

## Arquivos e segredos

`compose.prod.yaml`, `deploy/api.Dockerfile`, `deploy/web.Dockerfile` e `deploy/nginx.conf` são
versionados. `/srv/apps/spacek/.env.production` existe apenas no servidor, mode `0600`, com
`DATABASE_URL` e configuração de sincronização. Nunca entra em Git, imagem Docker ou frontend.

Variáveis de release `SPACEK_API_IMAGE` e `SPACEK_WEB_IMAGE` apontam para tags imutáveis por
publicação. `NEXT_PUBLIC_BASE_PATH=/portfolio/spacek` é configuração de build, sem segredo.
`API_BASE_URL=http://spacek-api:3003` é endereço interno de serviço; o navegador usa mesma origem.

## Publicação

```bash
pnpm install --frozen-lockfile
pnpm db:generate
pnpm lint
pnpm typecheck
pnpm test
pnpm audit --prod --audit-level=moderate
docker buildx build --platform linux/amd64 --load -f deploy/api.Dockerfile -t local/spacek-api:TAG .
docker buildx build --platform linux/amd64 --load -f deploy/web.Dockerfile -t local/spacek-web:TAG .
```

Enviar imagens com `docker save`/`docker load`, mantendo um par anterior para rollback. Copiar o
compose para `/srv/apps/spacek`. Antes de trocar containers, fazer backup e rodar `prisma migrate
deploy` contra o banco SpaceK com a imagem API da release. A CLI Prisma acompanha o peer do client.
Depois executar `docker compose -f compose.prod.yaml up -d --wait` com as tags da release.

Instalar a rota Nginx aditivamente, preservar backup da configuração, executar `nginx -t` antes
do reload. Se readiness falhar, conservar o par anterior e investigar logs, sem publicar o link
no portfólio. Rollback é selecionar novamente as tags anteriores e recriar os dois containers.
Não reverter migrations destrutivamente; esta release usa apenas as migrations já existentes.

## Bootstrap e atualização após interrupção

Uma base local já preenchida pode ser exportada por `pg_dump -Fc --no-owner --no-acl`. Importar
somente num banco novo, com dono e extensões previamente configurados. Isso economiza o seed de
~93 requests. Nunca restaurar sobre um banco existente sem backup e decisão explícita.

Depois da importação, `derived` recomputa janelas e métricas com o relógio atual sem atingir a LL2.
Com `SYNC_ENABLED=false`, executar dentro da imagem API:

```bash
node dist/sync/cli/pass.command.js --lane=upcoming_near
node dist/sync/cli/pass.command.js --lane=delta --max-pages=100
node dist/sync/cli/pass.command.js --lane=derived
```

O passe estendido resolve backlog acima de 500 atualizações. Continua respeitando 15/h e só
avança watermark depois de esgotar páginas. Apenas um consumidor HTTP fica ativo durante a
manutenção; não rodar duas CLIs em paralelo. Após sucesso, ativar o cron com `SYNC_ENABLED=true`
e recriar somente API. O cron padrão permanece limitado a cinco páginas por passe delta.

Leituras nunca esperam upstream nem orçamento. Se a fonte falhar, as páginas continuam disponíveis
com a última base válida e a data precisa da sincronização. `staleness`, `contractHealth` e
breaker ficam no endpoint operacional `/meta/sync`; não há alerta de atraso no produto.

Usar `LL2_HOURLY_RESERVE=4` com o cron de 15 minutos. O limite total continua 15/h.

## Backup e restauração verificada

`deploy/backup.sh` usa o PostgreSQL nativo, arquivos mode `0600`, formato custom e validação do
índice com `pg_restore --list`. Mantém sete dias em `/srv/backups/spacek`. Agendar diariamente no
cron root; dados e credenciais não entram no diretório público de demos.

`deploy/restore-check.sh /path/backup.dump` restaura num banco descartável `spacek_restore_*`,
consulta a contagem de lançamentos e remove somente esse banco ao terminar. Nunca sobrescreve
`spacek`. Executar após o primeiro backup e ao mudar schema/tooling.

Backup no mesmo host protege contra erro de aplicação, não perda do host. Uma cópia externa e
uma segunda instância do banco são evoluções operacionais; esta publicação não promete HA.

## Verificações

`GET /api/health` confirma app+banco. `GET /api/meta/sync` apresenta lanes, frescor, cobertura,
drift, contratos e orçamento. Verificar `usedLastHour <= 15` e ledger por janela móvel:

```sql
SELECT max(c) FROM (
  SELECT count(*) OVER (ORDER BY requested_at
    RANGE BETWEEN interval '1 hour' PRECEDING AND CURRENT ROW) AS c
  FROM api_requests WHERE source='http'
) w;
```

Conferir home, launches, companies, analytics e mapa em EN/PT, query combinada, voltar/avançar,
tema, teclado e viewport mobile. Verificar atribuição LL2 e créditos/licenças das imagens.
Testes de integração usam exclusivamente `TEST_DATABASE_URL`, nunca produção nem o banco de dev.
