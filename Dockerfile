FROM node:24-bookworm-slim AS build
WORKDIR /game
COPY package.json package-lock.json ./
RUN npm ci --include=dev --no-audit --no-fund
COPY . .
ARG VITE_ASSET_BASE=https://hoainam2k5.github.io/Monopoly_game
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:24-bookworm-slim
WORKDIR /game
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 COOKIE_SECURE=1 DB_PATH=/data/game.sqlite SQLITE_BACKUP=1
RUN mkdir /data && command -v setpriv
COPY --from=build /game/node_modules ./node_modules
COPY --from=build /game/dist ./dist
COPY package.json server.ts auth.ts shared.ts engine.ts bot.ts data.ts currency.ts ./
EXPOSE 3000
# A fresh volume replaces the image's /data directory at runtime.
# Grant write access only to the game's data directory, then drop privileges.
CMD ["sh", "-ec", "chown node:node /data && exec setpriv --reuid=node --regid=node --init-groups node server.ts"]
