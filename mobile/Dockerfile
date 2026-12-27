# Active Node.js LTS on Debian (slim), matching backend/Dockerfile
FROM docker.io/library/node:26-slim AS base

WORKDIR /app
# Non-root `node` user (UID/GID 1000) so dev files stay owned by the host user
RUN chown node:node /app

FROM base AS deps

USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

FROM deps AS dev

ENV NODE_ENV=development
ENV EXPO_NO_TELEMETRY=1

COPY --chown=node:node . .

EXPOSE 8081

CMD ["npx", "expo", "start", "--host", "lan", "--port", "8081"]
