# The whole app in one image, run with one command (docs/docker.md): the website with a local database,
# "Send to many" (/send), and the bulk sender (send desk + greeting bot) with Google Chrome and a WhatsApp
# window watched in a browser tab. One port (5173) and one volume (/data).
#   docker build -f docker/full.Dockerfile -t ny2027-full .
#   docker run -d --name ny2027 --restart unless-stopped --stop-timeout 60 -p 127.0.0.1:5173:5173 -v ny2027:/data ny2027-full
# For both kinds of computer at once (Intel/AMD and Apple Silicon): docker buildx build --platform linux/amd64,linux/arm64 ...

# The website is built on this machine's own processor: its files are the same everywhere,
# and building under emulation is slow.
FROM --platform=$BUILDPLATFORM node:24-slim AS site
# Where the page finds the sender: /sender on the page's own address, which the image's front door
# (docker/start.mjs) passes on to the sender.
ARG SENDER_URL=/sender
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN VITE_SENDER_URL=$SENDER_URL npx vite build

FROM node:24-slim
ARG TARGETARCH
LABEL org.opencontainers.image.title="New Year 2027 by Interioring" \
      org.opencontainers.image.description="The website, Send to many and the bulk WhatsApp sender, on one computer" \
      org.opencontainers.image.source="https://github.com/Satya-Sathvik/NY27"
# For the bulk sender: Google Chrome (its H.264 encoder makes the videos, and WhatsApp Web runs in it),
# a screen for its WhatsApp window that a browser tab can watch (Xvfb, x11vnc, noVNC), ffmpeg (Chrome on
# Linux has no AAC encoder, so scripts/lib/video.mjs adds the music with it), and fonts for names in any
# script and for emoji.
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates wget xvfb x11vnc novnc websockify ffmpeg fonts-noto-core fonts-noto-color-emoji \
 && wget -q -O /tmp/chrome.deb "https://dl.google.com/linux/direct/google-chrome-stable_current_${TARGETARCH}.deb" \
 && apt-get install -y --no-install-recommends /tmp/chrome.deb \
 && rm -f /tmp/chrome.deb && rm -rf /var/lib/apt/lists/*
WORKDIR /app
# /data holds everything the app keeps: the database, the WhatsApp sign-in, the contacts sheet and the records.
RUN chown node:node /app && mkdir -p /data && chown node:node /data \
 && mkdir -p /tmp/.X11-unix && chmod 1777 /tmp/.X11-unix
USER node
ENV CI=true WRANGLER_SEND_METRICS=false TZ=Asia/Kolkata DISPLAY=:99 CHROME_PATH=/usr/bin/google-chrome-stable \
    WHATSAPP_PROFILE_DIR=/data/whatsapp
# A copy on one computer or its network: any page from there may use the sender (isLocalOrigin),
# and a few failed tries to link don't lock the person out for an hour.
ENV SENDER_ORIGINS=local SENDER_STARTS_PER_HOUR=30

COPY --chown=node:node package.json package-lock.json ./
RUN npm ci && npm cache clean --force

COPY --chown=node:node . .
COPY --from=site --chown=node:node /app/dist ./dist
# Where the build says the Worker is: the preview server starts from it.
COPY --from=site --chown=node:node /app/.wrangler/deploy ./.wrangler/deploy
# The local database lives in /data with the rest (start.mjs makes /data/database).
RUN ln -s /data/database .wrangler/state
VOLUME /data

# The website, /sender, the send desk at /desk/ and its WhatsApp window at /screen/: all on 5173.
EXPOSE 5173
CMD ["node", "docker/start.mjs"]
