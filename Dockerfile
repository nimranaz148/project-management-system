# ---- ProjectCamp API (Express + Socket.io + BullMQ) ----
FROM node:22-alpine AS base
WORKDIR /app
ENV NODE_ENV=production

# Install only production dependencies (cached layer)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY src ./src
COPY scripts ./scripts

# Run as the unprivileged "node" user
USER node
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-8000}/api/v1/healthcheck || exit 1

CMD ["node", "src/index.js"]
