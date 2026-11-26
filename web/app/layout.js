import './globals.css';
import './accounts.css';
import { Header, Footer } from './components/Shell';
import { currentEmail } from '../lib/auth';
export const metadata = { title:'Swarm | Self-hosted torrent transfers', description:'Manage torrent transfers from your browser and store your files on your own drive.' };
export default async function Layout({ children }) {
  const signedIn = Boolean(await currentEmail());
  return <html lang="en"><body><Header signedIn={signedIn}/>{children}<Footer signedIn={signedIn}/></body></html>;
}
