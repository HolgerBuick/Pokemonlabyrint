// Die Inselwelt: 7 Inseln, Brücken, Wasser, Himmel, Pflanzen, Bauwerke, kleine Tiere
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Q, M, tubeGeo, leafGeo, shapeGeo, canvasTex, rng, drawLetter, FONT, rimify } from './models.js';
import { clamp, lerp, smooth, fbm, noise2, keep } from './util.js';
import { LETTERS, ZONES } from './data.js';

export const ISL = [
  { x: 0, z: 0, R: 30 }, { x: 66, z: -22, R: 29 }, { x: 126, z: 12, R: 28 }, { x: 188, z: -16, R: 30 },
  { x: 250, z: 14, R: 30 }, { x: 312, z: -14, R: 30 }, { x: 374, z: 12, R: 32 },
];
export const PAL = [
  { g1: '#86d85c', g2: '#5fbd47', sand: '#f4e2a8', path: '#e6c891', wet: '#c9ae78' },
  { g1: '#efc977', g2: '#dfaa5e', sand: '#f4da9b', path: '#d9a866', wet: '#cfae76' },
  { g1: '#9fd95f', g2: '#76c24b', sand: '#f2dea2', path: '#dcb47c', wet: '#c8ac78' },
  { g1: '#efd488', g2: '#e4c273', sand: '#f4dd9b', path: '#e6cf9a', wet: '#d3b884' },
  { g1: '#d9c869', g2: '#b9b553', sand: '#f1dca3', path: '#cda46d', wet: '#c6a774' },
  { g1: '#45b85a', g2: '#2f9c4a', sand: '#ecd99e', path: '#bb8f5e', wet: '#b8a072' },
  { g1: '#6a5fd0', g2: '#4a40a6', sand: '#d4c8f0', path: '#a395e6', wet: '#9a8cc9' },
];
export const TIME = { value: 0 };
export const NIGHT = { value: 0 };
const C = (h) => new THREE.Color(h);

// ---------------- Höhe ----------------
ISL.forEach((s, i) => { const r = rng(100 + i); s.s1 = r() * 6; s.s2 = r() * 6; s.s3 = r() * 6; s.flats = []; s.paths = []; s.zone = i; });
function edgeR(s, th) { return s.R * (1 + 0.07 * Math.sin(3 * th + s.s1) + 0.045 * Math.sin(5 * th + s.s2) + 0.025 * Math.sin(9 * th + s.s3)); }
function profile(d) {
  if (d < 0.66) return 1.0;
  if (d < 0.9) return 1.0 - smooth(0.66, 0.9, d) * 0.78;
  if (d < 1.06) return 0.22 - smooth(0.9, 1.06, d) * 0.97;
  return Math.max(-3, -0.75 - (d - 1.06) * 5);
}
function detail(i, x, z, d) {
  switch (i) {
    case 0: return fbm(x * 0.06, z * 0.06) * 1.0 + 0.25;
    case 1: return (Math.sin(x * 0.2 + Math.sin(z * 0.09) * 2.2) * 0.5 + 0.5) * 1.0 + fbm(x * 0.05, z * 0.05) * 0.5;
    case 2: return fbm(x * 0.05, z * 0.05) * 0.5 + 0.1;
    case 3: return -0.32 + fbm(x * 0.07, z * 0.07) * 0.35;
    case 4: return fbm(x * 0.04, z * 0.04) * 0.8 + 0.15;
    case 5: return fbm(x * 0.07, z * 0.07) * 1.1 + 0.3;
    case 6: return smooth(0.72, 0.0, d) * 3.4 + fbm(x * 0.08, z * 0.08) * 0.35;
  }
  return 0;
}
function islandH(i, x, z) {
  const s = ISL[i], dx = x - s.x, dz = z - s.z, r = Math.hypot(dx, dz), th = Math.atan2(dz, dx);
  const d = r / edgeR(s, th);
  let h = profile(d);
  if (d < 0.95) {
    let k = smooth(0.9, 0.58, d);
    for (const f of s.flats) { const fd = Math.hypot(x - f.x, z - f.z); k *= 1 - smooth(f.r + 3, f.r, fd) * (f.k ?? 1); }
    h += k * detail(i, x, z, d);
  }
  return h;
}
export function nearestIsland(x, z) {
  let best = 0, bd = 1e9;
  for (let i = 0; i < ISL.length; i++) { const d = Math.hypot(x - ISL[i].x, z - ISL[i].z) / ISL[i].R; if (d < bd) { bd = d; best = i; } }
  return { i: best, d: bd };
}
export function terrainH(x, z) { return islandH(nearestIsland(x, z).i, x, z); }

// ---------------- Brücken (Geometrie-Daten) ----------------
export const BRIDGES = [];
for (let i = 0; i < ISL.length - 1; i++) {
  const a = ISL[i], b = ISL[i + 1];
  const dir = new THREE.Vector2(b.x - a.x, b.z - a.z).normalize();
  const edge = (s, dx, dz) => { for (let r = s.R * 0.5; r < s.R * 1.2; r += 0.1) { const th = Math.atan2(dz, dx); if (profile(r / edgeR(s, th)) < 0.6) return new THREE.Vector2(s.x + dx * r, s.z + dz * r); } return new THREE.Vector2(s.x, s.z); };
  const A = edge(a, dir.x, dir.y), B = edge(b, -dir.x, -dir.y);
  a.flats.push({ x: A.x, z: A.y, r: 4 }); b.flats.push({ x: B.x, z: B.y, r: 4 });
  BRIDGES.push({ i, A, B, dir, len: A.distanceTo(B), hA: 0.62, hB: 0.62, open: false, build: 0 });
}
// Wege: Eingang -> Mitte -> Ausgang
ISL.forEach((s, i) => {
  const pts = [];
  if (i > 0) pts.push(BRIDGES[i - 1].B.clone()); else pts.push(new THREE.Vector2(s.x - 6, s.z + 8));
  pts.push(new THREE.Vector2(s.x + (i % 2 ? 3 : -3), s.z + (i % 2 ? -2 : 3)));
  if (i < ISL.length - 1) pts.push(BRIDGES[i].A.clone()); else pts.push(new THREE.Vector2(s.x + 2, s.z - 1));
  s.paths = pts;
});
// besondere flache Stellen
ISL[0].flats.push({ x: -10, z: -10, r: 7 }); // Buchstabenhaus
ISL[1].flats.push({ x: 66 + 4, z: -22 + 6, r: 6 }); // Oase
ISL[3].flats.push({ x: 188 - 14, z: -16 - 12, r: 4 }); // Leuchtturm
ISL[6].flats.push({ x: 374, z: 12, r: 4, k: 0.0 });
function distToPath(s, x, z) {
  let best = 1e9; const P = s.paths;
  for (let k = 0; k < P.length - 1; k++) {
    const ax = P[k].x, az = P[k].y, bx = P[k + 1].x, bz = P[k + 1].y;
    const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1);
    const wob = Math.sin(t * 9 + k) * 1.2;
    best = Math.min(best, Math.hypot(x - (ax + vx * t) - wob * (-vz / Math.sqrt(l2)), z - (az + vz * t) - wob * (vx / Math.sqrt(l2))));
  }
  return best;
}
export function bridgeAt(x, z, onlyOpen = true) {
  for (const b of BRIDGES) {
    if (onlyOpen && !b.open) continue;
    const px = x - b.A.x, pz = z - b.A.y, t = (px * b.dir.x + pz * b.dir.y) / b.len, lat = Math.abs(px * b.dir.y - pz * b.dir.x);
    if (t > -0.04 && t < 1.04 && lat < 1.2) return { b, t: clamp(t, 0, 1), lat };
  }
  return null;
}
export const deckY = (b, t) => lerp(b.hA, b.hB, t) + 0.2 + Math.sin(Math.PI * t) * 0.9;
export function groundH(x, z) {
  const br = bridgeAt(x, z);
  const th = terrainH(x, z);
  if (br) return Math.max(th, deckY(br.b, br.t) + 0.08);
  return th;
}
export function walkable(x, z) {
  if (bridgeAt(x, z)) return true;
  const { i, d } = nearestIsland(x, z);
  if (!ISL[i].open) return false;
  return islandH(i, x, z) > 0.18 && !inCollider(x, z, 0.25);
}
// Hindernisse
export const COLL = [];
export function inCollider(x, z, r) { for (const c of COLL) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + r) * (c.r + r)) return c; } return null; }
export function pushOut(p, r) {
  for (const c of COLL) {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r;
    if (d < m && d > 0.0001) { p.x = c.x + (dx / d) * m; p.z = c.z + (dz / d) * m; }
  }
}

