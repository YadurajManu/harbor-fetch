'use client';

import {useState} from 'react';

const entries = [
  ['What can I add to Swarm?', 'Paste a magnet link, submit a direct HTTP or HTTPS link to a torrent, or choose a .torrent file from your device.'],
  ['Where are my files stored?', 'Your qBittorrent host writes files to the download directory you choose. Available space comes from that drive.'],
  ['Why is my transfer waiting for peers?', 'A transfer needs a reachable peer that has the data. Check the tracker status, the peer listening port, and whether the host network allows BitTorrent traffic.'],
  ['How do I access finished files?', 'Open the completed transfer, expand Files, and select Download. Your browser retrieves the file from your Swarm host.'],
  ['Can I use Swarm away from home?', 'Yes. Run the dashboard on a reachable host and configure private HTTPS access for your devices.']
];

export default function Guide() {
  const [query,setQuery] = useState('');
  const matches = entries.filter(row=>row.join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="guide-body"><label className="search"><span aria-hidden="true">⌕</span><input type="search" aria-label="Search the field guide" placeholder="Search the guide" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    {matches.map(([q,a])=><details key={q}><summary>{q}<span aria-hidden="true">+</span></summary><p>{a}</p></details>)}
    {!matches.length && <p role="status">No matching questions. <button onClick={()=>setQuery('')}>Clear search</button></p>}
  </div>;
}
