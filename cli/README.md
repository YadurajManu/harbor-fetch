# Swarm CLI

Install Node.js 22.13 or later, Git, and the GitHub CLI. With access to the
private repository, run these commands in macOS Terminal or Windows PowerShell:

```sh
gh auth login
gh repo clone YadurajManu/harbor-fetch
cd harbor-fetch
npm install --global ./web/public/releases/swarm-fetch-cli-0.2.0.tgz
swarm --version
swarm setup
swarm
```

You can also download the package from the Swarm website's `/install` page and
run `npm install --global ./swarm-fetch-cli-0.2.0.tgz` in your download folder.

Run `swarm` for the home screen and grouped Transfers, Account, and Setup menus.
The home screen reports engine status, account sign-in state, queue counts, and
free space when qBittorrent is local. On Windows run `swarm install-engine`
to launch winget for qBittorrent. Open qBittorrent and enable its Web UI
under Tools → Options → Web UI. Choose a password. Run `swarm setup` and
enter that Web UI address and credentials. The default is http://127.0.0.1:8080.
For an existing qBittorrent 5 installation, start at setup.

On macOS and Windows, `swarm setup` opens qBittorrent when the local HTTP Web UI
is unreachable and waits for it to respond. On Windows this uses the standard
install folders. If the Web UI is disabled, enable
it in qBittorrent's settings once. Setup reuses a valid saved session for
the same address and prompts for credentials when a new session is needed.
When the engine is unreachable or the session expires, the home menu offers a
recovery action using the saved address. Change the address from **Setup**.

    swarm add "C:\Downloads\sample.torrent"
    swarm add "https://example.org/sample.torrent"
    swarm watch
    swarm list

Quote magnets when pasting them in PowerShell. Downloads stay in the engine’s
configured download folder. In `swarm watch`, use **↑/↓** to select a transfer,
**Enter** for details, **↑/↓** to scroll trackers, **Esc** to return to the queue,
and **Q** to close the view. When adding a transfer in a terminal, Swarm opens
its details as soon as qBittorrent lists it. A temporary qBittorrent tag helps
match delayed imports and older engine responses. If you close the view before
an import appears, you may see its `swarm-cli-…` tag later in qBittorrent.

The detail view distinguishes connected peers from reported swarm seed counts.
Redirected output produces a single snapshot without terminal control codes.
Run `swarm --no-animation` or `swarm watch --no-animation` to disable spinners
while keeping live data updates. Set `NO_COLOR=1` for no color or
`SWARM_ASCII=1` for ASCII icons and bars.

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
