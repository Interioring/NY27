# The whole app for showing on one computer: website, a local database and the sender.
# It is a test copy, not a production deployment (docs/sender.md).
#   docker build -f docker/full.Dockerfile -t ny2027-full .
# For an Apple Silicon Mac, add --platform linux/arm64.

# The website is built on this machine's own processor: its files are the same everywhere,
# and building under emulation is slow. The page calls the sender on port 8787.
FROM --platform=$BUILDPLATFORM node:24-slim AS site
# Where the page will find the sender: the address the browser uses, so the host port you publish
# 8787 on. Change it (--build-arg SENDER_URL=http://localhost:8788) when another program already
# has port 8787, and give `docker run` the site's address as -e SENDER_ORIGINS (docs/sender.md).
ARG SENDER_URL=http://localhost:8787
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN VITE_SENDER_URL=$SENDER_URL npx vite build

FROM node:24-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN chown node:node /app
USER node
ENV CI=true WRANGLER_SEND_METRICS=false

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci && npm cache clean --force

COPY --chown=node:node . .
COPY --from=site --chown=node:node /app/dist ./dist
# Where the build says the Worker is: the preview server starts from it.
COPY --from=site --chown=node:node /app/.wrangler/deploy ./.wrangler/deploy

EXPOSE 5173 8787
CMD ["node", "docker/start.mjs"]
