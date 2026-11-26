import Link from 'next/link';
export const metadata = { title: 'Privacy | Swarm' };
export default function Page() {
  return <main className="document"><h1>Privacy policy</h1>
    <p>This policy covers the Swarm website and its accounts. You can browse the landing page without registering.</p>
    <h2>Account information</h2><p>When you register, the site stores your email address and a salted password hash on the website host. Sign-in attempts are counted temporarily to limit repeated guesses.</p>
    <h2>Session cookies</h2><p>Signing in sets an HTTP-only session cookie for up to seven days. The server stores a hash of its token. Logging out invalidates that session.</p>
    <h2>Your transfers</h2><p>The self-hosted dashboard and qBittorrent handle your magnets, torrent files and downloaded content on the machine you choose. Your website account does not sync your torrent history. Trackers and peers may see the network address used by your torrent client.</p>
    <h2>Hosting and retention</h2><p>The website has no built-in advertising or analytics trackers. The host may keep infrastructure logs. Accounts persist until removed by the website operator. For access or deletion, contact the operator of the instance where you registered.</p><Link href="/terms">Terms of use</Link></main>;
}
