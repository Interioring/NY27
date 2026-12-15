# Send to many (`/send`)

A sender adds people (CSV upload or typed lines, "name, number"), links their own WhatsApp
(QR code, or a linking code when they are on the same phone), and each person gets the film
with their own name as a video. Numbers not on WhatsApp are skipped.

## How it works

- **Three steps:** People (name and number in separate fields, or a CSV), WhatsApp (link), Sending. It
  starts by itself once linked: each number is checked and, when found, sent. People can be added while it runs.
- **The browser makes the videos**, one per name, so the page has to stay open. The server only sends.
- **`sender/`** is a small Node server (`app.ts` the API, `link.ts` WhatsApp through Baileys,
  `server.ts` the entry). It keeps no database and logs no names or numbers. WhatsApp sign-in keys
  sit in a temporary folder, and are deleted when the send finishes, the page closes, the link is
  idle for 15 minutes, or the server stops.
- Limits: 100 people per send, 100 videos a day per WhatsApp number (held in memory, so a restart
  resets it), 8–15 s between sends, 3 failures in a row stop the link, 6 new links an hour per address.

## The risk

Baileys is not an official WhatsApp API, and using it is against WhatsApp's terms. WhatsApp can
restrict or ban the **sender's own number**. The page says so above a line that linking confirms it. The
pacing and limits lower the risk; they don't remove it.

## Try it locally (nothing is sent)

```bash
SENDER_FAKE=1 npm run sender                        # port 8787; numbers ending 0000 are "not on WhatsApp"
VITE_SENDER_URL=http://localhost:8787 npm run dev   # then "Send to many people at once" on a greeting you made
```

(PowerShell: `$env:SENDER_FAKE="1"; npm run sender`.) Without `SENDER_FAKE` it links a real WhatsApp.

## Hosting

It needs an always-on server with Node 24 and HTTPS. Cloudflare Workers, Vercel and GitHub Pages
can't run it. Run one instance only (links live in memory): `npm ci`, then `npm run sender`.

| Setting | Default | |
| --- | --- | --- |
| `PORT` | 8787 | |
| `SENDER_ORIGINS` | http://localhost:5173 | The site's addresses, comma separated |
| `SENDER_TRUST_PROXY` | off | `1` behind a proxy that sets `X-Forwarded-For` |
| `SENDER_GAP` | 8-15 | Seconds between sends |
| `SENDER_DAILY_LIMIT` | 100 | |
| `SENDER_MAX_SESSIONS` | 20 | People linked at once |
| `SENDER_DIR` | the temp folder | Wiped when the server starts |

Then build the site with `VITE_SENDER_URL=https://<the server>`. Without it, `/send` and its
buttons don't appear, so today's builds are unchanged.

## Docker

The image holds only the sender; the website is built and hosted as before. `.dockerignore` lets in
`package.json`, the lock file, `sender/` and `shared/`, so secrets and contact lists can't get into it.

```bash
docker build -f sender/Dockerfile -t ny2027-sender .
docker run -d --restart unless-stopped -p 8787:8787 -e SENDER_ORIGINS=https://your-site ny2027-sender
```

To move it to another server, push it to a registry (`docker tag`, `docker push`), or without one:
`docker save ny2027-sender -o sender.tar`, copy the file, then `docker load -i sender.tar`.
Build with `--platform linux/arm64` for an ARM server. Put HTTPS in front, and run one copy.

## The whole app in one image (to show someone)

`docker/full.Dockerfile` holds the website, a local database and the sender. It is a test copy for one
computer: greeting links and the links in captions point to `localhost`, so they open nowhere else.

```bash
docker build -f docker/full.Dockerfile -t ny2027-full .
docker run -d --name ny2027 -p 127.0.0.1:5173:5173 -p 127.0.0.1:8787:8787 ny2027-full
```

It contains the app's source, so share it privately (`docker save`), never on a public repository.

**If "Send to many" doesn't work in the container**, another program probably has port 5173 or 8787 (for
example `npm run dev` or `npm run sender` on the same computer). Docker publishes on `127.0.0.1` only, while
those programs listen on IPv6 (`[::1]`, `[::]`), so both run side by side and a browser's `localhost` goes to
the one that isn't the container: the page you open, or the sender it calls, is not the image's. Check with
`netstat -ano | findstr ":5173 :8787"` (Windows) or `lsof -i :5173 -i :8787`. Either stop those programs, or use
free ports. The page's sender address is fixed when the image is built, and the sender only accepts the
site's exact address, so give both:

```bash
docker build -f docker/full.Dockerfile --build-arg SENDER_URL=http://localhost:8788 -t ny2027-full .
docker run -d --name ny2027 -p 127.0.0.1:5174:5173 -p 127.0.0.1:8788:8787 -e SENDER_ORIGINS=http://localhost:5174 ny2027-full
# then open http://localhost:5174 (not 127.0.0.1: that is a different origin and the sender refuses it)
```

A wrong address shows "Couldn't reach the sender": the page can't tell a closed port from a refused origin.

One file for Intel/AMD computers and Apple Silicon Macs alike:

```bash
docker build --platform linux/amd64,linux/arm64 -f docker/full.Dockerfile -t ny2027-full:all .
docker save ny2027-full:all -o ny2027-full-all.tar
```
