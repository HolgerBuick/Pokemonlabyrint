// Grafik-Kern: Renderer, Licht, Kamera, Nachbearbeitung, Tageszeit
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { lerp, clamp, smooth } from './util.js';
import { NIGHT as NIGHT_U } from './world.js';

export const QUALITY = {
  high: { pr: 2, shadow: 2048, bloom: true, seg: 1, outline: true },
  medium: { pr: 1.5, shadow: 1024, bloom: false, seg: 1, outline: true },
  low: { pr: 1, shadow: 0, bloom: false, seg: 0.6, outline: false },
  tiny: { pr: 0.75, shadow: 0, bloom: false, seg: 0.6, outline: false }, // nur von der Automatik für sehr schwache Geräte
};
export const AUTO_STEPS = ['high', 'medium', 'low', 'tiny'];

export function createCore(canvas, qName = 'high') {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog('#cfeeff', 80, 230);
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env; scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 1600);
  const hemi = new THREE.HemisphereLight('#e2f4ff', '#89b86a', 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d8', 2.5); sun.castShadow = true;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 160 });
  scene.add(sun); scene.add(sun.target);
  const SUN_OFF = new THREE.Vector3(34, 60, 26);

  let composer = null, bloom = null, q = QUALITY[qName] || QUALITY.high, qn = qName;
  const size = { w: 1, h: 1 };
  function setQuality(name) {
    qn = QUALITY[name] ? name : 'high'; q = QUALITY[qn];
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pr));
    renderer.shadowMap.enabled = q.shadow > 0; sun.castShadow = q.shadow > 0;
    if (q.shadow > 0) { sun.shadow.mapSize.set(q.shadow, q.shadow); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    scene.traverse((o) => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => (m.needsUpdate = true)); } });
    if (q.bloom && !composer) {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
      composer = new EffectComposer(renderer, rt);
      composer.addPass(new RenderPass(scene, camera));
      bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.45, 1.6);
      composer.addPass(bloom);
      composer.addPass(new OutputPass());
    }
    resize();
  }
  function resize() {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    size.w = w; size.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // im Hochformat etwas weiter weg
    camera.fov = w < h ? 55 : 42;
    camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); }
  }
  // Tageszeit: 0 Tag, 0.5 Abend, 1 Nacht
  const DAY = { top: new THREE.Color('#3f9dff'), mid: new THREE.Color('#a6dcff'), fog: new THREE.Color('#cfeeff'), sun: new THREE.Color('#fff1d8'), hs: new THREE.Color('#e2f4ff') };
  const DUSK = { top: new THREE.Color('#5a6fd6'), mid: new THREE.Color('#ffb98a'), fog: new THREE.Color('#ffc9a8'), sun: new THREE.Color('#ffb070'), hs: new THREE.Color('#ffd9c0') };
  const NIGHT = { top: new THREE.Color('#141a52'), mid: new THREE.Color('#4a3f9a'), fog: new THREE.Color('#3b3584'), sun: new THREE.Color('#a9b8ff'), hs: new THREE.Color('#8f95ff') };
  const tmpA = new THREE.Color(), tmpB = new THREE.Color();
  function mix3(key, k) { if (k < 0.5) return tmpA.copy(DAY[key]).lerp(DUSK[key], k * 2); return tmpA.copy(DUSK[key]).lerp(NIGHT[key], (k - 0.5) * 2); }
  let night = 0, sky = null, stars = null;
  function setTime(k, skyMesh, starPts) {
    night = k; NIGHT_U.value = k; sky = skyMesh || sky; stars = starPts || stars;
    if (sky) { sky.material.uniforms.top.value.copy(mix3('top', k)); sky.material.uniforms.mid.value.copy(mix3('mid', k)); sky.material.uniforms.bot.value.copy(mix3('fog', k)).lerp(new THREE.Color('#ffffff'), 0.25 * (1 - k)); }
    scene.fog.color.copy(mix3('fog', k));
    sun.color.copy(mix3('sun', k)); sun.intensity = lerp(2.5, 0.9, k);
    hemi.color.copy(mix3('hs', k)); hemi.intensity = lerp(1.15, 0.85, k);
    hemi.groundColor.set('#89b86a').lerp(tmpB.set('#3a3577'), k);
    scene.environmentIntensity = lerp(0.55, 0.35, k);
    if (stars) { stars.material.opacity = smooth(0.45, 0.95, k); stars.visible = k > 0.45; }
  }
  // Achsen der Schattenkamera: auf ihnen rastet das Ziel in ganzen Schatten-Pixeln ein (kein Flimmern beim Laufen)
  const sunDir = SUN_OFF.clone().normalize(), sunX = new THREE.Vector3(0, 1, 0).cross(sunDir).normalize(), sunY = sunDir.clone().cross(sunX);
  const snapped = new THREE.Vector3();
  function follow(target) {
    snapped.copy(target);
    if (q.shadow > 0) {
      const texel = (sun.shadow.camera.right - sun.shadow.camera.left) / q.shadow;
      for (const axis of [sunX, sunY]) { const p = target.dot(axis); snapped.addScaledVector(axis, Math.round(p / texel) * texel - p); }
    }
    sun.target.position.copy(snapped);
    sun.position.copy(snapped).add(SUN_OFF);
    sun.target.updateMatrixWorld();
  }
  function render(sc, cam) {
    if (composer && q.bloom && (!sc || sc === scene)) { composer.render(); return; }
    renderer.render(sc || scene, cam || camera);
  }
  setQuality(qn);
  window.addEventListener('resize', resize);
  return { renderer, scene, camera, sun, hemi, env, setQuality, resize, render, follow, setTime, get quality() { return qn; }, size, get night() { return night; } };
}

