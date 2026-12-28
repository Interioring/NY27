# Send to many (`/send`)

A sender adds people (CSV upload or typed lines, "name, number"), links their own WhatsApp
(QR code, or a linking code when they are on the same phone), and each person gets the film
with their own name as a video. Numbers not on WhatsApp are skipped.

## How it works

- **Three steps:** People (name and number in separate fields, or a CSV), WhatsApp (link), Sending. It
  starts by itself once linked: each number is checked and, when found, sent. People can be added while it runs.
- **Next waits for "Add person":** tapped with nobody on the list, or with someone typed but not added (who
  would be left out), it stays on the step, says so just above the button, and lights "Add person".
- **Reading a CSV** (`parseContacts` in `shared/contacts.ts`): headings are read word by word, so "Customer Name",
  "customer_name", "Mobile No." and "WhatsApp Number" all count. A name must have a letter in it, so a serial
  number is never one. Nothing is guessed: where the file doesn't say which column holds the names, the page asks
  for the headings "Name" and "Phone" instead of using a city, and an order number is never taken for a phone.
  A number's own country code counts whatever stands before its + (a hidden mark, an apostrophe, a bracket, "tel:"),
  and a cell that could be read two ways ("Phone 2: +65…") is left out. A + that is missing can't be known: Excel
  drops it from a number it doesn't keep as text, and the ten digits of `6591234567` then read as an Indian number.
  Names keep their accents however the file was saved (`decodeCsv`): UTF-8, Excel's plain "CSV" (Windows-1252) or
  its "Unicode Text". Plain CSV can't hold Telugu, Hindi or emoji: Excel writes ? for them, so a name with ?? in it is
  left out, and the page asks for the file as "CSV UTF-8".
  Every row left out is listed with its row number and the reason (no name, no phone number, listed twice, a number
  the spreadsheet mangled…), and goes from that list once the person is added by hand.
- **Unlinking:** while linked, the top of the page reads "Your WhatsApp is linked" with **Log out**. The page
  also unlinks by itself when the send finishes or the page closes. A link that ends any other way (idle, a
  sender restart, logged out on the phone) stops the send, and the page says so in the card's place.
- **The browser makes the videos**, one per name, so the page has to stay open. The server only sends.
- **`sender/`** is a small Node server (`app.ts` the API, `link.ts` WhatsApp through Baileys,
  `server.ts` the entry). It keeps no database and logs no names or numbers. WhatsApp sign-in keys
  sit in a temporary folder, and are deleted when the send finishes, the page closes, the link is
  idle for 15 minutes, or the server stops.
- **More than 100 people:** a list holds up to 500 (`MAX_LIST`) and goes out 100 a day (`MAX_CONTACTS`); the page says
  so under the list. When the day's sends are used up it unlinks, says "That's all for today" and offers **Save the
  remaining people**: a CSV of those still to go, to upload the next day, because the page keeps no contacts and doesn't
  know tomorrow who got it. People already sent to, or not on WhatsApp, are never in the file. Leaving or closing the
  page before saving it asks first. A send that stops for another reason offers the same file.
- Limits: 100 people per link, 100 videos a day per WhatsApp number (the day starts at 5:30 am India time; held in memory, so a restart
  resets it), 8–15 s between sends, 3 failures in a row stop the link, 6 new links an hour per address.

## The risk

Baileys is not an official WhatsApp API, and using it is against WhatsApp's terms. WhatsApp can
restrict or ban the **sender's own number**. The WhatsApp step warns of it above the button, and while the
QR or linking code is up: "Please don't spam. WhatsApp may block your number for 2 days or longer…". WhatsApp
gives no fixed length for a block. The pacing and limits lower the risk; they don't remove it.

## Try it locally (nothing is sent)

```bash
SENDER_FAKE=1 npm run sender                        # port 8787; numbers ending 0000 are "not on WhatsApp"
npm run dev                                         # dev looks for the sender at http://localhost:8787 by itself
```

Then "Send to many people at once" on a greeting you made. The dev server points at
`http://localhost:8787` unless `VITE_SENDER_URL` is set (`vite.config.ts`), and the button shows
only while that sender answers, so start the sender first or reload after starting it. Our own
sender (ny27-sender.interioring.com) refuses pages opened from localhost.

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

## Our server (ny27-sender.interioring.com)

The sender runs in Docker on our server, 150.241.247.124, behind that server's Caddy, at
https://ny27-sender.interioring.com. The site stays on Cloudflare (https://ny27.interioring.com, and
diwali2026.interioring.com for links already shared). Production builds point at it by default
(`vite.config.ts`; set `VITE_SENDER_URL=` empty to leave the feature out). The page offers
"Send to many" only while `GET /health` answers within 3 s (`useSenderOnline`, `src/lib/senderProbe.ts`).
`/send` says it isn't available otherwise.

- Files: `deploy/sender/`, copied to `/opt/ny27` (owned by `deploy`): `compose.yaml` (the container
  `ny27-sender` on the network `interioring_default`, no published port), `deploy.sh`, `.env` (mode 600,
  from `env.example`: `SENDER_ORIGINS` and the other settings above). `ny27.caddy` sits in
  `/opt/interioring/infra/compose/caddy/sites/` (kept across that stack's deploys). Run
  `caddy validate` before a reload: a broken file stops every site on the server.
- CI/CD: `.github/workflows/sender.yml`, on main when `sender/`, `shared/` or the lock file changes.
  It runs the sender's tests, pushes `ghcr.io/interioring/ny27-sender:<sha>`, and runs `deploy.sh <image>`
  over SSH as `deploy`. That script waits for the health check and puts the last good image back if it
  fails. The secrets `DEPLOY_HOST`, `DEPLOY_SSH_KEY` (a key used only for NY27) and `DEPLOY_KNOWN_HOSTS`
  are in the GitHub environment `ny27-sender`. The server logs in to GHCR with the job's own token, in
  `/opt/ny27/.docker`, never in `~/.docker` (the other stack's login).
- By hand: `ssh deploy@150.241.247.124 /opt/ny27/deploy.sh rollback`, or `deploy.sh <image>`
  (a `:local-*` tag built on the server is not pulled).
- `.github/workflows/ci.yml` runs the type checks and tests on every PR and on main.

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
