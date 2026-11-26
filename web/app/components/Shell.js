import Link from 'next/link';

export function Mark() {
  return <svg className="mark" width="33" height="33" viewBox="0 0 38 34" fill="currentColor" aria-hidden="true"><path d="M0 12 7 0h8L8 12zm10 0L17 0h8l-7 12zm10 0L27 0h8l-7 12zM3 27l7-12h8l-7 12zm10 0 7-12h8l-7 12zm10 0 7-12h8l-7 12z"/></svg>;
}

const navigation = [['Overview', '/#overview'], ['How it works', '/#workflow'], ['Field guide', '/#guide']];

export function Header({signedIn = false}) {
  return <header id="top" className="mast"><div className="wrap head-inner">
    <Link href="/" aria-label="Swarm home" className="brand"><Mark/>Swarm</Link>
    <nav className="desktop-nav" aria-label="Main">{navigation.map(([name, href]) => <Link href={href} key={name}>{name}</Link>)}</nav>
    <div className="head-actions">{signedIn ? <><Link className="login-link" href="/logout">Log out</Link><Link className="head-button" href="/account">Account ↗</Link></> : <><Link className="login-link" href="/login">Log in</Link><Link className="head-button" href="/signup">Sign up ↗</Link></>}</div>
  </div><nav className="mobile-nav" aria-label="Sections">{navigation.map(([name, href]) => <Link key={name} href={href}>{name}</Link>)}</nav></header>;
}

export function Footer({signedIn = false}) {
  return <footer className="foot"><div className="wrap">
    <div className="foot-grid"><div><Link href="/" className="brand"><Mark/>Swarm</Link><p>A self-hosted transfer console.</p></div>
      <div><strong>Explore</strong><Link href="/#overview">Overview</Link><Link href="/#workflow">How it works</Link><Link href="/#guide">Field guide</Link></div>
      <div><strong>Account</strong>{signedIn ? <><Link href="/account">My account</Link><Link href="/logout">Log out</Link></> : <><Link href="/signup">Sign up</Link><Link href="/login">Log in</Link></>}</div>
      <div><strong>Legal</strong><Link href="/privacy">Privacy</Link><Link href="/terms">Terms of use</Link></div>
    </div>
    <div className="foot-word" aria-hidden="true">SWARM<span>↗</span></div>
    <div className="foot-base"><span>© {new Date().getFullYear()} Swarm</span><a href="#top">Back to top ↑</a></div>
  </div></footer>;
}
