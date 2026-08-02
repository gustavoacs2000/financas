# syntax=docker/dockerfile:1

# ---------- deps ----------
# Kept separate so a source-only change reuses the installed node_modules layer.
FROM node:22-alpine AS deps
WORKDIR /app
# argon2 ships prebuilt binaries but falls back to node-gyp on some platforms.
RUN apk add --no-cache libc6-compat python3 make g++
COPY package.json package-lock.json ./
COPY prisma ./prisma
COPY prisma.config.ts ./
# `npm ci` runs the postinstall `prisma generate`, which needs the schema above
# and a resolvable DATABASE_URL. Nothing connects during generate; the real
# URL arrives at runtime.
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN npm ci

# ---------- builder ----------
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Emits .next/standalone: a self-contained server with only the used deps.
ENV NEXT_OUTPUT=standalone
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATABASE_URL=postgresql://build:build@localhost:5432/build
RUN npm run build

# ---------- migrator ----------
# Runs `prisma migrate deploy` and the optional seed, then exits. It keeps the
# full dependency tree and TypeScript sources, which the Prisma CLI and the
# seed script both need — the runtime image below deliberately has neither.
FROM builder AS migrator
ENV NODE_ENV=production
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh
ENTRYPOINT ["docker-entrypoint.sh"]

# ---------- runner ----------
FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache libc6-compat
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
  && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]
