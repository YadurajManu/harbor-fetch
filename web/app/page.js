import Link from 'next/link';
import Field from './components/Field';
import Guide from './components/Guide';
import Demo from './components/Demo';

export default function Home() {
  return <main className="home" id="overview">
    <section className="wrap hero"><div className="hero-copy">
      <p className="eyebrow"><i/> Self-hosted transfer console</p>
      <h1>Your swarm.<br/><em>Your storage.</em></h1>
      <p className="lede">Fetch torrents from your browser and keep the files on a drive you control.</p>
      <div className="hero-actions"><Link className="button primary" href="/signup">Create account <span>↗</span></Link><a className="text-link" href="#workflow">Explore the flow <span>↓</span></a></div>
    </div><Field/></section>
    <div className="signal-strip"><div className="wrap signals"><span><b>↳</b> Magnet links</span><span><b>⇧</b> Torrent uploads</span><span><b>↻</b> Live progress</span><span><b>⇩</b> Resumable downloads</span></div></div>
    <section className="wrap section flow" id="workflow"><div className="section-intro"><p className="eyebrow"><i/> Workflow</p><h2>From link<br/>to <em>local file.</em></h2><p>Swarm connects your browser to qBittorrent on your own machine.</p><Demo/></div>
    <ol className="steps">{[['Add a source','Drop in a torrent file or paste a magnet or torrent URL. Swarm sends it straight to your download host.'],['Watch it arrive','Follow the transfer as your host discovers peers, receives pieces, and verifies the file.'],['Keep the original','Download the finished file through your browser. The original stays on your host, ready when you need it.']].map(([title,body],i)=><li key={title}><span className="step-no">0{i+1}</span><div><h3>{title}</h3><p>{body}</p></div></li>)}</ol>
    </section>
    <section id="guide" className="guide-section"><div className="wrap guide"><div><p className="eyebrow"><i/> Help &amp; setup</p><h2>Field <em>guide.</em></h2></div><Guide/></div></section>
  </main>;
}