// ---------------- Materialien ----------------
const matCache = new Map();
function std(color, o = {}) {
  const k = color + JSON.stringify(o, (kk, v) => (kk === 'map' ? v && v.uuid : v));
  if (matCache.has(k)) return matCache.get(k);
  const m = new THREE.MeshStandardMaterial({ color: C(color), roughness: o.r ?? 0.85, metalness: o.m ?? 0, flatShading: !!o.flat, vertexColors: !!o.vc, side: o.ds ? THREE.DoubleSide : THREE.FrontSide, emissive: C(o.e ?? '#000000'), emissiveIntensity: o.ei ?? 1, map: o.map || null, transparent: !!o.tr, opacity: o.op ?? 1 });
  if (o.wind) windify(m, o.wind);
  occlude(m);
  matCache.set(k, keep(m));
  return m;
}
// Durchsicht: Was zwischen Kamera und Spieler steht, wird gerastert durchsichtig
export const OCC = { cam: { value: new THREE.Vector3() }, tgt: { value: new THREE.Vector3() }, on: { value: 0 } };
export function occlude(m) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    sh.uniforms.uOccCam = OCC.cam; sh.uniforms.uOccTgt = OCC.tgt; sh.uniforms.uOccOn = OCC.on;
    sh.vertexShader = 'varying vec3 vOccW;\n#ifdef OCC_FADE\nattribute float iFade;\nvarying float vOccFade;\n#endif\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 occW = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        occW = instanceMatrix * occW;
      #endif
      vOccW = (modelMatrix * occW).xyz;
      #ifdef OCC_FADE
        vOccFade = iFade;
      #endif`);
    sh.fragmentShader = 'uniform vec3 uOccCam;\nuniform vec3 uOccTgt;\nuniform float uOccOn;\nvarying vec3 vOccW;\n#ifdef OCC_FADE\nvarying float vOccFade;\n#endif\n' + sh.fragmentShader.replace('void main() {', `void main() {
      if (uOccOn > 0.5) {
        float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        #ifdef OCC_FADE
          if (ign < vOccFade * 0.8) discard;
        #endif
        vec3 ab = uOccTgt - uOccCam; float L = length(ab); vec3 dd = ab / L;
        float tt = dot(vOccW - uOccCam, dd);
        if (tt > 0.5 && tt < L - 1.2) {
          float dist = length(vOccW - (uOccCam + dd * tt));
          float rad = 2.7 * tt / L;
          float k = smoothstep(rad, rad * 0.45, dist);
          if (ign < k * 0.92) discard;
        }
      }`);
  };
  m.customProgramCacheKey = () => (pk ? pk.call(m) : '') + '|occ';
  return m;
}
// Ganze Bäume ausblenden, wenn sie zwischen Kamera und Spieler stehen
export const FADERS = [];
const fadeMats = new Map();
function fadeVariant(m) {
  if (fadeMats.has(m)) return fadeMats.get(m);
  const f = m.clone(); f.defines = { ...(m.defines || {}), OCC_FADE: '' };
  f.onBeforeCompile = m.onBeforeCompile; f.customProgramCacheKey = m.customProgramCacheKey;
  fadeMats.set(m, f); return f;
}
// Kapseln aus der Form ableiten: {x, z, y0, y1, r}
function capsOf(geo, items) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox, cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  const half = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2;
  return items.map((it) => {
    const sx = Array.isArray(it.s) ? it.s[0] : it.s ?? 1, sy = Array.isArray(it.s) ? it.s[1] : it.s ?? 1, ry = it.ry || 0;
    const ox = (cx * Math.cos(ry) + cz * Math.sin(ry)) * sx, oz = (-cx * Math.sin(ry) + cz * Math.cos(ry)) * sx;
    return { x: it.x + ox, z: it.z + oz, y0: it.y + Math.max(0, bb.min.y) * sy, y1: it.y + bb.max.y * sy, r: half * sx * 0.9 };
  });
}
function makeFader(im, caps) {
  const src = im.geometry, geo = new THREE.BufferGeometry();
  for (const k in src.attributes) geo.setAttribute(k, src.attributes[k]);
  if (src.index) geo.setIndex(src.index);
  geo.groups = src.groups; geo.boundingBox = src.boundingBox; geo.boundingSphere = src.boundingSphere;
  const attr = new THREE.InstancedBufferAttribute(new Float32Array(caps.length), 1); attr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('iFade', attr);
  im.geometry = geo; im.material = fadeVariant(im.material);
  FADERS.push({ im, attr, caps, isl: nearestIsland(caps[0].x, caps[0].z).i, any: false });
}
const _fp = new THREE.Vector3(), _fd = new THREE.Vector3();
// cam: Kameraposition, tgt: Blickziel (Spieler), extra: zusätzlicher Radius (z. B. beim Fest)
export function updateFade(cam, tgt, dt, isl, extra = 0) {
  _fd.subVectors(cam, tgt);
  const k = Math.min(1, dt * 7);
  for (const F of FADERS) {
    const near = Math.abs(F.isl - isl) <= 1;
    if (!near && !F.any) continue;
    const a = F.attr.array; let any = false, changed = false;
    for (let n = 0; n < F.caps.length; n++) {
      let want = 0;
      if (near) {
        const c = F.caps[n], R = c.r + extra;
        for (let t = 0.03; t < 0.8; t += 0.045) {
          _fp.copy(tgt).addScaledVector(_fd, t);
          if (_fp.y > c.y1 + R) break;
          const dx = _fp.x - c.x, dz = _fp.z - c.z, v = _fp.y < c.y0 ? c.y0 - _fp.y : 0;
          if (dx * dx + dz * dz + v * v < R * R) { want = 1; break; }
        }
      }
      const nv = a[n] + (want - a[n]) * k, fv = Math.abs(nv - want) < 0.01 ? want : nv;
      if (fv !== a[n]) { a[n] = fv; changed = true; }
      if (fv > 0) any = true;
    }
    F.any = any;
    if (changed) F.attr.needsUpdate = true;
  }
}
function windify(m, k) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = TIME;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
      #else
        vec3 ip = vec3(0.0);
      #endif
      float hh = max(position.y, 0.0);
      float sw = sin(uTime * 1.7 + ip.x * 0.37 + ip.z * 0.21) * 0.6 + sin(uTime * 2.9 + ip.x * 0.13) * 0.3;
      transformed.x += sw * ${k.toFixed(3)} * hh * hh;
      transformed.z += cos(uTime * 1.3 + ip.z * 0.29) * ${(k * 0.6).toFixed(3)} * hh * hh;`);
    // flache Halme: die Rückseite bekommt sonst die Normale nach unten und wirkt wie eine dunkle Scherbe
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      #ifdef DOUBLE_SIDED
        normal *= faceDirection;
      #endif`);
  };
  m.customProgramCacheKey = () => 'wind' + k;
}

// ---------------- Geometrie-Helfer ----------------
function prep(g, color, ao) {
  if (!g.attributes.normal) g.computeVertexNormals();
  g = g.index ? g.toNonIndexed() : g;
  for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  const c = C(color || '#ffffff'), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  let y0 = 0, y1 = 1;
  if (ao) { g.computeBoundingBox(); y0 = g.boundingBox.min.y; y1 = g.boundingBox.max.y; }
  const P = g.attributes.position;
  for (let i = 0; i < n; i++) {
    let k = 1;
    if (ao) { const t = (P.getY(i) - y0) / Math.max(0.001, y1 - y0); k = ao[0] + (ao[1] - ao[0]) * Math.pow(t, 0.8); }
    arr[i * 3] = c.r * k; arr[i * 3 + 1] = c.g * k; arr[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}
const merge = (list) => mergeGeometries(list, false);
// Farbverlauf nach Höhe (unten dunkler = mehr Tiefe)
function aoTint(g, lo = 0.62, hi = 1.12, pw = 0.9) {
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, P = g.attributes.position, Cc = g.attributes.color;
  for (let i = 0; i < P.count; i++) { const t = Math.pow((P.getY(i) - y0) / Math.max(0.001, y1 - y0), pw), k = lo + (hi - lo) * t; Cc.setXYZ(i, Cc.getX(i) * k, Cc.getY(i) * k, Cc.getZ(i) * k); }
  return g;
}
function jitter(g, amt, seed = 1) {
  const p = g.attributes.position, r = rng(seed), map = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = p.getX(i).toFixed(3) + ',' + p.getY(i).toFixed(3) + ',' + p.getZ(i).toFixed(3);
    if (!map.has(k)) map.set(k, [(r() - 0.5) * amt, (r() - 0.5) * amt, (r() - 0.5) * amt]);
    const d = map.get(k); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]);
  }
  g.computeVertexNormals();
  return g;
}
const T = (g, x, y, z) => { g.translate(x, y, z); return g; };
const S = (g, x, y, z) => { g.scale(x, y ?? x, z ?? x); return g; };
const R = (g, x, y, z) => { if (x) g.rotateX(x); if (y) g.rotateY(y); if (z) g.rotateZ(z); return g; };
const blob = (r, x, y, z, det = 3, seed = 1, sy = 1) => { let g = new THREE.IcosahedronGeometry(r, det); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); S(g, 1, sy, 1); T(g, x, y, z); return jitter(g, r * 0.1, seed); };

