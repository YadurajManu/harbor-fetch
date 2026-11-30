import Link from 'next/link';
export const metadata = {title:'Install the CLI | Swarm'};
export default function Install(){
  return <main className="document"><h1>Swarm for your terminal</h1><p>Install Node.js 22.13 or newer, then download the npm package.</p>
    <a className="button primary" href="/releases/swarm-fetch-cli-0.2.0.tgz" download>Download CLI package ↓</a>
    <h2>Install on macOS or Windows</h2><p>Open Terminal or PowerShell in the folder containing the download and run</p>
    <pre style={{overflowX:'auto'}}>{'npm install --global ./swarm-fetch-cli-0.2.0.tgz\nswarm --version'}</pre>
    <h2>Connect your engine</h2><p>Run <code>swarm install-engine</code> to install qBittorrent on Windows. In qBittorrent, enable its Web UI and set a password. Run <code>swarm setup</code> to connect.</p>
    <h2>Start a transfer</h2><p>Type <code>swarm</code>, choose <strong>Transfers</strong> and <strong>Add a transfer</strong>, then paste a magnet, a torrent URL, or a torrent file path. In the live view, use the arrow keys to select a transfer, Enter for details, and Q to close it.</p>
    <p>For a website account, select <strong>Create account</strong> in the menu or <Link href="/signup">sign up here</Link>. If this website runs on another host, set <code>SWARM_SITE</code> to its HTTPS origin before signing in from the terminal.</p></main>;
}
