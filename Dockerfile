FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production KACHI_CONTAINER=1 KACHI_HOST=0.0.0.0 KACHI_DATA_DIR=/app/data
RUN mkdir /app/data && chown node:node /app/data && chmod 700 /app/data
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
COPY scripts ./scripts
COPY lib ./lib
COPY app/api ./app/api
COPY drizzle ./drizzle
USER node
EXPOSE 3000
CMD ["node","--experimental-strip-types","scripts/local-server.ts","--production"]
