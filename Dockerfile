# TERSUN — website + CMS + data in one container.
#   docker compose up -d --build        (see DEPLOY.md)
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# the public address of the site (links in Google / WhatsApp previews)
ARG SITE_ORIGIN=http://localhost:3000
ENV SITE_ORIGIN=$SITE_ORIGIN BASE_PATH=/
RUN npm run build:all

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0 DATA_DIR=/data STATIC_DIR=/app/dist NODE_OPTIONS=--disable-warning=ExperimentalWarning
COPY --from=build /app/dist ./dist
COPY --from=build /app/dist-server ./dist-server
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1
CMD ["node", "dist-server/server.mjs"]
