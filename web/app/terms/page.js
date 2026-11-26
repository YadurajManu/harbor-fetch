import Link from 'next/link';
export const metadata = { title: 'Terms | Swarm' };
export default function Page() {
  return <main className="document"><h1>Terms of use</h1><p>These terms apply to use of this Swarm website and its account features.</p>
    <h2>Using Swarm</h2><p>Use Swarm for content you have permission to access and share. Respect applicable laws, network rules and the rights of other people.</p>
    <h2>Your account</h2><p>Keep your credentials private. Use an email address you control. Do not interfere with the service or attempt to access someone else’s account.</p>
    <h2>Self-hosted downloads</h2><p>You choose and operate the transfer host, supply its storage and manage its network access. Transfers depend on available peers, bandwidth and disk space.</p>
    <h2>Availability</h2><p>The website is provided as available. Transfer completion, uptime and retention are not guaranteed. These terms do not limit rights you have under applicable law.</p><Link href="/privacy">Privacy policy</Link></main>;
}
