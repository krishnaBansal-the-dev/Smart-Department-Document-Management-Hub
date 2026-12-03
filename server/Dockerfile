FROM node:22-bookworm-slim AS frontend
WORKDIR /build/client
COPY client/package*.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY --chown=node:node server/ ./
ENV TESSDATA_PATH=/app/server/assets EMBEDDING_CACHE_DIR=/app/server/assets/models EMBEDDING_MODEL=Xenova/all-MiniLM-L6-v2
RUN node scripts/fetchOcrAssets.js && node scripts/downloadModel.js && mkdir -p data/uploads && chown -R node:node /app
COPY --from=frontend --chown=node:node /build/client/dist /app/client/dist
USER node
EXPOSE 3000
CMD ["node", "src/index.js"]
