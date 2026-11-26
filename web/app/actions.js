'use server';
import { authenticate, endSession } from '../lib/auth';
import { redirect } from 'next/navigation';

export async function submitAccount(mode, data) {
  const signup = mode === 'signup';
  const email = String(data.get('email') || '').trim().toLowerCase();
  const password = String(data.get('password') || '');
  let error = 'fields';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 && password.length >= (signup ? 12 : 1) && password.length <= 256) {
    error = await authenticate(email, password, signup);
  }
  redirect(error ? '/' + (signup ? 'signup' : 'login') + '?error=' + error : '/account');
}

export async function logout() {
  await endSession();
  redirect('/');
}
