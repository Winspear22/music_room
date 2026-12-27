# Active Node.js LTS on Debian (slim)
FROM docker.io/library/node:26-slim AS base

WORKDIR /app
# Give ownership of /app to the built-in non-root `node` user (UID/GID 1000)
# so dev containers don't write root-owned files into the ./backend bind mount (dist/, migrations/).
RUN chown node:node /app

# Install dependencies deterministically from package-lock.json
FROM base AS deps

# Run as non-root `node` (1000:1000) so /app/node_modules is also writable in dev (`npm install`).
# Note: if a Linux host uses a different UID than 1000, adapt node's UID or run with matching UID.
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci

# Development stage (hot-reload via bind mount)
FROM deps AS dev

ENV NODE_ENV=development

# Inherits USER node from `deps`: dist/ and generated migrations stay owned by UID/GID 1000.
COPY --chown=node:node . .

EXPOSE 3000

CMD ["npm", "run", "start:dev"]

# Build stage for production
FROM deps AS builder

COPY --chown=node:node . .
RUN npm run build

# Production stage
FROM base AS prod

ENV NODE_ENV=production

COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder --chown=node:node /app/dist ./dist

USER node

EXPOSE 3000

CMD ["node", "dist/main.js"]
