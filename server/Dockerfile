# Curbside API + reel renderer. Build from the repo root: docker build -f server/Dockerfile .
FROM node:22-bookworm-slim

# FFmpeg for HyperFrames, and the libraries headless Chrome needs.
RUN apt-get update && apt-get install -y --no-install-recommends \
      ffmpeg unzip ca-certificates fonts-liberation libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 libgbm1 \
      libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libasound2 libpango-1.0-0 libcairo2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY server/package.json server/package-lock.json ./server/
RUN cd server && npm ci --omit=dev

# chrome-headless-shell renders frames ~20x faster than full Chrome in screenshot mode.
RUN npx --yes @puppeteer/browsers install chrome-headless-shell@stable --path /opt/chrome \
    && ln -s "$(find /opt/chrome -type f -name chrome-headless-shell | head -1)" /usr/local/bin/chrome-headless-shell

COPY shared ./shared
COPY server ./server

ENV NODE_ENV=production REEL_CHROME=/usr/local/bin/chrome-headless-shell HYPERFRAMES_NO_TELEMETRY=1 DO_NOT_TRACK=1 REEL_DIR=/data/reels
WORKDIR /app/server
EXPOSE 8787
CMD ["node", "src/index.mjs"]
