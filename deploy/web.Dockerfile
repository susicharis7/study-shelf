# Caddy with the built React app. Build it from the main folder.
FROM node:24-slim AS build
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend ./
# The whole address of the API, because the command for Claude Code is made from it. With a wrong
# one, the app would open but never get an answer.
ARG VITE_API_URL
RUN case "$VITE_API_URL" in \
      https://*/api) npm run build ;; \
      *) echo "VITE_API_URL must look like https://example.com/api"; exit 1 ;; \
    esac

FROM caddy:2.11-alpine
COPY deploy/Caddyfile /etc/caddy/Caddyfile
RUN DOMAIN=example.com caddy validate --config /etc/caddy/Caddyfile
COPY --from=build /web/dist /srv
# A folder that is missing in .dockerignore would otherwise only be noticed on the live app.
RUN test -f /srv/icon.svg && test -f /srv/favicon.ico && test -f /srv/apple-touch-icon.png
