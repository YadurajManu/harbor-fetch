import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEmail } from '../../lib/auth';
export default async function Page() {
  const email = await currentEmail();
  if (!email) redirect('/login');
  return <main className="auth"><div className="account-card"><h1>Your account</h1><p>Signed in as <strong>{email}</strong>.</p><p>Your self-hosted dashboard manages your files and transfers.</p><Link href="/logout">Log out</Link></div></main>;
}
