# New Year 2027 on your own computer (Docker)

The whole app is one Docker image, started with one command on Windows, a Mac (Intel or Apple Silicon) or Linux. It includes:

- **The website**: the maker with all twenty-seven films, the business studio, `/team`, `/stats` and video downloads, with its own database on this computer.
- **Send to many** (`/send`): link your WhatsApp on the page and send each person their own video.
- **The bulk sender** (the send desk and the greeting bot, see [bulk-sender.md](bulk-sender.md)): go through your contacts one at a time, and the bot makes each person's video and sends it from your WhatsApp.

## Start it

Install **Docker Desktop** and start it. Then, in a terminal (on Windows, PowerShell or Command Prompt):

```bash
docker run -d --name ny2027 --restart unless-stopped --stop-timeout 60 -p 127.0.0.1:5173:5173 -v ny2027:/data ghcr.io/satya-sathvik/ny2027
```

The first time, Docker downloads the image (about 800 MB). After about 20 seconds, open:

| Address | What it is |
|---|---|
| http://localhost:5173 | The website. "Send to many" is on a greeting you made. |
| http://localhost:5173/desk/ | The bulk sender. |

It starts again by itself whenever Docker Desktop starts. `docker logs -f ny2027` shows what it's doing.

## The bulk sender

1. **Your contacts.** At http://localhost:5173/desk/, upload a CSV file. It can be your contacts sheet (columns as in [bulk-sender.md](bulk-sender.md)) or a contacts export from your phone, which is turned into a sheet for you. **New contacts list** in the desk replaces it later.
2. **WhatsApp.** In the desk, press **WhatsApp window** (top right). WhatsApp Web opens in that tab. On your phone, go to WhatsApp → Settings → Linked devices → Link a device, and scan the QR code. You only do this once: the sign-in is kept until you unlink it on the phone.
3. **Go through your contacts**: **S** to send (check the name, wish and message), **K** to skip. The bot makes each video and sends it, about 5 seconds apart, with a 2-minute break after every 30. Everything else works as in [bulk-sender.md](bulk-sender.md).
4. **Files** in the desk has the contacts sheet with every outcome, the sent log (the exact WhatsApp text for each person), and the videos for people the bot couldn't send to (no number, or not on WhatsApp), so you can send those yourself.

The bulk sender makes its greetings on the **live site** (https://diwali2026.interioring.com), so the link in each WhatsApp message opens for the person who gets it. Each video goes out as a file on WhatsApp. Putting the videos online as well (a video link in the sheet) needs a Cloudflare API token with R2 edit rights on the Interioring account: add `-e CLOUDFLARE_API_TOKEN=<token>` to the `docker run` command.

### Be careful

- **Your WhatsApp number.** Automated sending can get a number restricted, especially by people who haven't saved it. If WhatsApp shows a warning, send more slowly (below).
- When you're done, remove the device from WhatsApp → Settings → Linked devices on your phone.

## Good to know

- **Greetings made on the website here** are saved on this computer, so their links (`http://localhost:5173/g/…`) open only here. The videos you download or send work everywhere.
- **Stop:** `docker stop ny2027` (a WhatsApp send in progress finishes first). **Start:** `docker start ny2027`.
- **A newer version:** `docker pull ghcr.io/satya-sathvik/ny2027`, then `docker rm -f ny2027` and the `docker run` command again. Everything kept is in the `ny2027` volume, so it stays.
- **Remove it all:** `docker rm -f ny2027`, then `docker volume rm ny2027` (this deletes the greetings, the WhatsApp sign-in and the records).
- **"failed to connect to the docker API"** (or "Cannot connect to the Docker daemon"): Docker Desktop isn't running. Open it (on a Mac: `open -a Docker`), wait until it says "Engine running", and run the command again. If the Mac says there is no application named Docker, install Docker Desktop first.
- **"Port is already allocated"**: another program uses 5173. Use another port on your side: `-p 127.0.0.1:8080:5173`, then open http://localhost:8080.
- **Settings**: add them to `docker run` as `-e NAME=value`, before the image name.
  - `DESK_FROM`: the default "With love" name.
  - `BULK_SEND=off`: make videos only.
  - `BULK_ARGS="--gap 30-75 --batch 25"`: send more slowly.
  - `BULK_ARGS="--warm-up --gap 30-75 --batch 25"`: for a number that hasn't sent in bulk before. 20 people on the first day, more each day ([bulk-sender.md](bulk-sender.md)).
  - `BULK_SITE=http://localhost:5173`: try the bulk sender on this copy instead of the live site. The links then open only here.
  - Or use `docker/compose.yml`, which lists them all: `docker compose up -d`.

## For whoever builds and publishes the image

From the project folder, on a computer with Docker Desktop:

```bash
# One image for both kinds of computer (Intel/AMD and Apple Silicon); Docker picks the right one.
docker login ghcr.io -u <github-user>      # a GitHub token with write:packages
docker buildx build --platform linux/amd64,linux/arm64 -f docker/full.Dockerfile -t ghcr.io/satya-sathvik/ny2027:latest --push .
```

The package is public (since 16 Dec 2026), so anyone can download the image without signing in; a push updates it in place. A new package on GitHub starts private: if it is ever made again, change its visibility under GitHub → your profile → Packages → ny2027 → Package settings, or everyone who runs it needs `docker login ghcr.io` with a GitHub token that has read:packages. The image contains the app's source code; this repository is public already.

Without a registry, send the image as a file instead: `docker save ghcr.io/satya-sathvik/ny2027 | gzip > ny2027.tar.gz`. On the other computer, run `docker load -i ny2027.tar.gz`, then the same `docker run` command.

What's inside, and why:

- `docker/start.mjs` starts everything behind one front door on 5173:
  - the website (`vite preview`, the Worker in workerd), with `/sender/` going to the sender;
  - the send desk at `/desk/`, which starts once `/data/diwali-contacts.csv` exists, plus the upload page `/desk/list` and the downloads `/desk/files`;
  - the WhatsApp window at `/screen/` (Xvfb, x11vnc and noVNC, with a password made new at each start, carried by the desk's button).
  - `/desk/` and `/screen/` answer only to localhost and 127.0.0.1, and the window's WebSocket only to a page from them.
  - It applies the database migrations first.
  - The bulk sender runs with `--base $BULK_SITE`, and with `--no-upload` when there's no Cloudflare token.
- Everything kept is in `/data` (`VOLUME`): `database/` (linked from `/app/.wrangler/state`), `whatsapp/` (`WHATSAPP_PROFILE_DIR`), `diwali-contacts.csv` and `bulk-out/`.
- Chrome on Linux has no AAC encoder. Since 30 Dec 2026 the site brings its own (`src/export/sound.ts`); a site from before then would make silent videos in the container, so the stand-in below stays. `scripts/lib/video.mjs` gives the bot's Chrome a stand-in AAC encoder that keeps the site's score, and ffmpeg adds it to the MP4. This happens only on Linux with ffmpeg; on a Mac or Windows PC, Chrome encodes the AAC itself.
