FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends poppler-utils ca-certificates \
 && rm -rf /var/lib/apt/lists/* && mkdir -p /app/data && chown node:node /app/data
WORKDIR /app
COPY --from=build /app/dist dist
COPY server/ server/
COPY scripts/ scripts/
COPY src/engine.ts src/samples.json src/
COPY package.json LICENSE ./
USER node
ENV EVIA_CONTAINER=1 DATA_DIR=/app/data
EXPOSE 8787
CMD ["node","server/main.mjs"]
