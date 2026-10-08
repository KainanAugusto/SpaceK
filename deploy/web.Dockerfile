FROM node:24-alpine AS build
RUN apk add --no-cache openssl && npm install -g pnpm@9.15.9
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN --mount=type=cache,id=spacek-pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_BASE_PATH=/portfolio/spacek
ENV NEXT_PUBLIC_BASE_PATH=$NEXT_PUBLIC_BASE_PATH API_BASE_URL=http://spacek-api:3003 NEXT_TELEMETRY_DISABLED=1
RUN pnpm --filter @spacek/web build

FROM node:24-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production TZ=UTC PORT=3002 HOSTNAME=0.0.0.0 API_BASE_URL=http://spacek-api:3003 NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=160
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=8s --start-period=30s --retries=3 CMD node -e "fetch('http://127.0.0.1:3002/portfolio/spacek/en',{signal:AbortSignal.timeout(5000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "apps/web/server.js"]