const GEO = {};
function buildGeos() {
  const d = Q.seg < 1 ? 2 : 3;
  // runder Baum
  GEO.trunk = prep(T(new THREE.CylinderGeometry(0.16, 0.28, 2.2, 8), 0, 1.1, 0), '#8a5a35');
  GEO.crown = aoTint(merge([blob(1.35, 0, 2.7, 0, d, 2), blob(0.95, 0.85, 2.35, 0.35, d, 3), blob(1.0, -0.8, 2.45, -0.25, d, 4), blob(0.9, 0.1, 3.4, -0.1, d, 5), blob(0.8, -0.2, 2.3, 0.9, d, 6)].map((g) => prep(g))));
  // Palme
  const palmCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.3, 1.6, 0), new THREE.Vector3(0.9, 3.2, 0), new THREE.Vector3(1.6, 4.4, 0)]);
  GEO.palmTrunk = prep(tubeGeo(palmCurve, [0.24, 0.19, 0.16, 0.14], { seg: 24, rseg: 8, rmod: (t) => 1 + 0.12 * Math.max(0, Math.sin(t * 70)) }), '#a8744a');
  const fr = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const g = leafGeo(2.4, 0.42, 0.04, { bend: -0.9 }); R(g, -1.2 - (i % 2) * 0.2, a, 0); T(g, 1.6, 4.45, 0); fr.push(prep(g)); }
  GEO.palmLeaves = merge(fr);
  GEO.nuts = merge([0, 1, 2].map((i) => prep(T(new THREE.SphereGeometry(0.17, 10, 8), 1.6 + Math.cos(i * 2.1) * 0.2, 4.2, Math.sin(i * 2.1) * 0.2), '#6b4423')));
  // Busch, Stein
  GEO.bush = aoTint(merge([blob(0.7, 0, 0.45, 0, d, 7, 0.8), blob(0.55, 0.55, 0.35, 0.1, d, 8, 0.8), blob(0.5, -0.5, 0.35, -0.1, d, 9, 0.8)].map((g) => prep(g))));
  GEO.rock = prep(jitter(S(new THREE.DodecahedronGeometry(1, 1), 1, 0.7, 1), 0.25, 11));
  // Kaktus
  const cap = (r, h, x, y, z, rz = 0) => R(T(new THREE.CapsuleGeometry(r, h, 4, 10), x, y, z), 0, 0, rz);
  GEO.cactus = merge([cap(0.35, 2.2, 0, 1.4, 0), T(R(new THREE.CapsuleGeometry(0.22, 0.6, 4, 10), 0, 0, Math.PI / 2), 0.55, 1.2, 0), cap(0.22, 0.7, 0.85, 1.65, 0), T(R(new THREE.CapsuleGeometry(0.2, 0.5, 4, 10), 0, 0, Math.PI / 2), -0.5, 1.6, 0), cap(0.2, 0.5, -0.75, 1.95, 0)].map((g) => prep(g, '#4caf50')));
  // Blume
  const pet = [];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; pet.push(prep(T(S(new THREE.SphereGeometry(0.12, 8, 6), 1, 0.35, 0.7), Math.cos(a) * 0.12, 0.42, Math.sin(a) * 0.12))); }
  GEO.petals = merge(pet);
  GEO.fcenter = prep(T(S(new THREE.SphereGeometry(0.075, 8, 6), 1, 0.6, 1), 0, 0.45, 0), '#ffcc33');
  GEO.stem = prep(T(new THREE.CylinderGeometry(0.02, 0.025, 0.42, 5), 0, 0.21, 0), '#3f9a3a');
  // Gras
  // Grasbüschel: auf guten Geräten gebogene, breitere Halme mit runder Spitze, sonst ein Dreieck je Halm
  const bent = Q.seg >= 1;
  const grassG = (n, h, w) => {
    const list = [], r = rng(n * 13 + h * 7);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, hh = h * (0.6 + r() * 0.5);
      // [x, y, z, Helligkeit]: unten dunkler, oben hell
      const p = bent
        ? [[-w, 0, 0, 0.72], [w, 0, 0, 0.72], [-w * 0.85, hh * 0.55, hh * 0.08, 0.98], [w * 0.85, hh * 0.55, hh * 0.08, 0.98], [-w * 0.3, hh * 0.92, hh * 0.24, 1.18], [w * 0.3, hh * 0.92, hh * 0.24, 1.18]]
        : [[-w, 0, 0, 0.72], [w, 0, 0, 0.72], [0, hh, 0, 1.22]];
      const tri = bent ? [0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4] : [0, 1, 2];
      const g = new THREE.BufferGeometry();
      const attr = (fn, size) => new THREE.Float32BufferAttribute(tri.flatMap((k) => fn(p[k])), size);
      g.setAttribute('position', attr((q) => q.slice(0, 3), 3));
      g.setAttribute('normal', attr(() => [0, 1, 0.12], 3));
      g.setAttribute('uv', attr((q) => [q[0] > 0 ? 1 : 0, q[1] / hh], 2));
      g.setAttribute('color', attr((q) => [q[3], q[3], q[3] * 0.92], 3));
      R(g, 0.25 * (r() - 0.5), a, 0.3 * (r() - 0.5)); T(g, (r() - 0.5) * 0.35, 0, (r() - 0.5) * 0.35); list.push(g);
    }
    return merge(list);
  };
  GEO.grass = grassG(7, 0.55, 0.07);
  GEO.tallGrass = grassG(9, 1.3, 0.1);
  // Pilz
  GEO.mstem = prep(T(new THREE.CylinderGeometry(0.09, 0.12, 0.4, 8), 0, 0.2, 0), '#fff4e0');
  GEO.mcap = prep(T(S(new THREE.SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 1, 0.75, 1), 0, 0.36, 0));
  // Kristall
  GEO.crystal = prep(T(S(new THREE.OctahedronGeometry(0.5, 0), 0.55, 1.6, 0.55), 0, 0.7, 0));
  // Akazie
  GEO.acTrunk = merge([prep(tubeGeo([[0, 0, 0], [0.2, 1.4, 0], [-0.6, 2.8, 0.1]], [0.2, 0.14, 0.1], { seg: 10, rseg: 7 }), '#7a5233'), prep(tubeGeo([[0.15, 1.2, 0], [0.9, 2.3, 0.2], [1.2, 2.9, 0.1]], [0.12, 0.1, 0.08], { seg: 10, rseg: 7 }), '#7a5233')]);
  GEO.acCrown = aoTint(merge([blob(1.6, -0.4, 3.0, 0, d, 21, 0.28), blob(1.3, 1.1, 3.05, 0.2, d, 22, 0.3), blob(1.1, 0.3, 3.3, -0.6, d, 23, 0.3)].map((g) => prep(g))));
  // Dschungelbaum
  GEO.jTrunk = prep(tubeGeo([[0, 0, 0], [0.3, 2.5, 0], [-0.2, 5.0, 0.2], [0.1, 6.6, 0]], [0.42, 0.3, 0.24, 0.2], { seg: 16, rseg: 9 }), '#6d4a30');
  GEO.jCrown = aoTint(merge([blob(2.0, 0, 7.0, 0, d, 31, 0.6), blob(1.5, 1.5, 6.4, 0.5, d, 32, 0.6), blob(1.6, -1.4, 6.5, -0.4, d, 33, 0.6), blob(1.3, 0.4, 7.7, -0.6, d, 34, 0.6)].map((g) => prep(g))));
  const vines = []; for (let i = 0; i < 6; i++) { const a = i * 1.1, rr = 1.4 + (i % 3) * 0.3; vines.push(prep(tubeGeo([[Math.cos(a) * rr, 6.4, Math.sin(a) * rr], [Math.cos(a) * rr * 1.05, 5.2, Math.sin(a) * rr], [Math.cos(a) * rr * 1.1, 3.8 + (i % 2), Math.sin(a) * rr * 1.1]], 0.04, { seg: 8, rseg: 5 }), '#3f8f3a')); }
  GEO.vines = merge(vines);
  // großes Blatt
  const bl = []; for (let i = 0; i < 5; i++) { const g = leafGeo(1.3, 0.55, 0.03, { bend: -0.5, cup: 0.4 }); R(g, -0.7, (i / 5) * Math.PI * 2, 0); bl.push(prep(g)); }
  GEO.bigLeaf = merge(bl);
  // Maispflanze
  const cl = [prep(T(new THREE.CylinderGeometry(0.05, 0.07, 2.2, 6), 0, 1.1, 0), '#5fa83c')];
  for (let i = 0; i < 4; i++) { const g = leafGeo(0.9, 0.12, 0.02, { bend: -0.5 }); R(g, -0.9, i * 1.6, 0); T(g, 0, 0.6 + i * 0.35, 0); cl.push(prep(g, '#6dbb45')); }
  cl.push(prep(T(new THREE.CapsuleGeometry(0.09, 0.3, 4, 8), 0.12, 1.4, 0), '#ffd23f'));
  GEO.cornPlant = merge(cl);
  // Seestern
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.1 : 0.28; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); } st.closePath();
  GEO.starfish = prep(T(R(new THREE.ExtrudeGeometry(st, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 }), -Math.PI / 2, 0, 0), 0, 0.05, 0));
  GEO.lily = prep(T(new THREE.CylinderGeometry(0.6, 0.6, 0.04, 16, 1, false, 0.3, Math.PI * 2 - 0.6), 0, 0, 0), '#4caf50');
  Object.values(GEO).forEach(keep);
}

// Instanzen erzeugen. items: {x,y,z,s,ry,c}
const dummy = new THREE.Object3D();
function inst(geo, mat, items, parent, o = {}) {
  if (!items.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z); dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
    if (Array.isArray(it.s)) dummy.scale.set(it.s[0], it.s[1], it.s[2]); else dummy.scale.setScalar(it.s ?? 1);
    dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
    if (it.c) im.setColorAt(i, C(it.c));
  });
  im.castShadow = o.cast ?? true; im.receiveShadow = o.receive ?? true;
  im.computeBoundingSphere();
  if (o.fade) makeFader(im, o.fade === true ? capsOf(geo, items) : o.fade);
  parent.add(im);
  return im;
}

