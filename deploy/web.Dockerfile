# Caddy with the built React app. Build it from the main folder.
FROM node:24-slim AS build
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend ./
# The whole address, because the command for Claude Code is made from it.
ARG VITE_API_URL
RUN test -n "$VITE_API_URL" && npm run build

FROM caddy:2.11-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /web/dist /srv
