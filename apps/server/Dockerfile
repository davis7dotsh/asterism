# Asterism realtime server. Build from the repo root:
#   docker build -f apps/server/Dockerfile .
FROM oven/bun:1.4.5 AS deps
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile --production --filter @asterism/server

FROM oven/bun:1.4.5
WORKDIR /app
COPY --from=deps /app /app
ENV HOST=0.0.0.0 PORT=4510 NODE_ENV=production
EXPOSE 4510
HEALTHCHECK --interval=5s --timeout=3s --retries=10 \
  CMD bun -e "fetch('http://127.0.0.1:' + process.env.PORT + '/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["bun", "apps/server/src/main.ts"]
