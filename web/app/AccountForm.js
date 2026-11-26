'use client';
import Link from 'next/link';
import { useState } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../lib/firebase';
export default function AccountForm({mode}) {
  const signup=mode==='signup';
  const [error,setError]=useState('');
  async function submit(event) {
    event.preventDefault(); setError('');
    const data=new FormData(event.currentTarget);
    try {
      const action=signup?createUserWithEmailAndPassword:signInWithEmailAndPassword;
      await action(auth,String(data.get('email')).trim(),String(data.get('password')));
      location.assign('/account');
    } catch(e) {
      setError(({ 'auth/email-already-in-use':'This email already has an account.','auth/invalid-credential':'Check your email and password.','auth/too-many-requests':'Too many attempts. Try again later.','auth/weak-password':'Use at least 12 characters.'})[e.code]||'Could not sign in. Check your details and try again.');
    }
  }
  return <main className="auth"><div className="account-card"><h1>{signup?'Create an account':'Welcome back'}</h1>
    <form onSubmit={submit}><label>Email<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>
    <label>Password<input name="password" type="password" autoComplete={signup?'new-password':'current-password'} minLength={signup?12:1} maxLength={256} required/></label>
    {error&&<p role="alert">{error}</p>}{signup&&<p>By creating an account you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy policy</Link>.</p>}
    <button>{signup?'Create account':'Log in'}</button></form>
    <p>{signup?'Already registered?':'New to Swarm?'} <Link href={signup?'/login':'/signup'}>{signup?'Log in':'Create an account'}</Link></p></div></main>;
}
