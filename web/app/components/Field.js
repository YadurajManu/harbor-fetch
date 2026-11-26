'use client';

import {useEffect, useRef, useState} from 'react';

export default function Field() {
  const mount = useRef(null);
  const paused = useRef(false);
  const [still, setStill] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const element = mount.current;
    let cancelled = false;
    let cleanup = () => {};
    async function start() {
      const T = await import('three');
      if (cancelled) return;
      let renderer;
      try { renderer = new T.WebGLRenderer({alpha:true, antialias:true}); } catch { return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
      element.appendChild(renderer.domElement);
      const scene = new T.Scene();
      const camera = new T.PerspectiveCamera(35, 1, .1, 50);
      camera.position.z = 8.3;
      const shape = new T.Group();
      scene.add(shape);
      shape.rotation.set(.9,-.22,-.55);
      const positions = [], colors = [];
      const tau = Math.PI * 2;
      let seed = 483;
      const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let band = 0; band < 88; band++) {
        const v = band / 88 * tau;
        for (let i = 0; i < 220; i++) {
          const u = (i + .25 * rand()) / 220 * tau;
          const thickness = .40 + .18 * Math.cos(3*u + .7);
          const ring = 1.38 + .22 * Math.sin(2*u) + thickness * Math.cos(v + 2*u);
          positions.push(ring*Math.cos(u),ring*Math.sin(u),thickness*Math.sin(v + 2*u) + .58*Math.sin(2*u+.7));
          const light = .22 + .74 * ((Math.sin(v+2*u+.5)+1)/2) * (.5+.5*rand());
          colors.push(.62*light,.95*light,.21*light);
        }
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      const material = new T.PointsMaterial({size:.012,vertexColors:true,transparent:true,opacity:.94,depthWrite:false,blending:T.AdditiveBlending});
      shape.add(new T.Points(geometry,material));
      let raf, angle = 0, dx = 0, dy = 0, prev;
      const media = window.matchMedia('(prefers-reduced-motion: reduce)');
      function motion() { paused.current = media.matches; setStill(media.matches); }
      function resize() {
        const {width,height} = element.getBoundingClientRect();
        camera.aspect = width/Math.max(height,1);
        camera.position.z = 7.6 / Math.min(1,camera.aspect);
        camera.updateProjectionMatrix(); renderer.setSize(width,height);
        renderer.render(scene,camera);
      }
      function frame(now) {
        const dt = Math.min((now - (prev || now))/1000,.05);
        prev = now;
        if (!paused.current && !document.hidden) {
          angle += dt * .12;
          shape.rotation.z = -.55 + angle;
          shape.rotation.x += (.87 + dy*.22 - shape.rotation.x)*.04;
          shape.rotation.y += (-.2 + dx*.24 - shape.rotation.y)*.04;
          renderer.render(scene,camera);
        }
        raf = requestAnimationFrame(frame);
      }
      function pointer(e) { const rect = element.getBoundingClientRect(); dx = (e.clientX-rect.left)/rect.width-.5; dy = (e.clientY-rect.top)/rect.height-.5; }
      motion(); resize(); setReady(true);
      const observer = new ResizeObserver(resize);
      observer.observe(element);
      element.addEventListener('pointermove',pointer);
      media.addEventListener('change',motion);
      raf = requestAnimationFrame(frame);
      cleanup = () => {cancelAnimationFrame(raf); observer.disconnect(); element.removeEventListener('pointermove',pointer); media.removeEventListener('change',motion); geometry.dispose(); material.dispose(); renderer.dispose(); renderer.domElement.remove();};
    }
    start().catch(() => {});
    return () => { cancelled = true; cleanup(); };
  }, []);
  return <figure className="field" aria-label="Animated illustration of a circulating peer swarm">
    <div className="field-label"><span className="status-dot"/> PARTICLE FIELD</div>
    <div className="field-view" ref={mount} aria-hidden="true" style={{backgroundImage:ready?'none':undefined}}/>
    <div className="field-base"><span>FIG. 01 / PEER MOTION</span>{ready && <button onClick={() => {paused.current = !paused.current;setStill(paused.current);}} aria-label={still?'Play animation':'Pause animation'}>{still?'▷':'Ⅱ'}</button>}</div>
  </figure>;
}
