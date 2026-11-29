# Curbside web app: Expo web export served as static files by Caddy.
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Railway passes service variables as build args; the API URL is baked into the bundle.
ARG EXPO_PUBLIC_API_URL
ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL EXPO_PUBLIC_AI_API_URL=$EXPO_PUBLIC_API_URL NODE_ENV=production
RUN test -n "$EXPO_PUBLIC_API_URL" && npx expo export -p web --output-dir dist

FROM caddy:2-alpine
COPY --from=build /app/dist /srv
COPY web/Caddyfile /etc/caddy/Caddyfile
