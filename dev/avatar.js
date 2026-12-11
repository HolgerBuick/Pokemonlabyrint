import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildAvatar, animateAvatar } from '../src/player.js';
import { buildCreature, animate } from '../src/creatures.js';
const P = new URLSearchParams(location.search);
const W = 1200, H = 700;
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.shadowMap.enabled = true; r.toneMapping = THREE.NeutralToneMapping;
document.body.appendChild(r.domElement);
const s = new THREE.Scene(); s.background = new THREE.Color('#bfe6ff');
const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.55;
s.add(new THREE.HemisphereLight('#e2f4ff', '#89b86a', 1.15));
const d = new THREE.DirectionalLight('#fff1d8', 2.5); d.position.set(4, 8, 6); d.castShadow = true; s.add(d);
const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#8fd66a' })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g);
const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 100);
async function go() {
  await document.fonts.load('800 100px "Baloo Bhaijaan 2"', 'ابت');
  const em = P.get('em') || '';
  const rigs = [0, 1, 2].map((k, n) => { const rg = buildAvatar(k); rg.root.position.set((n - 1) * 1.1, 0, 0); rg.root.rotation.y = +(P.get('ry') || 0.3); rg.emote = em; s.add(rg.root); return rg; });
  const c = buildCreature(+(P.get('c') || 0)); c.root.position.set(1.9, 0, 0.3); c.root.rotation.y = -0.4; s.add(c.root);
  for (let k = 0; k < 20; k++) { rigs.forEach((rg) => animateAvatar(rg, 0.016, !!P.get('mv'))); animate(c, 0.016, {}); }
  cam.position.set(0.3, 1.5, 5.2); cam.lookAt(0.3, 0.65, 0);
  r.render(s, cam); document.title = 'done';
}
go().catch((e) => { console.error(e.stack || e); document.title = 'done'; });
