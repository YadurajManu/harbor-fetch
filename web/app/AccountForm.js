import Link from 'next/link';
import { redirect } from 'next/navigation';
import { currentEmail } from '../lib/auth';
import { submitAccount } from './actions';

const messages = {
  fields: 'Enter a valid email and password.',
  slow: 'Too many attempts. Try again in 15 minutes.',
  invalid: 'Check your email and password.',
  unavailable: 'Unable to create this account. If you already registered, log in.'
};

export default async function AccountForm({ mode, searchParams }) {
  if (await currentEmail()) redirect('/account');
  const signup = mode === 'signup';
  const error = messages[(await searchParams).error];
  return <main className="auth"><div className="account-card">
    <h1>{signup ? 'Create an account' : 'Welcome back'}</h1>
    <form action={submitAccount.bind(null, mode)}>
      <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
      <label>Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} required minLength={signup ? 12 : 1} maxLength={256}/></label>
      {signup && <small>Use at least 12 characters.</small>}
      {error && <p role="alert">{error}</p>}
      {signup && <p>By creating an account you agree to the <Link href="/terms">Terms</Link>. Read our <Link href="/privacy">Privacy policy</Link>.</p>}
      <button type="submit">{signup ? 'Create account' : 'Log in'}</button>
    </form>
    <p>{signup ? 'Already registered?' : 'New to Swarm?'} <Link href={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Create an account'}</Link></p>
  </div></main>;
}
