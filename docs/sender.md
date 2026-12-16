# Send to many (`/send`)

A sender adds people (CSV upload or typed lines, "name, number"), links their own WhatsApp
(QR code, or a linking code when they are on the same phone), and each person gets the film
with their own name as a video. Numbers not on WhatsApp are skipped.

## How it works

- **Three steps:** People (name and number in separate fields, or a CSV), WhatsApp (link), Sending. It
  starts by itself once linked: each number is checked and, when found, sent. People can be added while it runs.
- **Unlinking:** while linked, the top of the page reads "Your WhatsApp is linked" with **Log out**. The page
  also unlinks by itself when the send finishes or the page closes. A link that ends any other way (idle, a
  sender restart, logged out on the phone) stops the send, and the page says so in the card's place.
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

## The whole app in one image

`docker/full.Dockerfile` holds the whole app: the website, a local database, this sender, and the bulk
sender with its own Chrome. It is published as `ghcr.io/satya-sathvik/ny2027` (Intel/AMD and Apple Silicon)
and runs with one command. Everything is on one port, 5173: "Send to many" calls this sender at `/sender/` on
the same address (`SENDER_ORIGINS=local`), so another port on the computer's side (`-p 127.0.0.1:8080:5173`)
needs no rebuild. How to run, update and rebuild it: [docker.md](docker.md).
