import * as THREE from 'three';
import { createCore, makeStars } from '../src/core.js';
import { buildWorld, ISL, openBridge, terrainH, drawSign } from '../src/world.js';
import { buildCreature, animate } from '../src/creatures.js';
const P = new URLSearchParams(location.search);
const cv = document.createElement('canvas'); cv.style.cssText = 'width:100vw;height:100vh;display:block'; document.body.appendChild(cv);
async function go() {
  await document.fonts.load('800 100px "Baloo Bhaijaan 2"', 'ابت');
  const core = createCore(cv, P.get('q') || 'high');
  const t0 = performance.now();
  const w = buildWorld(core.scene);
  const stars = makeStars(); core.scene.add(stars);
  console.log('build ms', Math.round(performance.now() - t0));
  ISL.forEach((s) => (s.open = true));
  const ob = +(P.get('open') ?? 7); for (let i = 0; i < ob && i < 6; i++) openBridge(i, false);
  w.signs.forEach((s, i) => drawSign(s, i, [0, 1, 5]));
  const isl = +(P.get('isl') || 0), s = ISL[isl];
  const cx = +(P.get('cx') ?? s.x), cz = +(P.get('cz') ?? s.z);
  const h = +(P.get('h') || 10.5), d = +(P.get('d') || 13.5), yaw = +(P.get('yaw') || 0);
  const look = new THREE.Vector3(cx, terrainH(cx, cz), cz);
  core.camera.position.set(cx + Math.sin(yaw) * d, look.y + h, cz + Math.cos(yaw) * d);
  core.camera.lookAt(look.x, look.y + 1, look.z);
  core.follow(look);
  core.setTime(+(P.get('night') || 0), w.sky, stars);
  if (P.get('cr')) { P.get('cr').split(',').map(Number).forEach((ci, n) => { const r = buildCreature(ci); r.root.position.set(cx + (n - 1) * 1.6, 0, cz + 2); r.root.position.y = terrainH(r.root.position.x, r.root.position.z); r.root.rotation.y = 0.3; core.scene.add(r.root); for (let k = 0; k < 20; k++) animate(r, 0.016, {}); }); }
  for (let k = 0; k < 3; k++) { w.update(0.016, 2 + k * 0.016, look); stars.position.copy(core.camera.position); }
  core.render();
  const info = core.renderer.info.render; console.log('calls', info.calls, 'tris', info.triangles);
  document.title = 'done';
}
go().catch((e) => { console.error(e.stack || e); document.title = 'done'; });
