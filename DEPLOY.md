# TERSUN on your own server

One program runs everything: the website, the CMS (admin), and the database (a single SQLite file). No outside
services, no accounts with anyone. Every device signs in to the same server, so an agent's offer on an iPad
reaches the manager's PC within a second.

- **Website**: `https://your-domain/`
- **CMS / sales app**: `https://your-domain/admin`. On an iPad, open it in Safari, then Share → *Add to Home Screen*.
- **Data**: the folder `data/`, which holds `tersun.db` (the database), `files/` (pictures uploaded or taken in the
  CMS), and `backups/` (a copy of the database every day; the last 14 are kept)

What the server needs: Linux (any VPS or your own machine), 1 CPU, 1 GB RAM, a domain pointing to it
(DNS A record), and ports 80 and 443 open.

---

## Option A: Docker (recommended)

```bash
git clone https://github.com/ariongj/tersun.git && cd tersun
git checkout claude/tersun-company-setup-5a6sj8
cp .env.example .env
nano .env                 # DOMAIN=your-domain.com, optionally ADMIN_EMAIL / ADMIN_NAME / ADMIN_PASSWORD
docker compose up -d --build
docker compose logs tersun | grep "owner login"     # the first login (if you left ADMIN_PASSWORD empty)
```

Caddy (included) gets the HTTPS certificate automatically. Open `https://your-domain/admin` and sign in.

**Update to a new version:** `git pull && docker compose up -d --build`. The data stays in the `tersun-data` volume.

## Option B: plain Node.js (no Docker)

Needs **Node.js 22.13 or newer** (the database is built into Node).

```bash
git clone https://github.com/ariongj/tersun.git /opt/tersun && cd /opt/tersun
git checkout claude/tersun-company-setup-5a6sj8
npm ci
SITE_ORIGIN=https://your-domain.com npm run build:all
ADMIN_EMAIL=you@your-domain.com ADMIN_PASSWORD='a-strong-password' npm start      # first start, then Ctrl+C
```

To run it permanently, use `deploy/tersun.service` (systemd):

```bash
sudo useradd --system --home /opt/tersun tersun && sudo chown -R tersun /opt/tersun
sudo cp deploy/tersun.service /etc/systemd/system/ && sudo systemctl enable --now tersun
```

For HTTPS, put Caddy (`deploy/Caddyfile`, with `tersun:3000` changed to `127.0.0.1:3000`) or nginx
(`deploy/nginx.conf` + `certbot --nginx`) in front.

After building, the server needs only `dist/` and `dist-server/server.mjs`; no `node_modules` at run time.

---

## First steps after installing

1. **Sign in** as the owner. The e-mail and password are in the log and in `data/FIRST-LOGIN.txt`. Change the
   password (avatar menu → *Change password*), then delete that file.
2. **Settings → Staff**: replace the demo team with your people (name, work e-mail, role). For each person, click
   **Give access**: it generates a password you hand over in person. Agents get the role *Agjent shitjesh*.
3. **Settings → Data → Delete demo data**: removes the demo orders, offers, requests, appointments and customers.
   Products, pages and settings stay for you to edit.
4. **Sales → Price formula**: enter the real prices. **Settings → General**: company details, address, phone.

## How it behaves

- **Roles are enforced by the server**, not just hidden in the menu. An agent sees and edits only their own
  offers and cannot change prices, products or settings.
- **Offline**: an iPad without internet keeps working. Changes wait on the device (the cloud icon in the top bar
  shows how many) and go out when the connection is back.
- **Two people at once**: edits to different records never overwrite each other. On the same record, the last
  save wins.
- **Signing out** removes the company data from that device. Removing someone's access (Staff → *Remove access*)
  or deactivating them signs them out everywhere at once.
- **Website visitors** get only the public catalogue and content. Orders, requests and newsletter sign-ups are
  priced and numbered on the server and appear in the CMS immediately. Card payments are not connected to a bank:
  a "card" order is stored as *payment pending*.

## Commands

```bash
npm start                                   # run (or: docker compose up -d)
node dist-server/server.mjs password e@x.com   # set / reset someone's password (asks for it)
node dist-server/server.mjs backup          # write a backup now
```

With Docker, prefix the commands with `docker compose exec tersun`, for example
`docker compose exec tersun node dist-server/server.mjs password e@x.com`.

## Backups and restore

Every day the server writes `data/backups/tersun-YYYY-MM-DD.db`. Copy the `data/` folder to another machine
regularly (for example with a nightly `rsync`).

To restore: stop the server, then replace `data/tersun.db` with a backup and delete `data/tersun.db-wal` and
`data/tersun.db-shm`. Start the server again.

## Settings (environment variables)

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `3000` | Port the server listens on |
| `HOST` | `0.0.0.0` | Address to listen on (`127.0.0.1` behind a proxy on the same machine) |
| `DATA_DIR` | `./data` | Where the database, files and backups live |
| `TRUST_PROXY` | off | `1` behind Caddy/nginx: read the visitor address and HTTPS from the proxy |
| `ADMIN_EMAIL`, `ADMIN_NAME`, `ADMIN_PASSWORD` | — | The owner's login, used only on the very first start |
| `SITE_ORIGIN` (build) | — | The public address, used in links for Google and WhatsApp previews |
