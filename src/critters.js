// Kleine Tiere in der Luft: Schmetterlinge am Tag, Glühwürmchen in der Nacht – folgen dem Spieler und machen die Wiese lebendig.
import * as THREE from 'three';
import { terrainH } from './world.js';

const COLS = ['#ff7ab8', '#ffd23f', '#6ec6ff', '#ffffff', '#b58cff', '#ff9a4a'];
export function makeCritters(scene, count = 10) {
  const root = new THREE.Group(); root.frustumCulled = false; root.scale.setScalar(2.4); scene.add(root);
  const wing = new THREE.BufferGeometry();
  wing.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0.16, 0.12, 0, 0.14, -0.1, 0]), 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; const c = dot.getContext('2d');
  const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,200,1)'); gr.addColorStop(0.4, 'rgba(210,255,120,.6)'); gr.addColorStop(1, 'rgba(200,255,100,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32);
  const glowTex = new THREE.CanvasTexture(dot);
  const list = [];
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: COLS[i % COLS.length], side: THREE.DoubleSide, fog: false });
    const r = new THREE.Mesh(wing, mat), l = new THREE.Mesh(wing, mat); l.scale.x = -1; g.add(r, l);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    glow.scale.setScalar(0.7); g.add(glow);
    root.add(g);
    list.push({ g, r, l, glow, a: Math.random() * 6.28, rad: 2 + Math.random() * 7, sp: 0.25 + Math.random() * 0.35, h: 0.7 + Math.random() * 1.4, ph: Math.random() * 9, x: 0, z: 0, init: false });
  }
  // Glitzerspur hinter der Spielfigur
  const TR = 22, tp = new Float32Array(TR * 3), life = new Float32Array(TR).fill(0), tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  const trail = new THREE.Points(tg, new THREE.PointsMaterial({ size: 0.35, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff2a8', fog: false }));
  trail.frustumCulled = false; scene.add(trail);
  let ti = 0, tAcc = 0;
  let t = 0;
  return {
    root,
    spark(dt, p, moving) {
      tAcc += dt;
      if (moving && tAcc > 0.07) { tAcc = 0; ti = (ti + 1) % TR; tp[ti * 3] = p.x + (Math.random() - 0.5) * 0.5; tp[ti * 3 + 1] = p.y + 0.1 + Math.random() * 0.3; tp[ti * 3 + 2] = p.z + (Math.random() - 0.5) * 0.5; life[ti] = 1; }
      for (let k = 0; k < TR; k++) { if (life[k] > 0) { life[k] -= dt * 1.1; tp[k * 3 + 1] += dt * 0.5; if (life[k] <= 0) tp[k * 3 + 1] = -999; } else tp[k * 3 + 1] = -999; }
      tg.attributes.position.needsUpdate = true;
    },
    update(dt, focus, night) {
      t += dt; const day = night < 0.5;
      for (const c of list) {
        c.a += dt * c.sp; const tx = focus.x + Math.cos(c.a) * c.rad, tz = focus.z + Math.sin(c.a * 1.3) * c.rad;
        if (!c.init) { c.x = tx; c.z = tz; c.init = true; }
        c.x += (tx - c.x) * Math.min(1, dt * 0.8); c.z += (tz - c.z) * Math.min(1, dt * 0.8);
        const y = terrainH(c.x, c.z) + c.h * 0.9 + Math.sin(t * 1.7 + c.ph) * 0.25;
        c.g.position.set(c.x, y, c.z); c.g.position.divideScalar(2.4);
        c.g.rotation.y = -c.a * 1.3 + Math.PI / 2;
        const f = Math.sin(t * (day ? 22 : 0) + c.ph);
        c.r.rotation.y = day ? f * 0.9 : 0.2; c.l.rotation.y = day ? -f * 0.9 : -0.2;
        c.r.visible = c.l.visible = day;
        c.glow.visible = !day; c.glow.material.opacity = 0.55 + 0.45 * Math.sin(t * 2.4 + c.ph * 2);
        c.g.visible = true;
      }
    },
  };
}
