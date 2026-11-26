'use client';

import {useEffect,useState} from 'react';

export default function Demo() {
  const [progress,setProgress] = useState(0);
  const [active,setActive] = useState(false);
  useEffect(()=>{
    if(!active || progress>=100) return;
    const timer=setTimeout(()=>setProgress(n=>Math.min(100,n+10)),270);
    return ()=>clearTimeout(timer);
  },[progress,active]);
  return <div className="demo">
    <div className="demo-top"><span className="status-dot"/> Dashboard preview</div>
    <div className="demo-name"><span>Open archive.iso</span><b>{progress}%</b></div>
    <progress value={progress} max="100" aria-label="Simulated transfer progress"/>
    <div className="demo-bottom"><span>{progress===100?'Complete':active?'Receiving pieces':'Ready to fetch'}</span>
      <button disabled={active && progress<100} onClick={()=>{setProgress(0);setActive(true);}}>{progress===100?'Replay demo':'Run demo'} ↗</button></div>
  </div>;
}
