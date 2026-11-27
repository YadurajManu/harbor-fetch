# Swarm CLI

Install Node.js 22.13 or later. From this directory run `npm install -g .`.
After npm publication the registry install command is `npm install -g @swarm-fetch/cli`.

Run `swarm` for the home screen and grouped Transfers, Account, and Setup menus.
The home screen reports engine status, account sign-in state, queue counts, and
free space when qBittorrent is local. On Windows run `swarm install-engine`
to launch winget for qBittorrent. Open qBittorrent and enable its Web UI
under Tools → Options → Web UI. Choose a password. Run `swarm setup` and
enter that Web UI address and credentials. The default is http://127.0.0.1:8080.
For an existing qBittorrent 5 installation, start at setup.

On macOS, `swarm setup` opens qBittorrent when the local HTTP Web UI is
unreachable and waits for it to respond. If the Web UI is disabled, enable
it in qBittorrent's settings once. Setup reuses a valid saved session for
the same address and prompts for credentials when a new session is needed.

    swarm add "C:\Downloads\sample.torrent"
    swarm add "https://example.org/sample.torrent"
    swarm watch
    swarm list

Quote magnets when pasting them in PowerShell. Downloads stay in the engine’s
configured download folder. The transfer view shows progress, state, peers,
speed, and ETA. Ctrl+C closes the live view and leaves the engine running.
Redirecting output produces a static snapshot. Set `NO_COLOR=1` to disable
colors or `SWARM_ASCII=1` for an ASCII-only mark, spinner, and progress bar.

## Accounts

Start the Swarm website with the CLI account API. The default account origin
is http://127.0.0.1:4280. Set a different origin in PowerShell with
`$env:SWARM_SITE = "https://your-swarm-site.example"`. Then use
`swarm signup`, `swarm login`, `swarm whoami` or `swarm logout`.
Website and CLI registrations share the same account database. Website
sessions and engine sessions are independent. Local transfers work offline
from the account service.

The CLI stores session cookies in your user profile under .swarm, so protect
that directory like a credential. Passwords are prompted with masked input
and are not saved. Set SWARM_CONFIG_DIR to override the profile location.
Setup also accepts SWARM_QB_URL, QB_USER and QB_PASSWORD in the environment.

## Release

Choose a package scope you own before publication. Update package.json and the
install instructions if it changes. Run npm ci, npm test, npm pack --dry-run,
then npm publish --access public from cli/. Keep the site's downloadable
archive in sync by running npm run bundle from cli/.