// ---------------- Terrain-Mesh ----------------
function terrainMat() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = TIME;
    sh.vertexShader = 'varying vec3 vW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uTime;\nvarying vec3 vW;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float wv = 0.05 * sin(uTime * 1.4 + vW.x * 0.35 + vW.z * 0.2) + 0.03 * sin(uTime * 2.3 - vW.z * 0.5);
      float foam = smoothstep(0.16, 0.0, abs(vW.y - 0.04 - wv)) * (0.75 + 0.25 * sin(vW.x * 3.0 + vW.z * 2.0 + uTime * 2.0));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), foam * 0.85);`);
  };
  return m;
}
function buildIsland(i, parent) {
  const s = ISL[i], P = PAL[i];
  const NR = Math.round(56 * Q.seg), NS = Math.round(136 * Q.seg), maxD = 1.3;
  const pos = [], col = [], idx = [];
  const c1 = C(P.g1), c2 = C(P.g2), cs = C(P.sand), cp = C(P.path), cw = C(P.wet), deep = C('#8c7a55'), tmp = new THREE.Color();
  const colorAt = (x, z, h, d) => {
    const n = fbm(x * 0.09 + i * 10, z * 0.09) * 0.5 + 0.5;
    tmp.copy(c1).lerp(c2, clamp(n * 1.2 - 0.1, 0, 1));
    if (i === 6) tmp.lerp(C('#9c8ff0'), Math.max(0, noise2(x * 0.5, z * 0.5)) * 0.4);
    const pk = smooth(1.9, 1.1, distToPath(s, x, z)) * smooth(0.25, 0.45, h);
    tmp.lerp(cp, pk * 0.9);
    const sandK = smooth(0.62, 0.32, h) + (i === 3 ? 0.0 : 0);
    tmp.lerp(cs, sandK);
    if (h < 0.05) tmp.lerp(cw, smooth(0.05, -0.3, h));
    if (h < -0.4) tmp.lerp(deep, smooth(-0.4, -2.0, h));
    // leichtes Abdunkeln in Senken
    tmp.multiplyScalar(0.94 + 0.12 * clamp(noise2(x * 0.25, z * 0.25) * 0.5 + 0.5, 0, 1));
    return tmp;
  };
  pos.push(s.x, islandH(i, s.x, s.z), s.z); { const c = colorAt(s.x, s.z, 1, 0); col.push(c.r, c.g, c.b); }
  for (let r = 1; r <= NR; r++) {
    const dd = (r / NR) * maxD;
    for (let k = 0; k < NS; k++) {
      const th = (k / NS) * Math.PI * 2, rr = dd * edgeR(s, th);
      const x = s.x + Math.cos(th) * rr, z = s.z + Math.sin(th) * rr, h = islandH(i, x, z);
      pos.push(x, h, z);
      const c = colorAt(x, z, h, dd); col.push(c.r, c.g, c.b);
    }
  }
  for (let k = 0; k < NS; k++) idx.push(0, 1 + ((k + 1) % NS), 1 + k);
  for (let r = 1; r < NR; r++) for (let k = 0; k < NS; k++) {
    const a = 1 + (r - 1) * NS + k, b = 1 + (r - 1) * NS + ((k + 1) % NS), c = a + NS, d2 = b + NS;
    idx.push(a, b, c, b, d2, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, terrainMat()); m.receiveShadow = true; m.name = 'island' + i;
  parent.add(m);
  return m;
}

// ---------------- Verteilen ----------------
function scatter(i, n, o = {}) {
  const s = ISL[i], r = rng(o.seed ?? (i * 97 + n)), out = [];
  let tries = 0;
  while (out.length < n && tries < n * 60) {
    tries++;
    let x, z;
    if (o.around) { const a = r() * Math.PI * 2, rr = (o.around.r0 ?? 0) + r() * o.around.r; x = o.around.x + Math.cos(a) * rr; z = o.around.z + Math.sin(a) * rr; }
    else { const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * s.R * (o.maxD ?? 0.85); x = s.x + Math.cos(a) * rr; z = s.z + Math.sin(a) * rr; }
    const h = islandH(i, x, z);
    if (h < (o.minH ?? 0.4)) continue;
    if (o.maxH !== undefined && h > o.maxH) continue;
    if (!o.onPath && distToPath(s, x, z) < (o.pathGap ?? 2.4)) continue;
    if (o.gap && inCollider(x, z, o.gap)) continue;
    if (o.sep && out.some((p) => Math.hypot(p.x - x, p.z - z) < o.sep)) continue;
    if (s.reserved && s.reserved.some((q) => !(o.soft && q.soft) && Math.hypot(q.x - x, q.z - z) < q.r)) continue;
    out.push({ x, y: h, z, r: r() });
  }
  return out;
}
function reserve(i, x, z, r, soft = false) { (ISL[i].reserved ||= []).push({ x, z, r, soft }); }
// Festplatz für das große Finale (frei von Bäumen und Steinen)
export const PARTY = { x: -4, z: 13 };

// ---------------- Einzelbauten ----------------
function arch(w, h) { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.closePath(); return s; }
function letterHouse(parent, x, z, y) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const wall = std('#fff6ea', { r: 0.8 }), blue = occlude(rimify(new THREE.MeshStandardMaterial({ color: '#3d9be0', roughness: 0.35, metalness: 0.1 }), 0.25)), gold = std('#ffcc3d', { r: 0.3, m: 0.6 });
  const add = (geo, mat, px, py, pz, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(new THREE.CylinderGeometry(3.4, 3.6, 0.4, 32), std('#e3c9a0'), 0, 0.2, 0);
  add(new THREE.CylinderGeometry(3.0, 3.0, 2.8, 32), wall, 0, 1.8, 0);
  add(new THREE.TorusGeometry(3.02, 0.12, 8, 40), gold, 0, 3.2, 0).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(3.0, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), blue, 0, 3.2, 0);
  add(new THREE.SphereGeometry(0.35, 16, 12), gold, 0, 6.3, 0);
  add(new THREE.ConeGeometry(0.18, 0.7, 12), gold, 0, 6.85, 0);
  // Tür und Fenster mit Bögen
  const door = add(new THREE.ExtrudeGeometry(arch(1.4, 2.2), { depth: 0.2, bevelEnabled: false }), std('#9a5b2e'), 0, 0.4, 2.92);
  add(new THREE.ExtrudeGeometry(arch(1.7, 2.45), { depth: 0.12, bevelEnabled: false }), gold, 0, 0.38, 2.88);
  door.position.z = 2.95;
  for (const a of [-1.1, 1.1, Math.PI - 0.6, Math.PI + 0.6, Math.PI]) {
    const w = add(new THREE.ExtrudeGeometry(arch(0.8, 1.2), { depth: 0.1, bevelEnabled: false }), std('#7fd3ff', { r: 0.1, m: 0.2, e: '#2a6fb0', ei: 0.2 }), Math.sin(a) * 2.97, 1.35, Math.cos(a) * 2.97, a);
  }
  // Schild mit حروف
  const sign = canvasTex(512, 160, (c, w, h) => { c.fillStyle = '#2f6fc2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ffcc3d'; c.lineWidth = 12; c.strokeRect(6, 6, w - 12, h - 12); drawLetter(c, 'بَيْتُ الحُرُوف', w / 2, h / 2 + 6, 92, '#ffffff'); });
  const sg = add(new THREE.PlaneGeometry(2.6, 0.8), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.5 }), 0, 3.05, 3.07);
  // Laternen
  for (const sx of [-1.6, 1.6]) { add(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), std('#5a4030'), sx, 0.8, 3.9); add(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffd76a' }), sx, 1.7, 3.9); }
  COLL.push({ x, z, r: 3.5 });
  return g;
}
function windmill(parent, x, z, y) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(new THREE.CylinderGeometry(1.0, 1.6, 5, 12), std('#fff1dc'), 0, 2.5, 0);
  add(new THREE.ConeGeometry(1.35, 1.6, 12), std('#d9534f'), 0, 5.8, 0);
  add(new THREE.ExtrudeGeometry(arch(0.8, 1.4), { depth: 0.1, bevelEnabled: false }), std('#8a5a35'), 0, 0, 1.45);
  const hub = new THREE.Group(); hub.position.set(0, 4.6, 1.2); g.add(hub);
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3.2, 0.06), std('#ffffff')); b.position.y = 1.7; const p = new THREE.Group(); p.rotation.z = (i * Math.PI) / 2; p.add(b); b.castShadow = true; hub.add(p); const fr = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.2, 0.1), std('#9a6a40')); fr.position.set(-0.28, 1.7, 0.02); p.add(fr); }
  COLL.push({ x, z, r: 1.7 });
  return (dt) => { hub.rotation.z -= dt * 0.8; };
}
function lighthouse(parent, x, z, y) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const stripes = canvasTex(64, 256, (c, w, h) => { for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e5383b'; c.fillRect(0, (i * h) / 6, w, h / 6); } });
  const add = (geo, mat, px, py, pz) => { const m = new THREE.Mesh(geo, mat); m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(new THREE.CylinderGeometry(1.8, 2.0, 0.6, 20), std('#b8bcc6'), 0, 0.3, 0);
  add(new THREE.CylinderGeometry(0.95, 1.4, 7.5, 20), std('#ffffff', { map: stripes, r: 0.6 }), 0, 4.3, 0);
  add(new THREE.CylinderGeometry(1.3, 1.3, 0.2, 20), std('#3a3a48'), 0, 8.1, 0);
  add(new THREE.CylinderGeometry(0.75, 0.75, 1.1, 16), new THREE.MeshBasicMaterial({ color: '#fff3b0' }), 0, 8.75, 0);
  add(new THREE.ConeGeometry(1.0, 1.0, 16), std('#e5383b'), 0, 9.8, 0);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.4, 10, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff7c2', transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.geometry.translate(0, -5, 0); beam.rotation.z = Math.PI / 2;
  const bp = new THREE.Group(); bp.position.set(0, 8.75, 0); bp.add(beam); g.add(bp);
  COLL.push({ x, z, r: 2.0 });
  return (dt) => { bp.rotation.y += dt * 0.7; };
}
function tent(parent, x, z, y) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = 0.4; parent.add(g);
  const stripes = canvasTex(256, 64, (c, w, h) => { for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#fff3dc' : '#d6334a'; c.fillRect((i * w) / 16, 0, w / 16, h); } c.fillStyle = '#ffd54a'; c.fillRect(0, h - 10, w, 10); });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(3, 2.4, 16, 1, true), std('#ffffff', { map: stripes, ds: true }));
  cone.position.y = 2.6; cone.castShadow = true; g.add(cone);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 1.4, 16, 1, true, 0.6, Math.PI * 2 - 1.2), std('#ffffff', { map: stripes, ds: true }));
  wall.position.y = 0.7; wall.castShadow = true; g.add(wall);
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.8, 24), std('#8e3b8f')); rug.rotation.x = -Math.PI / 2; rug.position.y = 0.03; g.add(rug);
  COLL.push({ x, z, r: 3.0 });
}
function pyramid(parent, x, z, y, s = 1) {
  const tex = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#e8c27a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c89d55'; c.lineWidth = 3; for (let i = 0; i < 10; i++) { c.beginPath(); c.moveTo(0, (i * h) / 10); c.lineTo(w, (i * h) / 10); c.stroke(); } });
  const m = new THREE.Mesh(new THREE.ConeGeometry(4.5 * s, 5 * s, 4), std('#ffffff', { map: tex, flat: true }));
  m.position.set(x, y + 2.3 * s, z); m.rotation.y = Math.PI / 4; m.castShadow = m.receiveShadow = true; parent.add(m);
  COLL.push({ x, z, r: 3.6 * s });
}
function umbrella(parent, x, z, y, colA, colB) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.set(0, (x * 7.3) % 6.28, 0); parent.add(g);
  const tex = canvasTex(256, 32, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? colA : colB; c.fillRect((i * w) / 8, 0, w / 8, h); } });
  const tilt = new THREE.Group(); tilt.rotation.set(0.12, 0, 0.1); g.add(tilt);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.9, 6), std('#f5f5f5')); pole.position.y = 1.2; tilt.add(pole);
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.6, 16, 1, true), std('#ffffff', { map: tex, ds: true })); top.position.y = 2.55; top.castShadow = true; tilt.add(top);
  const towel = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.04, 1.8), std(colA)); towel.position.set(1.3, 0.06, 0.3); towel.receiveShadow = true; g.add(towel);
  COLL.push({ x, z, r: 0.4 });
}
function sandcastle(parent, x, z, y) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const m = std('#ecd08f');
  const add = (geo, px, py, pz) => { const mm = new THREE.Mesh(geo, m); mm.position.set(px, py, pz); mm.castShadow = mm.receiveShadow = true; g.add(mm); };
  add(new THREE.BoxGeometry(1.6, 0.6, 1.6), 0, 0.3, 0);
  for (const [px, pz] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) { add(new THREE.CylinderGeometry(0.3, 0.34, 1.0, 10), px, 0.5, pz); add(new THREE.ConeGeometry(0.34, 0.5, 10), px, 1.25, pz); }
  add(new THREE.CylinderGeometry(0.4, 0.45, 1.3, 12), 0, 0.9, 0); add(new THREE.ConeGeometry(0.45, 0.7, 12), 0, 1.9, 0);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.25), std('#ff4d6d', { ds: true })); flag.position.set(0.2, 2.45, 0); g.add(flag);
  COLL.push({ x, z, r: 1.2 });
}
function telescope(parent, x, z, y) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const gold = std('#ffcc3d', { r: 0.3, m: 0.7 }), dk = std('#3a3f7a', { r: 0.4, m: 0.3 });
  for (let i = 0; i < 3; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), gold); const a = (i / 3) * Math.PI * 2; l.position.set(Math.cos(a) * 0.4, 0.85, Math.sin(a) * 0.4); l.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); g.add(l); }
  const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.2, 14), dk); tb.position.set(0.3, 2.0, 0); tb.rotation.z = -1.0; tb.castShadow = true; g.add(tb);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 8, 16), gold); ring.position.set(1.18, 2.6, 0); ring.rotation.y = Math.PI / 2; ring.rotation.x = 0.55; g.add(ring);
  COLL.push({ x, z, r: 0.8 });
}
function waterfall(parent, x, z, y) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const rockM = std('#8d8f9c', { flat: true });
  for (const [px, py, pz, s] of [[0, 2.0, -1.2, 2.6], [-2.2, 1.3, -0.8, 1.8], [2.3, 1.4, -0.9, 1.9], [0, 4.3, -1.6, 1.9], [-1.4, 3.6, -1.6, 1.5], [1.5, 3.5, -1.5, 1.6]]) {
    const r = new THREE.Mesh(GEO.rock, rockM); r.position.set(px, py, pz); r.scale.setScalar(s); r.rotation.y = px; r.castShadow = r.receiveShadow = true; g.add(r);
  }
  const ft = canvasTex(64, 256, (c, w, h) => { c.fillStyle = '#7fd4ff'; c.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.3 + Math.random() * 0.6) + ')'; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 20 + Math.random() * 40); } }, [1, 1]);
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 5.2), new THREE.MeshBasicMaterial({ map: ft, transparent: true, opacity: 0.9 }));
  fall.position.set(0, 2.9, 0.35); g.add(fall);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 28), new THREE.MeshStandardMaterial({ color: '#4cc3f2', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.88 }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.12, 1.6); g.add(pool);
  COLL.push({ x, z: z - 1, r: 3.2 }); COLL.push({ x, z: z + 1.6, r: 2.4 });
  return (dt) => { ft.offset.y += dt * 0.9; };
}
function pond(parent, x, z, y, r) {
  const w = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ color: '#46c0ee', roughness: 0.06, metalness: 0.15, transparent: true, opacity: 0.9 }));
  w.rotation.x = -Math.PI / 2; w.position.set(x, y + 0.08, z); w.receiveShadow = true; parent.add(w);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.22, 8, 40), std('#bfc3cc', { flat: true })); rim.rotation.x = Math.PI / 2; rim.position.set(x, y + 0.05, z); rim.receiveShadow = true; parent.add(rim);
  const items = []; for (let i = 0; i < 5; i++) { const a = i * 1.3, rr = r * 0.6 * ((i % 3) / 3 + 0.3); items.push({ x: x + Math.cos(a) * rr, y: y + 0.11, z: z + Math.sin(a) * rr, s: 0.5 + (i % 2) * 0.25, ry: a }); }
  inst(GEO.lily, std('#ffffff', { vc: true }), items, parent, { cast: false });
  COLL.push({ x, z, r: r + 0.2 });
}
function signBoard(parent, x, z, y, ry) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  for (const sx of [-1.1, 1.1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.0, 6), std('#8a5a35')); p.position.set(sx, 1.0, 0); p.castShadow = true; g.add(p); }
  const b = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.0, 0.12), [std('#9a6a40'), std('#9a6a40'), std('#9a6a40'), std('#9a6a40'), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), std('#9a6a40')]);
  b.position.y = 1.65; b.castShadow = true; g.add(b);
  COLL.push({ x, z, r: 0.5 });
  return { cv, tex };
}

// ---------------- Welt bauen ----------------
export function buildWorld(scene) {
  buildGeos();
  const root = new THREE.Group(); root.name = 'world'; scene.add(root);
  const updaters = [];
  const islands = ISL.map((s, i) => { const g = new THREE.Group(); g.name = 'isl' + i; root.add(g); return g; });
  const H = (i, x, z) => islandH(i, x, z);
  const leafMat = std('#ffffff', { vc: true, wind: 0.012 });
  const vcMat = std('#ffffff', { vc: true });
  const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }); windify(grassMat, 0.12);
  const signs = [];

  // Reservierte Plätze
  reserve(0, -10, -10, 6); reserve(1, 70, -16, 6); reserve(3, 174, -28, 4); reserve(6, 374, 12, 4);
  reserve(0, PARTY.x, PARTY.z, 9.5, true);

  ISL.forEach((s, i) => {
    const g = islands[i];
    buildIsland(i, g);
    const trees = [], crowns = [], bushes = [], rocks = [], flowers = [], centers = [], stems = [], grass = [], tall = [];
    const greens = ['#5cc25a', '#4fb552', '#6fd060', '#48a84e'];
    const addTree = (p, sc, col) => { trees.push({ x: p.x, y: p.y - 0.1, z: p.z, s: sc, ry: p.r * 6 }); crowns.push({ x: p.x, y: p.y - 0.1, z: p.z, s: sc, ry: p.r * 6, c: col }); COLL.push({ x: p.x, z: p.z, r: 0.45 * sc }); };
    const flowerCols = ['#ff6f9f', '#ffffff', '#ffd23a', '#b38bff', '#ff8a3d', '#ff4d6d', '#7fd3ff'];
    const addFlowers = (n, seed, cols = flowerCols) => scatter(i, n, { seed, minH: 0.45, pathGap: 1.6, soft: true }).forEach((p, k) => { const sc = 0.8 + p.r * 0.6; flowers.push({ x: p.x, y: p.y, z: p.z, s: sc, ry: p.r * 6, c: cols[k % cols.length] }); centers.push({ x: p.x, y: p.y, z: p.z, s: sc }); stems.push({ x: p.x, y: p.y, z: p.z, s: sc }); });
    const addGrass = (n, seed, col1, col2) => scatter(i, n, { seed, minH: 0.35, pathGap: 1.3, soft: true }).forEach((p, k) => grass.push({ x: p.x, y: p.y - 0.02, z: p.z, s: 0.8 + p.r * 0.7, ry: p.r * 6, c: k % 2 ? col1 : col2 }));
    const addTall = (cx, cz, n, seed, col) => scatter(i, n, { seed, around: { x: cx, z: cz, r: 4.5 }, minH: 0.4, pathGap: 1.2 }).forEach((p) => tall.push({ x: p.x, y: p.y - 0.05, z: p.z, s: 0.8 + p.r * 0.5, ry: p.r * 6, c: col }));

    if (i === 0) { // Blumenwiese
      letterHouse(g, -10, -10, H(0, -10, -10));
      pond(g, 12, -8, H(0, 12, -8), 3.6);
      scatter(0, 14, { seed: 5, gap: 2.5, sep: 4.5, maxD: 0.82 }).forEach((p) => addTree(p, 0.9 + p.r * 0.5, greens[Math.floor(p.r * 4)]));
      scatter(0, 12, { seed: 6, gap: 1.2, sep: 2 }).forEach((p) => { bushes.push({ x: p.x, y: p.y - 0.1, z: p.z, s: 0.8 + p.r * 0.6, ry: p.r * 6, c: greens[Math.floor(p.r * 4)] }); COLL.push({ x: p.x, z: p.z, r: 0.7 }); });
      addFlowers(260, 7); addGrass(380, 8, '#6fcf4a', '#58b843');
      addTall(6, 10, 120, 9, '#4fb84a'); addTall(-14, 8, 110, 10, '#4caf50');
    } else if (i === 1) { // Wüste
      pond(g, 70, -16, H(1, 70, -16), 4.2);
      const palms = [];
      scatter(1, 6, { seed: 11, around: { x: 70, z: -16, r: 3, r0: 5.2 }, minH: 0.4, pathGap: 1.5 }).forEach((p) => palms.push(p));
      scatter(1, 6, { seed: 12, gap: 2, sep: 6 }).forEach((p) => palms.push(p));
      palms.forEach((p) => COLL.push({ x: p.x, z: p.z, r: 0.4 }));
      const pl = palms.map((p) => ({ x: p.x, y: p.y - 0.1, z: p.z, s: 0.85 + p.r * 0.35, ry: p.r * 6 }));
      const pc = capsOf(GEO.palmLeaves, pl);
      inst(GEO.palmTrunk, vcMat, pl, g, { fade: pc }); inst(GEO.palmLeaves, std('#ffffff', { vc: true, wind: 0.01, ds: true }), pl.map((p) => ({ ...p, c: '#4caf50' })), g, { fade: pc }); inst(GEO.nuts, vcMat, pl, g, { fade: pc });
      tent(g, 52, -30, H(1, 52, -30)); pyramid(g, 80, -36, H(1, 80, -36), 1.1); pyramid(g, 88, -28, H(1, 88, -28), 0.6);
      const cac = scatter(1, 12, { seed: 13, gap: 1.5, sep: 3 }); cac.forEach((p) => COLL.push({ x: p.x, z: p.z, r: 0.5 }));
      inst(GEO.cactus, vcMat, cac.map((p) => ({ x: p.x, y: p.y - 0.1, z: p.z, s: 0.6 + p.r * 0.5, ry: p.r * 6 })), g, { fade: true });
      scatter(1, 14, { seed: 14, gap: 1, sep: 3 }).forEach((p) => { rocks.push({ x: p.x, y: p.y, z: p.z, s: [0.5 + p.r, 0.4 + p.r * 0.6, 0.5 + p.r], ry: p.r * 6, c: '#d9a066' }); COLL.push({ x: p.x, z: p.z, r: 0.6 + p.r * 0.5 }); });
      addGrass(80, 15, '#b9c45a', '#9fb84e');
      addTall(60, -10, 90, 16, '#c9b45a');
    } else if (i === 2) { // Obstgarten
      updaters.push(windmill(g, 136, 2, H(2, 136, 2)));
      const fruitCols = ['#ff3b3b', '#ff9a1f', '#ffd23a', '#d6204a'];
      const fruit = [], fruitCaps = [];
      scatter(2, 16, { seed: 21, gap: 2.5, sep: 4.6, maxD: 0.8 }).forEach((p, k) => {
        const sc = 0.85 + p.r * 0.35; addTree(p, sc, greens[k % 4]);
        const fc = fruitCols[k % 4];
        const tc = capsOf(GEO.crown, [{ x: p.x, y: p.y - 0.1, z: p.z, s: sc, ry: p.r * 6 }])[0];
        for (let f = 0; f < 7; f++) { const a = f * 0.9 + p.r * 5, rr = 1.15 * sc, yy = (2.3 + (f % 3) * 0.45) * sc; fruit.push({ x: p.x + Math.cos(a) * rr, y: p.y + yy, z: p.z + Math.sin(a) * rr, s: 0.17 * sc, c: fc }); fruitCaps.push(tc); }
      });
      inst(new THREE.SphereGeometry(1, 12, 10), std('#ffffff', { r: 0.35 }), fruit, g, { fade: fruitCaps });
      const corn = []; for (let a = 0; a < 6; a++) for (let b = 0; b < 8; b++) { const x = 116 + a * 1.4, z = 18 + b * 1.2; const h = H(2, x, z); if (h > 0.5 && distToPath(ISL[2], x, z) > 1.6) corn.push({ x, y: h - 0.05, z, s: 0.9 + ((a * 7 + b * 3) % 5) * 0.06, ry: a + b }); }
      inst(GEO.cornPlant, std('#ffffff', { vc: true, wind: 0.04 }), corn, g, { fade: true });
      COLL.push({ x: 119.5, z: 22.2, r: 4.2 });
      addFlowers(160, 23); addGrass(300, 24, '#86cc4c', '#6dbb45');
      addTall(140, 22, 100, 25, '#5fb84a');
      scatter(2, 6, { seed: 26, gap: 1.2, sep: 3 }).forEach((p) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 1.0, 14), std('#e8c76a')); b.rotation.z = Math.PI / 2; b.rotation.y = p.r * 6; b.position.set(p.x, p.y + 0.55, p.z); b.castShadow = b.receiveShadow = true; g.add(b); COLL.push({ x: p.x, z: p.z, r: 0.7 }); });
    } else if (i === 3) { // Strand
      updaters.push(lighthouse(g, 174, -28, H(3, 174, -28)));
      const palms = scatter(3, 14, { seed: 31, gap: 1.8, sep: 5, minH: 0.3 }); palms.forEach((p) => COLL.push({ x: p.x, z: p.z, r: 0.4 }));
      const pl = palms.map((p) => ({ x: p.x, y: p.y - 0.1, z: p.z, s: 0.8 + p.r * 0.4, ry: p.r * 6 }));
      const pc = capsOf(GEO.palmLeaves, pl);
      inst(GEO.palmTrunk, vcMat, pl, g, { fade: pc }); inst(GEO.palmLeaves, std('#ffffff', { vc: true, wind: 0.01, ds: true }), pl.map((p) => ({ ...p, c: '#5cc25a' })), g, { fade: pc }); inst(GEO.nuts, vcMat, pl, g, { fade: pc });
      const ucols = [['#ff4d6d', '#ffffff'], ['#3d9be0', '#ffffff'], ['#ffd23a', '#ff7a00'], ['#2ec4b6', '#ffffff'], ['#b38bff', '#ffffff']];
      scatter(3, 5, { seed: 32, gap: 2, sep: 6, minH: 0.25 }).forEach((p, k) => umbrella(g, p.x, p.z, p.y, ucols[k][0], ucols[k][1]));
      scatter(3, 2, { seed: 33, gap: 2, sep: 8, minH: 0.25 }).forEach((p) => sandcastle(g, p.x, p.z, p.y));
      const sf = scatter(3, 30, { seed: 34, minH: 0.15, maxH: 0.6, pathGap: 1 });
      inst(GEO.starfish, std('#ffffff', { vc: true, r: 0.5 }), sf.map((p, k) => ({ x: p.x, y: p.y, z: p.z, s: 0.8 + p.r * 0.6, ry: p.r * 6, c: ['#ff7a5a', '#ff4d6d', '#ffb347', '#c86bfa'][k % 4] })), g, { cast: false });
      addGrass(60, 35, '#9ccf5a', '#86c04e');
      addTall(196, -4, 80, 36, '#7fbf4a');
      scatter(3, 8, { seed: 37, gap: 1, sep: 3, minH: 0.2 }).forEach((p) => { rocks.push({ x: p.x, y: p.y, z: p.z, s: 0.5 + p.r * 0.7, ry: p.r * 6, c: '#b8bcc6' }); COLL.push({ x: p.x, z: p.z, r: 0.5 + p.r * 0.4 }); });
    } else if (i === 4) { // Savanne
      const ac = scatter(4, 10, { seed: 41, gap: 2.5, sep: 6 }); ac.forEach((p) => COLL.push({ x: p.x, z: p.z, r: 0.45 }));
      const al = ac.map((p) => ({ x: p.x, y: p.y - 0.1, z: p.z, s: 1 + p.r * 0.4, ry: p.r * 6 }));
      const ak = capsOf(GEO.acCrown, al);
      inst(GEO.acTrunk, vcMat, al, g, { fade: ak }); inst(GEO.acCrown, leafMat, al.map((p, k) => ({ ...p, c: ['#7fae3a', '#8fbf45', '#6e9e35'][k % 3] })), g, { fade: ak });
      scatter(4, 8, { seed: 42, gap: 1.5, sep: 4 }).forEach((p) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.2 + p.r, 9), std('#b9824f', { flat: true })); m.position.set(p.x, p.y + 1.0, p.z); m.castShadow = m.receiveShadow = true; g.add(m); COLL.push({ x: p.x, z: p.z, r: 0.8 }); });
      [[262, 26, 2.6], [258, 30, 1.8], [266, 29, 1.6]].forEach(([x, z, s2]) => { rocks.push({ x, y: H(4, x, z) + 0.3, z, s: [s2, s2 * 0.9, s2], ry: x, c: '#c7a27c' }); COLL.push({ x, z, r: s2 * 0.95 }); });
      scatter(4, 10, { seed: 43, gap: 1.2, sep: 2 }).forEach((p) => { bushes.push({ x: p.x, y: p.y - 0.1, z: p.z, s: 0.7 + p.r * 0.5, ry: p.r * 6, c: '#8aa840' }); COLL.push({ x: p.x, z: p.z, r: 0.6 }); });
      addGrass(420, 44, '#d1c25e', '#b7b04e'); addTall(240, 8, 140, 45, '#c9b04f'); addTall(256, 4, 100, 46, '#bfae52');
      addFlowers(50, 47, ['#ffd23a', '#ff8a3d', '#ffffff']);
    } else if (i === 5) { // Dschungel
      updaters.push(waterfall(g, 318, -30, H(5, 318, -30)));
      const jt = scatter(5, 14, { seed: 51, gap: 2.5, sep: 5.5, maxD: 0.82 }); jt.forEach((p) => COLL.push({ x: p.x, z: p.z, r: 0.6 }));
      const jl = jt.map((p) => ({ x: p.x, y: p.y - 0.2, z: p.z, s: 0.85 + p.r * 0.35, ry: p.r * 6 }));
      const jk = capsOf(GEO.jCrown, jl);
      inst(GEO.jTrunk, vcMat, jl, g, { fade: jk }); inst(GEO.jCrown, leafMat, jl.map((p, k) => ({ ...p, c: ['#2f9e4a', '#3db457', '#278f44'][k % 3] })), g, { fade: jk }); inst(GEO.vines, vcMat, jl, g, { cast: false, fade: jk });
      const bl = scatter(5, 40, { seed: 52, gap: 0.8, sep: 1.8, pathGap: 1.6 });
      inst(GEO.bigLeaf, std('#ffffff', { vc: true, wind: 0.05, ds: true }), bl.map((p, k) => ({ x: p.x, y: p.y - 0.05, z: p.z, s: 0.7 + p.r * 0.6, ry: p.r * 6, c: ['#3fbf5a', '#2fa64a', '#5fd06a'][k % 3] })), g, { fade: true });
      addFlowers(80, 53, ['#ff3d7f', '#ff8a00', '#ffd23a', '#c86bfa']); addGrass(360, 54, '#3fae52', '#2f9a48');
      addTall(300, 0, 120, 55, '#2f9a48'); addTall(322, -2, 100, 56, '#38a34c');
      scatter(5, 10, { seed: 57, gap: 1, sep: 2 }).forEach((p) => { bushes.push({ x: p.x, y: p.y - 0.1, z: p.z, s: 0.8 + p.r * 0.5, ry: p.r * 6, c: '#2f9e4a' }); COLL.push({ x: p.x, z: p.z, r: 0.7 }); });
    } else if (i === 6) { // Sternenhügel
      telescope(g, 374, 12, H(6, 374, 12));
      const pt = scatter(6, 12, { seed: 61, gap: 2.5, sep: 5, maxD: 0.85 });
      pt.forEach((p, k) => addTree(p, 0.9 + p.r * 0.4, ['#8a6bff', '#b06bff', '#6b7dff'][k % 3]));
      const glowFruit = [], gfCaps = []; pt.forEach((p) => { const sc = 0.9 + p.r * 0.4, tc = capsOf(GEO.crown, [{ x: p.x, y: p.y - 0.1, z: p.z, s: sc, ry: p.r * 6 }])[0]; for (let f = 0; f < 6; f++) { const a = f * 1.05 + p.r * 4; glowFruit.push({ x: p.x + Math.cos(a) * 1.2, y: p.y + 2.4 + (f % 3) * 0.4, z: p.z + Math.sin(a) * 1.2, s: 0.14, c: ['#ffe35c', '#7ff0ff', '#ff9ef5'][f % 3] }); gfCaps.push(tc); } });
      inst(new THREE.SphereGeometry(1, 10, 8), occlude(new THREE.MeshBasicMaterial({ color: '#ffffff' })), glowFruit, g, { cast: false, fade: gfCaps });
      const cr = scatter(6, 26, { seed: 62, gap: 0.8, sep: 2.2 }); cr.forEach((p) => COLL.push({ x: p.x, z: p.z, r: 0.4 }));
      inst(GEO.crystal, occlude(new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#6a4cff', emissiveIntensity: 0.6, roughness: 0.2, metalness: 0.1, flatShading: true })), cr.map((p, k) => ({ x: p.x, y: p.y - 0.1, z: p.z, s: 0.6 + p.r * 0.8, ry: p.r * 6, rz: (p.r - 0.5) * 0.4, c: ['#9fd8ff', '#d7a8ff', '#a8ffe1'][k % 3] })), g);
      const ms = scatter(6, 40, { seed: 63, gap: 0.5, sep: 1.2 });
      inst(GEO.mstem, vcMat, ms.map((p) => ({ x: p.x, y: p.y - 0.05, z: p.z, s: 0.8 + p.r })), g, { cast: false });
      inst(GEO.mcap, new THREE.MeshBasicMaterial({ color: '#ffffff' }), ms.map((p, k) => ({ x: p.x, y: p.y - 0.05, z: p.z, s: 0.8 + p.r, c: ['#7ff0ff', '#ff8ef0', '#c5ff6b'][k % 3] })), g, { cast: false });
      addGrass(320, 64, '#6f62e0', '#5a4fc8');
      addTall(366, 26, 100, 65, '#5a4fc8');
      // Laternen
      scatter(6, 8, { seed: 66, gap: 1, sep: 6, onPath: true, pathGap: 0 }).forEach((p) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), std('#3a3f7a')); pole.position.set(p.x + 1.6, p.y + 1.1, p.z); g.add(pole);
        const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: '#ffe680' })); lamp.position.set(p.x + 1.6, p.y + 2.35, p.z); g.add(lamp);
        COLL.push({ x: p.x + 1.6, z: p.z, r: 0.25 });
      });
    }
    // gemeinsame Instanzen
    const tk = trees.length ? capsOf(GEO.crown, crowns) : null;
    inst(GEO.trunk, vcMat, trees, g, { fade: tk }); inst(GEO.crown, leafMat, crowns, g, { fade: tk });
    inst(GEO.bush, leafMat, bushes, g);
    inst(GEO.rock, std('#ffffff', { flat: true, r: 0.9 }), rocks.map((r) => ({ ...r, c: r.c || '#a7a9b3' })), g);
    if (i !== 6) {
      const ms = scatter(i, i === 1 ? 0 : 10, { seed: i * 7 + 70, gap: 0.6, sep: 2 });
      inst(GEO.mstem, vcMat, ms.map((p) => ({ x: p.x, y: p.y - 0.05, z: p.z, s: 0.7 + p.r * 0.6 })), g, { cast: false });
      inst(GEO.mcap, std('#ffffff', { vc: true, r: 0.6 }), ms.map((p, k) => ({ x: p.x, y: p.y - 0.05, z: p.z, s: 0.7 + p.r * 0.6, c: ['#ff4d4d', '#ffb347', '#c86bfa'][k % 3] })), g, { cast: false });
    }
    inst(GEO.petals, std('#ffffff', { vc: true, r: 0.6 }), flowers, g, { cast: false });
    inst(GEO.fcenter, vcMat, centers, g, { cast: false });
    inst(GEO.stem, vcMat, stems, g, { cast: false });
    inst(GEO.grass, grassMat, grass, g, { cast: false });
    inst(GEO.tallGrass, grassMat, tall, g, { cast: false });
    // Schild am Inseleingang
    const sp = i > 0 ? BRIDGES[i - 1].B : new THREE.Vector2(s.x - 4, s.z + 12);
    const dir = new THREE.Vector2(s.x - sp.x, s.z - sp.y).normalize();
    const sx = sp.x + dir.x * 3 + dir.y * 2.4, sz = sp.y + dir.y * 3 - dir.x * 2.4;
    signs[i] = signBoard(g, sx, sz, H(i, sx, sz) - 0.05, Math.atan2(0, 1) * 0);
  });

  // ---------------- Brücken ----------------
  const plankMat = std('#ffffff', { vc: false, r: 0.8 });
  BRIDGES.forEach((b) => {
    const grp = new THREE.Group(); root.add(grp); b.group = grp;
    b.hA = islandH(b.i, b.A.x, b.A.y); b.hB = islandH(b.i + 1, b.B.x, b.B.y);
    const n = Math.ceil(b.len / 0.5), ang = Math.atan2(-b.dir.y, b.dir.x);
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.12, 2.5), std('#ffffff', { r: 0.8 }), n + 1);
    const cols = ['#b07a4a', '#9a6a40', '#c08a55', '#a87445'];
    b.planks = [];
    for (let k = 0; k <= n; k++) { const t = k / n; b.planks.push({ t, x: b.A.x + b.dir.x * b.len * t, z: b.A.y + b.dir.y * b.len * t, y: deckY(b, t), rot: ang, j: (k % 3) * 0.03 }); im.setColorAt(k, C(cols[k % 4])); }
    im.castShadow = true; im.receiveShadow = true; grp.add(im); b.im = im;
    // Pfosten und Seile
    const posts = [], ropePts = [[], []];
    const nPosts = Math.ceil(b.len / 2.4);
    for (let k = 0; k <= nPosts; k++) {
      const t = k / nPosts, x = b.A.x + b.dir.x * b.len * t, z = b.A.y + b.dir.y * b.len * t, y = deckY(b, t);
      for (const [si, sd] of [[0, -1], [1, 1]]) { const px = x - b.dir.y * 1.3 * sd, pz = z + b.dir.x * 1.3 * sd; posts.push({ x: px, y: y + 0.45, z: pz, s: 1, t }); ropePts[si].push(new THREE.Vector3(px, y + 1.0, pz)); }
    }
    b.posts = posts;
    b.postIm = inst(new THREE.CylinderGeometry(0.09, 0.11, 1.2, 7), std('#7a5233'), posts, grp);
    b.ropes = ropePts.map((pts) => { const sag = []; for (let k = 0; k < pts.length - 1; k++) { sag.push(pts[k]); const m = pts[k].clone().lerp(pts[k + 1], 0.5); m.y -= 0.18; sag.push(m); } sag.push(pts[pts.length - 1]); const r = new THREE.Mesh(tubeGeo(sag.map((v) => [v.x, v.y, v.z]), 0.04, { seg: sag.length * 6, rseg: 6 }), std('#e0c08a')); r.castShadow = true; grp.add(r); return r; });
    // Zauberwand (gesperrt)
    const wallMat = new THREE.ShaderMaterial({
      uniforms: { uTime: TIME, uFade: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uTime; uniform float uFade; varying vec2 vUv;
        vec3 hue(float h){ return clamp(abs(mod(h*6.0+vec3(0.,4.,2.),6.)-3.)-1.,0.,1.); }
        void main(){ float a = 0.35 + 0.25*sin(vUv.y*20.0 - uTime*3.0) + 0.2*sin(vUv.x*30.0 + uTime*2.0);
          float edge = smoothstep(0.0,0.12,vUv.x)*smoothstep(1.0,0.88,vUv.x)*smoothstep(1.0,0.8,vUv.y);
          vec3 c = mix(hue(fract(vUv.y*0.8 + uTime*0.1)), vec3(1.0), 0.35);
          gl_FragColor = vec4(c, a*edge*0.75*uFade); }`,
    });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.6), wallMat);
    const wx = b.A.x + b.dir.x * 1.2, wz = b.A.y + b.dir.y * 1.2;
    wall.position.set(wx, deckY(b, 1.2 / b.len) + 1.25, wz); wall.rotation.y = Math.atan2(b.dir.x, b.dir.y);
    grp.add(wall); b.wall = wall; b.wallMat = wallMat;
    const archM = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.1, 8, 32, Math.PI), new THREE.MeshBasicMaterial({ color: '#ffe680' }));
    archM.position.set(wx, deckY(b, 1.2 / b.len) + 0.05, wz); archM.rotation.y = Math.atan2(b.dir.x, b.dir.y); grp.add(archM); b.arch = archM;
    setBridge(b, 0);
  });

  // ---------------- Wasser, Himmel, Wolken ----------------
  const water = makeWater(); scene.add(water);
  const sky = makeSky(); scene.add(sky);
  const clouds = makeClouds(); scene.add(clouds);
  const far = makeFarIslands(); scene.add(far);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(16, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff6d0', fog: false, transparent: true, opacity: 0 }));
  moon.renderOrder = 0; scene.add(moon);
  const life = makeLife(scene);

  return {
    root, islands, signs, water, sky, clouds,
    update(dt, t, focus) {
      TIME.value = t;
      updaters.forEach((u) => u(dt));
      clouds.children.forEach((c) => { c.position.x += dt * c.userData.v; if (c.position.x > 520) c.position.x = -160; });
      sky.position.set(focus.x, 0, focus.z);
      moon.position.set(focus.x + 160, 210, focus.z - 520); moon.material.opacity = smooth(0.4, 0.9, NIGHT.value); moon.visible = NIGHT.value > 0.4;
      water.position.set(focus.x, 0, focus.z);
      life(dt, t, focus);
      for (const b of BRIDGES) if (b.anim) { b.build = Math.min(1, b.build + dt / 3.2); setBridge(b, b.build); if (b.build >= 1) b.anim = false; }
    },
  };
}

