# Asterism web client in production mode, via the web package's own `build` and `preview`
# scripts. Build from the repo root: docker build -f docker/web.Dockerfile .
FROM oven/bun:1.4.5
WORKDIR /app
COPY . .
RUN bun install --frozen-lockfile
ARG PUBLIC_ASTERISM_SERVER_URL=
ARG PUBLIC_ASTERISM_SERVER_PORT=4510
ENV PUBLIC_ASTERISM_SERVER_URL=$PUBLIC_ASTERISM_SERVER_URL PUBLIC_ASTERISM_SERVER_PORT=$PUBLIC_ASTERISM_SERVER_PORT
RUN cd apps/web && bun run build
ENV WEB_PORT=4520
EXPOSE 4520
CMD ["sh", "-c", "cd apps/web && bun run preview"]
