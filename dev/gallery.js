import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCreature, animate } from '../src/creatures.js';
import { Q } from '../src/models.js';
const P = new URLSearchParams(location.search);
const W = +(P.get('w') || 1400), H = +(P.get('h') || 900);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(W, H); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
r.toneMapping = THREE[P.get('tm') || 'NeutralToneMapping']; r.toneMappingExposure = +(P.get('ex') || 1.0);
document.body.appendChild(r.domElement);
const s = new THREE.Scene(); s.background = new THREE.Color('#bfe6ff');
const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = +(P.get('env') || 0.6);
s.add(new THREE.HemisphereLight('#dff3ff', '#7aa860', 1.2));
const d = new THREE.DirectionalLight('#fff4e0', 2.4); d.position.set(4, 8, 6); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
Object.assign(d.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); s.add(d);
const g = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#8fd66a' })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; s.add(g);
const one = P.get('i');
const cam = new THREE.PerspectiveCamera(one ? 30 : 32, W / H, 0.1, 100);
const rigs = [];
async function go() {
  await document.fonts.load('800 100px "Baloo Bhaijaan 2"', 'ابت');
  const list = one !== null ? one.split(',').map(Number) : [...Array(28).keys()];
  list.forEach((i, n) => {
    const rig = buildCreature(i);
    const cols = one ? list.length : 7;
    const sp = +(P.get('sp') || 2.3); const x = (n % cols - (cols - 1) / 2) * sp, z = Math.floor(n / cols) * sp;
    rig.root.position.set(x, 0, z - (one ? 0 : 3));
    rig.root.rotation.y = +(P.get('ry') || 0.45);
    s.add(rig.root); rigs.push(rig);
  });
  if (one) { const n = list.length; cam.position.set(0, 1.4, 2.6 + n * 1.25); cam.lookAt(0, 0.7, 0); }
  else { cam.position.set(0, 10, 15); cam.lookAt(0, 0, 0.6); }
  const em = P.get('em') || '';
  for (let k = 0; k < 30; k++) rigs.forEach((rg) => animate(rg, 0.016, { moving: !!P.get('mv'), emote: em }));
  r.render(s, cam);
  document.title = 'done';
}
go();
