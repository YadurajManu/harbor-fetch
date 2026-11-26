import Link from 'next/link';
export const metadata = {title:'Install the CLI | Swarm'};
export default function Install(){
  return <main className="document"><h1>Swarm for your terminal</h1><p>Install Node.js 22.13 or newer, then download the npm package.</p>
    <a className="button primary" href="/releases/swarm-fetch-cli-0.1.0.tgz" download>Download CLI package ↓</a>
    <h2>Install on Windows</h2><p>Open PowerShell in the folder containing the download and run</p>
    <pre style={{overflowX:'auto'}}>npm install -g ./swarm-fetch-cli-0.1.0.tgz</pre>
    <h2>Connect your engine</h2><p>Run <code>swarm install-engine</code> to install qBittorrent on Windows. In qBittorrent, enable its Web UI and set a password. Run <code>swarm setup</code> to connect.</p>
    <h2>Start a transfer</h2><p>Type <code>swarm</code>, choose <strong>Add a transfer</strong>, and paste a magnet, a torrent URL, or the path to a torrent file. Watch the speed, progress and estimated time remaining.</p>
    <p>For a website account, select <strong>Create account</strong> in the menu or <Link href="/signup">sign up here</Link>. If this website runs on another host, set <code>SWARM_SITE</code> to its HTTPS origin before signing in from the terminal.</p></main>;
}