export function setBridge(b, k) {
  // k: 0 = gesperrt (nur Anfang), 1 = fertig
  const n = b.planks.length;
  b.planks.forEach((p, idx) => {
    const show = idx < 3 ? 1 : clamp(k * (n + 4) - idx, 0, 1);
    const sc = show < 1 ? Math.max(0.0001, Math.sin(show * Math.PI * 0.5) * 1.15) : 1;
    dummy.position.set(p.x, p.y + (1 - show) * 1.5, p.z); dummy.rotation.set(p.j, p.rot, 0); dummy.scale.setScalar(sc); dummy.updateMatrix();
    b.im.setMatrixAt(idx, dummy.matrix);
  });
  b.im.instanceMatrix.needsUpdate = true;
  const post = b.postIm; b.posts.forEach((p, idx) => { const sh = p.t < 0.05 ? 1 : clamp(k * 1.2 - p.t + 0.1, 0, 1) > 0 ? 1 : 0; dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(Math.max(0.0001, sh)); dummy.updateMatrix(); post.setMatrixAt(idx, dummy.matrix); });
  post.instanceMatrix.needsUpdate = true;
  b.ropes.forEach((r) => (r.visible = k >= 0.98));
  b.wallMat.uniforms.uFade.value = 1 - clamp(k * 3, 0, 1);
  b.wall.visible = b.arch.visible = k < 0.34;
}
export function openBridge(i, animate) {
  const b = BRIDGES[i]; if (!b) return;
  b.open = true;
  if (animate) { b.anim = true; b.build = 0; } else { b.build = 1; setBridge(b, 1); }
}

