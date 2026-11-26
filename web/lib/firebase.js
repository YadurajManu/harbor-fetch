'use client';
import { initializeApp, getApps } from 'firebase/app';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import config from './firebase-config.json';
const app = getApps()[0] || initializeApp(config);
export const auth = getAuth(app);
if (process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR === 'true' && typeof window !== 'undefined' && !auth.emulatorConfig) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
}
