import './globals.css';
import './accounts.css';
import { Header, Footer } from './components/Shell';
export const metadata = { title:'Swarm | Self-hosted torrent transfers', description:'Manage torrent transfers from your browser and store your files on your own drive.' };
export default async function Layout({ children }) {
  return <html lang="en"><body><Header/>{children}<Footer/></body></html>;
}