// Sterne am Nachthimmel
export function makeStars() {
  const n = 900, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random(), v = Math.random() * 0.9 + 0.1, th = u * Math.PI * 2, ph = Math.acos(v);
    const r = 650; p[i * 3] = Math.sin(ph) * Math.cos(th) * r; p[i * 3 + 1] = Math.cos(ph) * r; p[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * r;
    const t = Math.random(); c[i * 3] = 0.85 + t * 0.15; c[i * 3 + 1] = 0.85 + Math.random() * 0.15; c[i * 3 + 2] = 1;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d');
  const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  const tex = new THREE.CanvasTexture(cv);
  const m = new THREE.PointsMaterial({ size: 7, map: tex, vertexColors: true, transparent: true, depthWrite: false, fog: false, sizeAttenuation: true });
  const s = new THREE.Points(g, m); s.renderOrder = 0; s.frustumCulled = false; s.visible = false;
  return s;
}

// Weiche Kamera, die einem Ziel folgt
export class FollowCam {
  constructor(camera) {
    this.cam = camera; this.pos = new THREE.Vector3(); this.look = new THREE.Vector3(); this.dist = 1; this.yaw = 0; this.pitch = 0;
    this.offset = new THREE.Vector3(0, 13.5, 12.5); this.zoom = 1; this.shake = 0; this.override = null;
  }
  snap(target) { this.look.copy(target); this.pos.copy(target).add(this.off()); this.apply(); }
  off() { const portrait = this.cam.aspect < 1; const k = this.zoom * (portrait ? 1.25 : 1); return this.offset.clone().multiplyScalar(k); }
  update(target, dt) {
    if (this.override) { this.override(this, dt); this.apply(); return; }
    const k = 1 - Math.exp(-dt * 4.5);
    this.look.lerp(target, k);
    const want = this.look.clone().add(this.off());
    this.pos.lerp(want, 1 - Math.exp(-dt * 6));
    this.apply();
  }
  apply() {
    this.cam.position.copy(this.pos);
    if (this.shake > 0) { this.cam.position.x += (Math.random() - 0.5) * this.shake; this.cam.position.y += (Math.random() - 0.5) * this.shake; this.shake *= 0.9; if (this.shake < 0.01) this.shake = 0; }
    this.cam.lookAt(this.look.x, this.look.y + 1.0, this.look.z);
  }
}
