# Harbor Fetch

A private browser dashboard for submitting magnets, direct torrent URLs and
`.torrent` files to qBittorrent. It follows progress automatically and serves
completed files from a dedicated storage directory. Files retain their original quality.

## Install the Swarm CLI

Install Node.js 22.13 or later, Git, and the GitHub CLI. This repository is
private, so sign in with a GitHub account that has access. Run these commands
in macOS Terminal or Windows PowerShell:

```sh
gh auth login
gh repo clone YadurajManu/harbor-fetch
cd harbor-fetch
npm install --global ./web/public/releases/swarm-fetch-cli-0.2.0.tgz
swarm --version
swarm setup
swarm
```

If you have access to a running Swarm website, you can also download the
package from `/install` and run `npm install --global ./swarm-fetch-cli-0.2.0.tgz`
from your download directory. See the [CLI guide](cli/README.md) for engine
setup, keyboard shortcuts, and `--no-animation`.

## Install and run

1. Install [qBittorrent](https://www.qbittorrent.org/download) 5.x and
   [Node.js](https://nodejs.org/) 22 or newer.
2. Open qBittorrent and enable **Web User Interface (Remote control)** in its
   settings. Prefer a Web UI bound to `127.0.0.1` on port `8080`. Set a Web UI
   username and password. Keep qBittorrent running.
3. Run `./start.sh` from this repository and enter the qBittorrent password when
   prompted. The default username is `admin`. Set `QB_USER` if yours differs or
   `QB_URL` for a different Web UI port.
4. Open [Harbor Fetch](http://127.0.0.1:4173). Paste a magnet or direct torrent
   URL, or choose a `.torrent` file. Click **Add transfer**. When it finishes, open **Files** and select a file to
   download it.

Both processes run on the same host and read the same disk. An attached drive
works too. For example, run
`DOWNLOAD_ROOT="/Volumes/Media/Harbor" ./start.sh`. The available capacity is
the free space on that disk. Harbor submissions use this directory and start automatically.

## Access from Ethernet, Wi-Fi or a hotspot

When using the app on its host, the loopback URL is independent of which network
interface is connected. qBittorrent still needs an internet connection that can
reach the swarm. The app uses the system routing table and makes no changes to
DNS, adapters, proxy settings, or the qBittorrent listening port.

For Seedr-style remote use, run both programs on a computer that can reach
BitTorrent peers. A home computer with an attached drive works. Keep both
programs running and disable sleep when it should accept transfers.

For private HTTPS access from another device, install Tailscale on both devices
and sign in to the same tailnet. Run `tailscale serve --bg http://127.0.0.1:4173`
on the host and note the HTTPS URL it prints. Stop Harbor and restart it with
that exact URL as `HARBOR_PUBLIC_URL`, without a trailing path, and set a strong
`HARBOR_PASSWORD` using your secret environment or an interactive shell prompt.
Open the HTTPS URL from the other device and sign in as `harbor` with that
password. Keep Harbor bound to loopback and use Serve for private access.

See the [Tailscale Serve guide](https://tailscale.com/kb/1242/tailscale-serve).
Run `tailscale serve reset` on a dedicated Harbor host to clear its Serve
configuration if you no longer want remote access.

## Troubleshooting stalled transfers

If a magnet stays on fetching metadata, check the qBittorrent execution log.
On the tested Mac, listening on TCP port 443 failed with permission denied.
Setting the peer listening port to 51413 and reannouncing restored transfers.
The peer port is separate from both the Web UI port and HTTPS tracker ports.

## Configuration

| Variable | Default |
|---|---|
| `QB_URL` | `http://127.0.0.1:8080` |
| `QB_USER` | `admin` |
| `QB_PASSWORD` | Prompted by the launcher |
| `DOWNLOAD_ROOT` | `downloads/` in this repository |
| `HARBOR_HOST` | `127.0.0.1` |
| `HARBOR_PORT` | `4173` |
| `HARBOR_PUBLIC_URL` | Unset. Set to the private reverse proxy HTTPS origin |
| `HARBOR_PASSWORD` | Unset on loopback. Set for remote use |

Harbor is a single-operator app. HTTP(S) torrent URLs are fetched from the
qBittorrent host, so give account access only to trusted operators. Keep the
downloads directory dedicated to Harbor and writable only by its operator.

## Live check

With Harbor running at its local default URL, run `python3 tests/live.py`. It
adds small synthetic test transfers and verifies the upload, URL, progress, and
file download paths. It also verifies magnet submission. The test transfers
appear in qBittorrent with names prefixed by `harbor-check-`.

## Swarm website

The Next.js site lives in `web/`. Use Node.js 22.13 or newer.

    cd web
    npm ci
    npm run dev

Open the local URL printed by Next.js. The home page, searchable guide and legal
pages are public. Registration, login and logout use a local SQLite database.
The account pages and the self-hosted transfer engine run separately.

For a production build, run `npm run build` and `npm start` inside `web/`.
Serve the site over HTTPS so browsers can use its secure session cookie.
Set `SWARM_DATA_DIR` to a persistent, private directory on the server.
The default is `web/.data/`, excluded from Git. Use a single server with
persistent disk for this version.

## Swarm user dashboard

The signed-in dashboard is served at `/dashboard`. It calls the Harbor Fetch
host configured in the dashboard and submits the Firebase user's ID token.
Configure `HARBOR_WEB_ORIGIN` on the Harbor host to match the deployed Swarm
site origin, and set `FIREBASE_WEB_API_KEY` to the web app key from
`web/lib/firebase-config.json`. The host validates Firebase tokens before
serving cross-origin transfer data. Local dashboard development allows port
4280. Keep Harbor bound to loopback and use a private HTTPS tunnel for access
from devices outside that computer.

The website uses Firebase Auth directly. The CLI account API at
`/api/cli/signup` and `/api/cli/login` uses the same Firebase project. Set
`SWARM_SITE` to the deployed website origin when signing in from the CLI.

Open the signed-in transfer workspace at `/dashboard`. Sign in first, enter
the Harbor host address, and choose **Connect**. The host must be configured
with the deployed website's exact origin in `HARBOR_WEB_ORIGIN` and the
Firebase web API key in `FIREBASE_WEB_API_KEY`. For local development, port
4280 is allowed by default. Restart Harbor after changing either setting.
