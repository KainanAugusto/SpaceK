FROM node:24-alpine AS build
RUN apk add --no-cache openssl && npm install -g pnpm@9.15.9
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
RUN --mount=type=cache,id=spacek-pnpm,target=/root/.local/share/pnpm/store pnpm install --frozen-lockfile
COPY . .
RUN pnpm --filter @spacek/api prisma:generate && pnpm --filter @spacek/api build
RUN pnpm --filter @spacek/api deploy --prod /out && cd /out && node node_modules/prisma/build/index.js generate --schema prisma/schema.prisma

FROM node:24-alpine AS runtime
RUN apk add --no-cache openssl
WORKDIR /app
ENV NODE_ENV=production TZ=UTC API_PORT=3003 NODE_OPTIONS=--max-old-space-size=160
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 3003
HEALTHCHECK --interval=30s --timeout=8s --start-period=30s --retries=3 CMD node -e "fetch('http://127.0.0.1:3003/api/health',{signal:AbortSignal.timeout(5000)}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/main.js"]
