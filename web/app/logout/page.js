import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEmail } from '../../lib/auth';
import { logout } from '../actions';
export default async function Page() {
  if (!await currentEmail()) redirect('/login');
  return <main className="auth"><div className="account-card"><h1>Log out?</h1><p>Your transfers keep running on your host.</p><form action={logout}><button>Log out</button></form><Link href="/account">Back to account</Link></div></main>;
}
