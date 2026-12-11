import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCreature, animate } from '../src/creatures.js';
import { drawLetter } from '../src/models.js';
async function go() {
  await document.fonts.load('800 100px "Baloo Bhaijaan 2"', 'ابتح');
  const S = 1024;
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(S, S); r.toneMapping = THREE.NeutralToneMapping; r.setClearColor(0, 0);
  const s = new THREE.Scene(); const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.6;
  s.add(new THREE.HemisphereLight('#e8f6ff', '#b0a080', 1.3)); const d = new THREE.DirectionalLight('#fff4e0', 2.4); d.position.set(2, 4, 5); s.add(d);
  const rig = buildCreature(0); s.add(rig.root); rig.root.rotation.y = 0.35;
  for (let k = 0; k < 40; k++) animate(rig, 0.02, { emote: '', lookY: 0 }); rig.eyes.forEach((e) => (e.scale.y = 1));
  const cam = new THREE.PerspectiveCamera(28, 1, 0.1, 50); cam.position.set(0, 1.05, 4.1); cam.lookAt(0, 0.95, 0);
  r.render(s, cam);
  const out = document.createElement('canvas'); out.width = out.height = S; const g = out.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#7fd0ff'); gr.addColorStop(0.6, '#3f9dff'); gr.addColorStop(1, '#2a6fd6'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  // Sonnenstrahlen
  g.save(); g.translate(S / 2, S * 0.45); for (let k = 0; k < 16; k++) { g.rotate(Math.PI / 8); g.fillStyle = k % 2 ? 'rgba(255,255,255,.10)' : 'rgba(255,255,255,0)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, -S); g.lineTo(90, -S); g.fill(); } g.restore();
  // Insel
  g.fillStyle = '#86d85c'; g.beginPath(); g.ellipse(S / 2, S * 0.9, S * 0.52, S * 0.17, 0, 0, 7); g.fill();
  g.fillStyle = '#5fbd47'; g.beginPath(); g.ellipse(S / 2, S * 0.93, S * 0.5, S * 0.12, 0, 0, 7); g.fill();
  g.drawImage(r.domElement, S * 0.02, S * 0.02, S * 0.96, S * 0.96);
  // Abzeichen
  const bx = S * 0.8, by = S * 0.78, br = S * 0.15;
  g.fillStyle = '#2a2040'; g.beginPath(); g.arc(bx, by + 10, br + 14, 0, 7); g.fill();
  g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(bx, by, br + 6, 0, 7); g.fill();
  g.lineWidth = 14; g.strokeStyle = '#2a2040'; g.stroke();
  drawLetter(g, 'ح', bx, by, br * 1.35, '#2a2040');
  const url = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d').drawImage(out, 0, 0, n, n); return c.toDataURL('image/png'); };
  window.ICONS = { 512: url(512), 192: url(192), 180: url(180) };
  document.body.appendChild(out); out.style.width = '512px';
  document.title = 'done';
}
go().catch((e) => { console.error(e.stack || e); document.title = 'done'; });
