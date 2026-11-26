'use client';
import {useEffect,useState} from 'react';
import {onAuthStateChanged,signOut} from 'firebase/auth';
import {auth} from '../../lib/firebase';
import Link from 'next/link';
export default function AccountPanel(){
 const [user,setUser]=useState(undefined);
 useEffect(()=>onAuthStateChanged(auth,u=>{if(!u)location.replace('/login');else setUser(u)}),[]);
 if(!user)return <main className="auth">Loading account…</main>;
 return <main className="auth"><div className="account-card"><h1>Your account</h1><p>Signed in as <strong>{user.email}</strong>.</p><p>Manage your qBittorrent host, add torrents, and download completed files.</p><Link className="button primary" href="/dashboard">Open dashboard ↗</Link><button onClick={async()=>{await signOut(auth);location.assign('/')}}>Log out</button></div></main>;
}