function makeWater() {
  const u = { uTime: TIME, uIsl: { value: ISL.map((s) => new THREE.Vector3(s.x, s.z, s.R)) } };
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uIsl: { value: [] }, uNight: { value: 0 } }]),
    vertexShader: `varying vec3 vW;
      #include <common>
      #include <fog_pars_vertex>
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; uniform float uNight; uniform vec3 uIsl[7]; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
      void main(){
        float sh = 0.0;
        for (int i=0;i<7;i++){ float d = length(vW.xz - uIsl[i].xy) - uIsl[i].z; sh = max(sh, smoothstep(16.0, -1.0, d)); }
        vec2 p = vW.xz;
        float n1 = vn(p*0.35 + vec2(uTime*0.25, uTime*0.12)), n2 = vn(p*0.8 - vec2(uTime*0.18, -uTime*0.22));
        vec3 nrm = normalize(vec3((n1-0.5)*0.6 + (n2-0.5)*0.4, 1.0, (n2-0.5)*0.6 - (n1-0.5)*0.3));
        vec3 V = normalize(cameraPosition - vW);
        float fres = pow(1.0 - max(dot(nrm, V), 0.0), 3.0);
        vec3 deep = mix(vec3(0.06, 0.42, 0.78), vec3(0.008, 0.02, 0.08), uNight), shallow = mix(vec3(0.25, 0.86, 0.92), vec3(0.03, 0.1, 0.2), uNight);
        vec3 col = mix(deep, shallow, sh);
        col = mix(col, mix(vec3(0.78, 0.92, 1.0), vec3(0.07, 0.06, 0.22), uNight), fres * 0.6);
        vec3 L = normalize(vec3(0.45, 0.8, 0.35)); vec3 Hh = normalize(L + V);
        float spec = pow(max(dot(nrm, Hh), 0.0), 120.0);
        float sparkle = step(0.93, vn(p*3.0 + uTime*0.6)) * step(0.6, vn(p*1.3 - uTime*0.3));
        col += mix(vec3(1.0), vec3(0.5, 0.55, 0.8), uNight) * (spec * 0.9 + sparkle * mix(0.55, 0.3, uNight));
        gl_FragColor = vec4(col, mix(0.94, 0.72, sh));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true, fog: true,
  });
  m.uniforms.uTime = TIME; m.uniforms.uIsl = u.uIsl; m.uniforms.uNight = NIGHT;
  const w = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600, 1, 1), m);
  w.rotation.x = -Math.PI / 2; w.position.y = 0; w.renderOrder = 1; w.name = 'water';
  // Welt-Koordinaten im Shader: das Wasser wandert mit, Muster bleibt fest
  return w;
}
function makeSky() {
  const m = new THREE.ShaderMaterial({
    uniforms: { top: { value: C('#4aa6ff') }, mid: { value: C('#a9dcff') }, bot: { value: C('#d8f1ff') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bot; varying vec3 vP;
      void main(){ float h = vP.y; vec3 c = h > 0.0 ? mix(mid, top, pow(clamp(h,0.0,1.0), 0.6)) : mix(mid, bot, clamp(-h*4.0,0.0,1.0));
        vec3 sd = normalize(vec3(0.45, 0.55, -0.7)); float s = max(dot(vP, sd), 0.0); c += vec3(1.0,0.95,0.8) * (pow(s, 400.0)*1.2 + pow(s, 12.0)*0.18);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), m); s.renderOrder = -1; s.name = 'sky';
  return s;
}
function makeClouds() {
  const g = new THREE.Group(); const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 1 });
  const r = rng(77);
  for (let i = 0; i < 22; i++) {
    const parts = []; const n = 5 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) parts.push(T(new THREE.IcosahedronGeometry(2 + r() * 2.5, 2), (k - n / 2) * 2.6 + r(), r() * 1.5, r() * 2));
    const geo = mergeGeometries(parts.map((p) => { p.deleteAttribute('uv'); return p; }));
    const c = new THREE.Mesh(geo, mat);
    c.position.set(-150 + r() * 650, 26 + r() * 22, -60 - r() * 160); c.scale.set(1, 0.6, 0.8); c.userData.v = 1 + r() * 2;
    g.add(c);
  }
  return g;
}
function makeFarIslands() {
  const g = new THREE.Group(); const r = rng(88);
  const mat = new THREE.MeshStandardMaterial({ color: '#7fbf7a', roughness: 1, flatShading: true });
  for (let i = 0; i < 16; i++) {
    const x = -200 + r() * 800, z = -260 - r() * 200;
    const m = new THREE.Mesh(jitter(new THREE.ConeGeometry(30 + r() * 40, 18 + r() * 30, 9, 3), 4, i), mat); m.position.set(x, 4, z); g.add(m);
  }
  return g;
}

// kleine Lebewesen: Schmetterlinge, Möwen, Glühwürmchen, springende Fische
function makeLife(scene) {
  const g = new THREE.Group(); scene.add(g);
  const bf = [];
  const wingG = new THREE.CircleGeometry(0.18, 10); wingG.translate(0.16, 0, 0);
  const bcols = ['#ff7ab6', '#ffd23a', '#7fd3ff', '#b38bff', '#ff9a3d', '#ffffff'];
  const r = rng(5);
  for (const zi of [0, 0, 0, 2, 2, 2, 4, 5, 5, 5, 0, 2]) {
    for (let k = 0; k < 2; k++) {
      const b = new THREE.Group(); const m = new THREE.MeshBasicMaterial({ color: bcols[Math.floor(r() * 6)], side: THREE.DoubleSide });
      const l = new THREE.Mesh(wingG, m), rr = new THREE.Mesh(wingG, m); rr.rotation.y = Math.PI; b.add(l, rr);
      const s = ISL[zi]; b.userData = { cx: s.x + (r() - 0.5) * s.R, cz: s.z + (r() - 0.5) * s.R, ph: r() * 9, l, rr, rad: 3 + r() * 4 };
      g.add(b); bf.push(b);
    }
  }
  // Möwen
  const gulls = []; const gm = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
  for (let k = 0; k < 6; k++) { const b = new THREE.Group(); const wg = new THREE.PlaneGeometry(0.9, 0.25); wg.translate(0.45, 0, 0); const a = new THREE.Mesh(wg, gm), c = new THREE.Mesh(wg, gm); c.rotation.y = Math.PI; b.add(a, c); b.userData = { a, c, ph: k * 1.3, cx: 188 + (k % 3) * 10 - 10, cz: -16 + k * 3, rad: 14 + k * 2 }; g.add(b); gulls.push(b); }
  // Glühwürmchen (Punkte)
  const fireTex = canvasTex(64, 64, (c, w, h) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,220,1)'); gr.addColorStop(0.3, 'rgba(230,255,120,0.8)'); gr.addColorStop(1, 'rgba(200,255,100,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const N = 160, fp = new Float32Array(N * 3), base = [];
  for (let k = 0; k < N; k++) { const zi = k < 110 ? 6 : 5, s = ISL[zi], a = r() * 6.28, rr = Math.sqrt(r()) * s.R * 0.85; const x = s.x + Math.cos(a) * rr, z = s.z + Math.sin(a) * rr; base.push([x, terrainH(x, z) + 0.6 + r() * 2.2, z, r() * 9]); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const fpts = new THREE.Points(fg, new THREE.PointsMaterial({ map: fireTex, size: 0.55, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#f4ff9a' }));
  fpts.frustumCulled = false; g.add(fpts);
  // Fische
  const fish = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), new THREE.MeshStandardMaterial({ color: '#ff9a3d', roughness: 0.3 })); fish.scale.set(1, 0.6, 2.0); fish.visible = false; g.add(fish);
  const fs = { t: 0, next: 3, p0: new THREE.Vector3(), dir: new THREE.Vector3() };
  return (dt, t, focus) => {
    for (const b of bf) {
      const u = b.userData, a = t * 0.5 + u.ph;
      b.position.set(u.cx + Math.sin(a) * u.rad + Math.sin(a * 2.3) * 1.2, 0, u.cz + Math.cos(a * 0.8) * u.rad);
      b.position.y = terrainH(b.position.x, b.position.z) + 1.0 + Math.sin(a * 3) * 0.4;
      b.rotation.y = -a; const f = Math.sin(t * 18 + u.ph) * 1.1; u.l.rotation.y = f; u.rr.rotation.y = Math.PI - f;
    }
    for (const b of gulls) { const u = b.userData, a = t * 0.25 + u.ph; b.position.set(u.cx + Math.cos(a) * u.rad, 9 + Math.sin(a * 2) * 1.5, u.cz + Math.sin(a) * u.rad); b.rotation.y = -a; const f = Math.sin(t * 5 + u.ph) * 0.5; u.a.rotation.z = f; u.c.rotation.z = -f; }
    const p = fg.attributes.position;
    for (let k = 0; k < N; k++) { const q = base[k]; p.setXYZ(k, q[0] + Math.sin(t * 0.6 + q[3]) * 0.8, q[1] + Math.sin(t * 0.9 + q[3] * 2) * 0.35, q[2] + Math.cos(t * 0.5 + q[3]) * 0.8); }
    p.needsUpdate = true;
    fpts.material.opacity = 0.75 + Math.sin(t * 2) * 0.25;
    fs.t += dt;
    if (!fish.visible && fs.t > fs.next) {
      const { i } = nearestIsland(focus.x, focus.z), s = ISL[i], a = Math.random() * 6.28, rr = s.R * (1.12 + Math.random() * 0.25);
      fs.p0.set(s.x + Math.cos(a) * rr, -0.3, s.z + Math.sin(a) * rr); fs.dir.set(-Math.sin(a), 0, Math.cos(a)); fs.t = 0; fish.visible = true;
    }
    if (fish.visible) {
      const k = fs.t / 1.1;
      fish.position.copy(fs.p0).addScaledVector(fs.dir, k * 3); fish.position.y = -0.3 + Math.sin(k * Math.PI) * 1.6;
      fish.lookAt(fish.position.clone().add(fs.dir).add(new THREE.Vector3(0, Math.cos(k * Math.PI) * 1.2, 0)));
      if (k >= 1) { fish.visible = false; fs.t = 0; fs.next = 4 + Math.random() * 6; }
    }
  };
}

// Schild-Inhalt: vier Buchstaben der Insel, gefundene mit Häkchen
export function drawSign(sign, zone, caught) {
  const c = sign.cv.getContext('2d'), w = sign.cv.width, h = sign.cv.height;
  c.fillStyle = '#f3dcb0'; c.fillRect(0, 0, w, h);
  c.strokeStyle = '#9a6a40'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10);
  for (let k = 0; k < 4; k++) {
    const li = zone * 4 + (3 - k), x = 70 + k * 124, y = h / 2 + 4, ok = caught.includes(li);
    c.fillStyle = ok ? '#4cc36a' : '#ffffff'; c.beginPath(); c.arc(x, y, 52, 0, 7); c.fill();
    c.lineWidth = 6; c.strokeStyle = ok ? '#2f8a4a' : '#c9a57a'; c.stroke();
    drawLetter(c, LETTERS[li].ch, x, y, 70, ok ? '#ffffff' : '#7a5a3a');
  }
  sign.tex.needsUpdate = true;
}

// Kulisse für die Begegnungs-Bühne (kleiner Ausschnitt der Insel)
export function arenaDecor(zone) {
  const g = new THREE.Group(), P = PAL[zone], r = rng(500 + zone);
  const vc = std('#ffffff', { vc: true }), leaf = std('#ffffff', { vc: true, wind: 0.012 });
  const grassMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 }); windify(grassMat, 0.12);
  // Boden mit weichem Farbverlauf
  const cg = new THREE.CircleGeometry(60, 64, 0, Math.PI * 2); cg.rotateX(-Math.PI / 2);
  const cols = [], pp = cg.attributes.position, c1 = C(P.g1), c2 = C(P.g2), tmp = new THREE.Color();
  for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), z = pp.getZ(i); tmp.copy(c1).lerp(c2, clamp(fbm(x * 0.1, z * 0.1) + 0.5, 0, 1)); cols.push(tmp.r, tmp.g, tmp.b); }
  cg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const ground = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); ground.receiveShadow = true; g.add(ground);
  const ring = (n, r0, r1, a0, a1) => { const out = []; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * (i + r() * 0.6) / n, rr = r0 + r() * (r1 - r0); out.push({ x: Math.sin(a) * rr, y: 0, z: -Math.cos(a) * rr, s: 0.9 + r() * 0.5, ry: r() * 6 }); } return out; };
  const back = ring(11, 9, 15, -1.7, 1.7), mid = ring(8, 5, 8, -1.9, 1.9);
  const greens = ['#5cc25a', '#4fb552', '#6fd060'];
  if (zone === 0 || zone === 2 || zone === 6) {
    const cc = zone === 6 ? ['#8a6bff', '#b06bff', '#6b7dff'] : greens;
    inst(GEO.trunk, vc, back, g); inst(GEO.crown, leaf, back.map((p, k) => ({ ...p, c: cc[k % 3] })), g);
    inst(GEO.bush, leaf, mid.map((p, k) => ({ ...p, s: p.s * 1.1, c: zone === 6 ? '#5a4fc8' : greens[k % 3] })), g);
  } else if (zone === 1 || zone === 3) {
    inst(GEO.palmTrunk, vc, back, g); inst(GEO.palmLeaves, std('#ffffff', { vc: true, wind: 0.01, ds: true }), back.map((p) => ({ ...p, c: '#4caf50' })), g); inst(GEO.nuts, vc, back, g);
    if (zone === 1) inst(GEO.cactus, vc, mid.map((p) => ({ ...p, s: p.s * 0.8 })), g);
    else inst(GEO.starfish, std('#ffffff', { vc: true }), ring(14, 3, 8, -2.5, 2.5).map((p, k) => ({ ...p, s: 1.2, c: ['#ff7a5a', '#ff4d6d', '#ffb347'][k % 3] })), g, { cast: false });
  } else if (zone === 4) {
    inst(GEO.acTrunk, vc, back, g); inst(GEO.acCrown, leaf, back.map((p, k) => ({ ...p, c: ['#7fae3a', '#8fbf45'][k % 2] })), g);
    inst(GEO.rock, std('#ffffff', { flat: true }), mid.map((p) => ({ ...p, c: '#c7a27c' })), g);
  } else if (zone === 5) {
    inst(GEO.jTrunk, vc, back, g); inst(GEO.jCrown, leaf, back.map((p, k) => ({ ...p, c: ['#2f9e4a', '#3db457'][k % 2] })), g);
    inst(GEO.bigLeaf, std('#ffffff', { vc: true, wind: 0.05, ds: true }), mid.map((p) => ({ ...p, c: '#3fbf5a' })), g);
  }
  if (zone === 6) inst(GEO.crystal, new THREE.MeshStandardMaterial({ color: '#bcd8ff', emissive: '#6a4cff', emissiveIntensity: 0.6, roughness: 0.2, flatShading: true }), ring(10, 4, 9, -2.2, 2.2).map((p) => ({ ...p, s: 0.8 + r() * 0.8 })), g);
  // Gras und Blumen
  const front = (p) => !(p.z > 0.6 && Math.abs(p.x) < 6);
  const gr = ring(260, 1.9, 16, -3.1, 3.1).filter(front).map((p) => ({ ...p, c: r() > 0.5 ? P.g2 : P.g1, s: 0.7 + r() * 0.6 }));
  inst(GEO.grass, grassMat, gr, g, { cast: false });
  if (zone !== 1) {
    const fl = ring(70, 1.9, 14, -3.1, 3.1).filter(front), fc = ['#ff6f9f', '#ffffff', '#ffd23a', '#b38bff', '#ff8a3d'];
    inst(GEO.petals, std('#ffffff', { vc: true }), fl.map((p, k) => ({ ...p, c: fc[k % 5] })), g, { cast: false });
    inst(GEO.fcenter, vc, fl, g, { cast: false }); inst(GEO.stem, vc, fl, g, { cast: false });
  }
  return g;
}
