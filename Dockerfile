# Docker container for the Vidya Library OpenWA WhatsApp worker (for SnapDeploy / Render)
# Next.js frontend + API routes deploy separately to Vercel.
FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    NODE_ENV=production \
    PUPPETEER_SKIP_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium

RUN apt-get update && apt-get install -y --no-install-recommends \
    chromium \
    ca-certificates \
    fonts-liberation \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install only the modular OpenWA runtime packages (lightweight, no Next.js/zstd weight)
RUN npm install --no-save --omit=dev \
    @open-wa/core@5.15.2 \
    @open-wa/client@5.15.2 \
    @open-wa/driver-puppeteer@5.15.2

COPY scripts/openwa-background.mjs ./scripts/openwa-background.mjs

ENV OPENWA_HOST=0.0.0.0 \
    PORT=10000 \
    NODE_OPTIONS="--max-old-space-size=192"
EXPOSE 10000

CMD ["node", "scripts/openwa-background.mjs"]
