# ── Stage 1: Build React client ──────────────────────────────────────────────
FROM node:20-alpine AS client-build

WORKDIR /app/client
COPY client/package*.json ./
RUN npm install --legacy-peer-deps
COPY client/ ./
RUN npm run build

# ── Stage 2: Production server ────────────────────────────────────────────────
FROM node:20-alpine AS production

WORKDIR /app

# Server dependencies
COPY server/package*.json ./server/
RUN cd server && npm install --omit=dev

# Server source
COPY server/ ./server/

# React build
COPY --from=client-build /app/client/build ./client/build

# Data directory for SQLite
RUN mkdir -p /app/data

WORKDIR /app/server

# Seed the database on first start
ENV NODE_ENV=production
ENV PORT=5000
ENV DB_PATH=/app/data/lekhavaani.db

EXPOSE 5000

# Start: seed if DB missing, then launch server
CMD ["sh", "-c", "[ -f /app/data/lekhavaani.db ] || node seed.js && node index.js"]
