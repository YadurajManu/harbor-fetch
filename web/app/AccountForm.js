'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { auth } from '../lib/firebase';

const messages = {
  'auth/email-already-in-use': 'This email already has an account. Log in instead.',
  'auth/invalid-credential': 'Check your email and password.',
  'auth/too-many-requests': 'Too many attempts. Try again later.',
  'auth/weak-password': 'Use at least 12 characters.',
  'auth/popup-closed-by-user': 'Google sign-in was closed before it finished.',
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Try again.',
  'auth/account-exists-with-different-credential': 'This email uses another sign-in method. Log in with that method first.',
  'auth/unauthorized-domain': 'This website domain is not allowed in Firebase Authentication yet.',
};

function GoogleMark() {
  return <svg aria-hidden="true" viewBox="0 0 48 48" width="19" height="19">
    <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5h6.7c3.9-3.6 6-8.8 6-14.9Z"/>
    <path fill="#34A853" d="M24 44c5.5 0 10.2-1.8 13.6-4.7l-6.7-5c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.7v5.2A20.5 20.5 0 0 0 24 44Z"/>
    <path fill="#FBBC05" d="M12.6 27.9a12.4 12.4 0 0 1 0-7.8v-5.2H5.7a20.2 20.2 0 0 0 0 18.2l6.9-5.2Z"/>
    <path fill="#EA4335" d="M24 11.7c3 0 5.7 1 7.8 3.1l5.9-5.9C34.2 5.6 29.5 4 24 4A20.5 20.5 0 0 0 5.7 14.9l6.9 5.2c1.6-4.8 6.1-8.4 11.4-8.4Z"/>
  </svg>;
}

export default function AccountForm({ mode }) {
  const signup = mode === 'signup';
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(auth, user => {
    if (user) location.replace('/dashboard');
  }), []);

  async function googleSignIn() {
    setError('');
    setBusy(true);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      if (window.matchMedia('(max-width: 640px)').matches) {
        await signInWithRedirect(auth, provider);
        return;
      }
      await signInWithPopup(auth, provider);
      location.assign('/dashboard');
    } catch (e) {
      setError(messages[e.code] || 'Google sign-in could not be completed. Please try again.');
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const data = new FormData(event.currentTarget);
    try {
      const action = signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
      await action(auth, String(data.get('email')).trim(), String(data.get('password')));
      location.assign('/dashboard');
    } catch (e) {
      setError(messages[e.code] || 'Could not sign in. Check your details and try again.');
      setBusy(false);
    }
  }

  return <main className="auth">
    <div className="account-card">
      <div className="account-mark"><span>SWARM</span><i/></div>
      <p className="account-kicker">{signup ? 'YOUR TRANSFERS, TOGETHER' : 'WELCOME BACK'}</p>
      <h1>{signup ? 'Make room for your swarm.' : 'Pick up where you left off.'}</h1>
      <p className="account-intro">{signup ? 'Create your account to open your personal transfer dashboard.' : 'Sign in to connect your host and manage your transfers.'}</p>
      <button className="google-button" type="button" onClick={googleSignIn} disabled={busy}>
        <GoogleMark/><span>Continue with Google</span>
      </button>
      <div className="account-divider"><span>or use email</span></div>
      <form onSubmit={submit}>
        <label>Email address<input name="email" type="email" autoComplete="email" required maxLength={254} disabled={busy}/></label>
        <label>Password<input name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={signup ? 12 : 1} maxLength={256} required disabled={busy}/></label>
        {signup && <p className="account-legal">By creating an account you agree to the <Link href="/terms">Terms</Link> and <Link href="/privacy">Privacy policy</Link>.</p>}
        {error && <p className="account-error" role="alert">{error}</p>}
        <button className="email-button" disabled={busy}>{busy ? 'Connecting…' : signup ? 'Create account' : 'Log in'} <span aria-hidden="true">↗</span></button>
      </form>
      <p className="account-switch">{signup ? 'Already have an account?' : 'New to Swarm?'} <Link href={signup ? '/login' : '/signup'}>{signup ? 'Log in' : 'Create an account'}</Link></p>
      <p className="account-secure"><span/> Secured by Firebase Authentication</p>
    </div>
  </main>;
}
