# F18 Cockpit – Produktions-Image (zweistufig)

# 1) Abhängigkeiten installieren. better-sqlite3 und argon2 laden normalerweise
#    vorkompilierte Binärdateien; falls nicht verfügbar, wird hier kompiliert.
FROM node:22-bookworm-slim AS deps
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# 2) Schlankes Laufzeit-Image ohne Compiler
FROM node:22-bookworm-slim
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY package.json ./
COPY src ./src
COPY public ./public
COPY scripts ./scripts

# Daten- und Website-Ordner; der Container läuft als Nutzer "node" (UID 1000)
RUN mkdir -p /data /sites /backups && chown -R node:node /data /sites /backups
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
