# Docker container for the Vidya Library OpenWA WhatsApp worker (for SnapDeploy / Render)
# Next.js frontend + API routes deploy separately to Vercel.
FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive \
    NODE_ENV=production \
    PUPPETEER_CACHE_DIR=/app/.cache/puppeteer

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    fonts-liberation \
    libasound2 \
    libatk-bridge2.0-0 \
    libatk1.0-0 \
    libc6 \
    libcairo2 \
    libcups2 \
    libdbus-1-3 \
    libdrm2 \
    libexpat1 \
    libfontconfig1 \
    libgbm1 \
    libgcc1 \
    libglib2.0-0 \
    libgtk-3-0 \
    libnspr4 \
    libnss3 \
    libpango-1.0-0 \
    libpangocairo-1.0-0 \
    libstdc++6 \
    libx11-6 \
    libx11-xcb1 \
    libxcb1 \
    libxcomposite1 \
    libxcursor1 \
    libxdamage1 \
    libxext6 \
    libxfixes3 \
    libxi6 \
    libxkbcommon0 \
    libxrandr2 \
    libxrender1 \
    libxss1 \
    libxtst6 \
    wget \
    unzip \
    xdg-utils \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install only the modular OpenWA packages needed by the WhatsApp HTTP worker
RUN npm install --no-save --omit=dev \
    @open-wa/core@5.15.2 \
    @open-wa/client@5.15.2 \
    @open-wa/driver-puppeteer@5.15.2 \
    mongodb@7.10.0

# Pre-provision the exact Chrome version matched to @open-wa/driver-puppeteer
RUN node -e "import('@open-wa/driver-puppeteer').then(async m => { const p = await m.ensureBrowser({ browser: { download: 'auto', cacheDirectory: '/app/.cache/puppeteer' } }); console.log('Chrome provisioned:', p); }).catch(e => { console.error(e); process.exit(1); })"

COPY scripts/openwa-background.mjs ./scripts/openwa-background.mjs

ENV OPENWA_HOST=0.0.0.0 \
    PORT=10000 \
    NODE_OPTIONS="--max-old-space-size=192"
EXPOSE 10000

CMD ["node", "scripts/openwa-background.mjs"]
