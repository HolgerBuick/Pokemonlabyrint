// Modell-Baukasten: Materialien, Grundformen, Gesichter, Aufkleber, Konturlinien
import * as THREE from 'three';
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ParametricGeometry } from 'three/examples/jsm/geometries/ParametricGeometry.js';
import { LETTERS } from './data.js';
import { keep } from './util.js';

export { THREE, RoundedBoxGeometry, ParametricGeometry };
export const Q = { seg: 1, outline: true }; // Qualität (seg wird bei "low" verkleinert)
export const FONT = '"Baloo Bhaijaan 2", "Geeza Pro", "Noto Sans Arabic", "Arial", sans-serif';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const Z = V(0, 0, 1);

// ---------------- Materialien ----------------
const RIM = { value: new THREE.Color(1.0, 0.95, 0.86) };
export function rimify(m, strength = 0.32, power = 2.6) {
  m.userData.rimU = { value: strength };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.rimStrength = m.userData.rimU;
    sh.uniforms.rimColor = RIM;
    sh.fragmentShader = 'uniform float rimStrength;\nuniform vec3 rimColor;\n' + sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      float rimF = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
      totalEmissiveRadiance += rimColor * pow(rimF, ${power.toFixed(2)}) * rimStrength;`);
  };
  m.customProgramCacheKey = () => 'rim' + power.toFixed(2);
  return m;
}
const matCache = new Map();
// o: r roughness, m metalness, cc clearcoat, sheen, e emissive, ei, op opacity, ds doubleSide, map, unique, rim
export function M(color, o = {}) {
  const key = color + '|' + JSON.stringify(o, (k, v) => (k === 'map' || k === 'bump') ? (v && v.uuid) : v);
  if (!o.unique && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(color),
    roughness: o.r ?? 0.55, metalness: o.m ?? 0,
    clearcoat: o.cc ?? 0, clearcoatRoughness: o.ccr ?? 0.18,
    sheen: o.sheen ?? 0, sheenRoughness: 0.45, sheenColor: new THREE.Color(o.sheenColor ?? 0xffffff),
    emissive: new THREE.Color(o.e ?? 0x000000), emissiveIntensity: o.ei ?? 1,
    transparent: o.op !== undefined && o.op < 1, opacity: o.op ?? 1,
    side: o.ds ? THREE.DoubleSide : THREE.FrontSide,
    map: o.map || null, bumpMap: o.bump || null, bumpScale: o.bumpScale ?? 1,
    depthWrite: o.op !== undefined && o.op < 1 ? false : true,
  });
  rimify(m, o.rim ?? 0.32);
  if (!o.unique) matCache.set(key, keep(m));
  return m;
}

// Konturlinie (umgedrehte Hülle, Dicke in Weltmaß)
const olCache = new Map();
export function outlineMat(color, w) {
  const key = color + '|' + w;
  if (olCache.has(key)) return olCache.get(key);
  const m = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { color: { value: new THREE.Color(color) }, ow: { value: w } }]),
    vertexShader: `uniform float ow;
      #include <common>
      #include <fog_pars_vertex>
      void main(){
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vec3 n = normalize(normalMatrix * normal);
        mvPosition.xyz += n * ow;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 color;
      #include <common>
      #include <fog_pars_fragment>
      void main(){
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    side: THREE.BackSide, fog: true,
  });
  olCache.set(key, keep(m));
  return m;
}
export function addOutlines(root, color = '#2a2040', w = 0.014) {
  if (!Q.outline) return;
  const list = [];
  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.userData.noOutline && !o.userData.isOutline) list.push(o); });
  for (const o of list) {
    const ol = new THREE.Mesh(o.geometry, outlineMat(o.userData.olColor || color, w));
    ol.userData.isOutline = true; ol.castShadow = false; ol.receiveShadow = false;
    ol.raycast = () => {};
    o.add(ol);
  }
}

// ---------------- Geometrien ----------------
const gCache = new Map();
export function sphereGeo() {
  const k = 'sph' + Q.seg;
  if (!gCache.has(k)) gCache.set(k, keep(new THREE.SphereGeometry(1, Math.round(44 * Q.seg), Math.round(30 * Q.seg))));
  return gCache.get(k);
}
export function coneGeo(open = false) {
  const k = 'cone' + Q.seg + open;
  if (!gCache.has(k)) { const g = new THREE.ConeGeometry(1, 1, Math.round(28 * Q.seg), 1, open); g.translate(0, 0.5, 0); gCache.set(k, keep(g)); }
  return gCache.get(k);
}
export function cylGeo(rs = 24) {
  const k = 'cyl' + rs + Q.seg;
  if (!gCache.has(k)) { const g = new THREE.CylinderGeometry(1, 1, 1, Math.max(6, Math.round(rs * Q.seg)), 1); gCache.set(k, keep(g)); }
  return gCache.get(k);
}
export function torusGeo(tube = 0.25, arc = Math.PI * 2) {
  const k = 'tor' + tube + arc + Q.seg;
  if (!gCache.has(k)) gCache.set(k, keep(new THREE.TorusGeometry(1, tube, Math.round(14 * Q.seg), Math.round(40 * Q.seg), arc)));
  return gCache.get(k);
}

export function mesh(geo, mat, parent, pos, scale, rot) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (scale !== undefined) { if (typeof scale === 'number') m.scale.setScalar(scale); else m.scale.set(scale[0], scale[1], scale[2]); }
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
export const ell = (parent, mat, pos, scale, rot) => mesh(sphereGeo(), mat, parent, pos, scale, rot);
export const cone = (parent, mat, pos, scale, rot) => mesh(coneGeo(), mat, parent, pos, scale, rot);
export const cyl = (parent, mat, pos, scale, rot) => mesh(cylGeo(), mat, parent, pos, scale, rot);
export function pivot(parent, pos, rot) {
  const g = new THREE.Group();
  if (pos) g.position.set(pos[0], pos[1], pos[2]);
  if (rot) g.rotation.set(rot[0], rot[1], rot[2]);
  if (parent) parent.add(g);
  return g;
}

// Rohr mit veränderlichem Radius entlang Punkten. r: Zahl | [Zahlen] | t=>r
export function tubeGeo(points, r, o = {}) {
  const curve = (typeof points.getPointAt === 'function') ? points : new THREE.CatmullRomCurve3(points.map((p) => V(p[0], p[1], p[2])), !!o.closed, 'centripetal');
  const ts = Math.round((o.seg ?? 36) * Q.seg), rs = Math.max(6, Math.round((o.rseg ?? 16) * Q.seg));
  const rf = typeof r === 'function' ? r : Array.isArray(r) ? (t) => {
    const f = t * (r.length - 1), i = Math.min(r.length - 2, Math.floor(f)), k = f - i;
    const s = k * k * (3 - 2 * k); return r[i] + (r[i + 1] - r[i]) * s;
  } : () => r;
  const fr = curve.computeFrenetFrames(ts, !!o.closed);
  const pos = [], nor = [], uv = [], idx = [];
  const sx = o.sx ?? 1, sy = o.sy ?? 1;
  for (let i = 0; i <= ts; i++) {
    const t = i / ts, P = curve.getPointAt(t), rr = rf(t), N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= rs; j++) {
      const a = (j / rs) * Math.PI * 2, c = Math.cos(a) * sx, s = Math.sin(a) * sy;
      const nx = c * N.x + s * B.x, ny = c * N.y + s * B.y, nz = c * N.z + s * B.z;
      const mod = o.ridges ? 1 + o.ridges[1] * Math.max(0, Math.cos(a * o.ridges[0])) : 1;
      const rm = rr * mod * (o.rmod ? o.rmod(t, a) : 1);
      pos.push(P.x + nx * rm, P.y + ny * rm, P.z + nz * rm);
      const l = Math.hypot(nx / sx, ny / sy, nz) || 1;
      nor.push(nx / l, ny / l, nz / l);
      uv.push(t, j / rs);
    }
  }
  for (let i = 0; i < ts; i++) for (let j = 0; j < rs; j++) {
    const a = i * (rs + 1) + j, b = a + rs + 1;
    idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  // Enden schließen
  if (!o.closed && o.caps !== false) {
    for (const end of [0, ts]) {
      const P = curve.getPointAt(end / ts), T = curve.getTangentAt(end / ts).multiplyScalar(end ? 1 : -1);
      const ci = pos.length / 3; pos.push(P.x, P.y, P.z); nor.push(T.x, T.y, T.z); uv.push(end / ts, 0.5);
      for (let j = 0; j < rs; j++) {
        const a = end * (rs + 1) + j;
        if (end) idx.push(a, a + 1, ci); else idx.push(a + 1, a, ci);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  if (o.smooth !== false) g.computeVertexNormals();
  return g;
}
export const tube = (parent, mat, points, r, o, pos) => mesh(tubeGeo(points, r, o), mat, parent, pos);

// Blatt-/Flügelform als flach ausgestanzte, abgerundete Form
export function leafGeo(len, wid, thick = 0.025, o = {}) {
  const s = new THREE.Shape();
  const w = wid, L = len, p = o.point ?? 0.75;
  s.moveTo(0, 0);
  s.bezierCurveTo(w * 1.05, L * 0.2, w * 0.95, L * p, 0, L);
  s.bezierCurveTo(-w * 0.95, L * p, -w * 1.05, L * 0.2, 0, 0);
  return shapeGeo(s, thick, o, L);
}
export function shapeGeo(shape, thick = 0.03, o = {}, L = 1) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thick, bevelEnabled: true, bevelThickness: o.bevel ?? thick * 0.7, bevelSize: o.bevelSize ?? thick * 0.7,
    bevelSegments: o.bevelSeg ?? 3, curveSegments: Math.round((o.curveSeg ?? 18) * Q.seg),
  });
  g.translate(0, 0, -thick / 2);
  if (o.bend || o.twist || o.cup) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = y / L;
      p.setZ(i, z + (o.bend || 0) * k * k + (o.cup || 0) * x * x);
    }
    g.computeVertexNormals();
  }
  return g;
}

// ---------------- Oberflächen-Platzierung auf Ellipsoiden ----------------
// liefert Punkt und Normale (im Elternraum des Meshes) für Richtung yaw/pitch
export function onSurf(m, yaw, pitch, out = 0) {
  m.updateMatrix();
  const d = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const n = V(d.x / m.scale.x, d.y / m.scale.y, d.z / m.scale.z).normalize().applyQuaternion(m.quaternion);
  const p = d.clone().applyMatrix4(m.matrix).addScaledVector(n, out);
  return { p, n };
}
// Gruppe an Oberfläche, +z zeigt nach außen
export function surfGroup(m, yaw, pitch, out = 0, roll = 0) {
  const { p, n } = onSurf(m, yaw, pitch, out);
  const g = new THREE.Group();
  g.position.copy(p);
  g.quaternion.setFromUnitVectors(Z, n);
  if (roll) g.rotateZ(roll);
  m.parent.add(g);
  return g;
}
export function groupAt(parent, p, n, roll = 0) {
  const g = new THREE.Group();
  g.position.copy(p);
  g.quaternion.setFromUnitVectors(Z, n.clone().normalize());
  if (roll) g.rotateZ(roll);
  parent.add(g);
  return g;
}

// ---------------- Augen ----------------
const eyeTexCache = new Map();
function eyeTexture(style, color) {
  const k = style + color;
  if (eyeTexCache.has(k)) return eyeTexCache.get(k);
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), C = S / 2;
  const col = new THREE.Color(color);
  const lite = '#' + col.clone().lerp(new THREE.Color('#ffffff'), 0.35).getHexString();
  const dark = '#' + col.clone().multiplyScalar(0.35).getHexString();
  if (style === 'white') { // weißer Augapfel, große Pupille
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
    const ir = S * 0.3, cy = C + S * 0.04;
    const gr = g.createRadialGradient(C, cy + ir * 0.4, ir * 0.1, C, cy, ir);
    gr.addColorStop(0, lite); gr.addColorStop(1, dark);
    g.fillStyle = gr; g.beginPath(); g.arc(C, cy, ir, 0, 7); g.fill();
    g.fillStyle = '#120c1e'; g.beginPath(); g.arc(C, cy, ir * 0.62, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(C - ir * 0.38, cy - ir * 0.42, ir * 0.3, ir * 0.24, -0.5, 0, 7); g.fill();
    g.beginPath(); g.arc(C + ir * 0.32, cy + ir * 0.35, ir * 0.12, 0, 7); g.fill();
  } else { // dunkles Glanzauge (Pokémon-Stil) mit farbigem Schimmer unten
    const gr = g.createRadialGradient(C, C + S * 0.28, S * 0.02, C, C, S * 0.5);
    gr.addColorStop(0, lite); gr.addColorStop(0.45, color); gr.addColorStop(0.75, dark); gr.addColorStop(1, '#0b0714');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(10,6,20,0.85)'; g.beginPath(); g.arc(C, C - S * 0.04, S * 0.26, 0, 7); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(C - S * 0.15, C - S * 0.2, S * 0.15, S * 0.12, -0.5, 0, 7); g.fill();
    g.beginPath(); g.arc(C + S * 0.16, C + S * 0.16, S * 0.06, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  eyeTexCache.set(k, t);
  return t;
}
let eyeGeo = null;
function getEyeGeo() {
  if (eyeGeo) return eyeGeo;
  eyeGeo = keep(new THREE.SphereGeometry(1, 32, 24));
  const p = eyeGeo.attributes.position, uv = eyeGeo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) * 0.5, 0.5 + p.getY(i) * 0.5);
  return eyeGeo;
}
const eyeMatCache = new Map();
function eyeMat(style, color) {
  const k = style + color;
  if (!eyeMatCache.has(k)) {
    const m = new THREE.MeshPhysicalMaterial({ map: eyeTexture(style, color), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
    eyeMatCache.set(k, keep(m));
  }
  return eyeMatCache.get(k);
}
const darkLine = () => M('#3a1f2b', { r: 0.6, rim: 0 });

// Gesicht auf Kopf-Ellipsoid. head: Mesh (skalierte Kugel). Teile hängen am Eltern-Pivot.
export function face(rig, head, o = {}) {
  const ey = o.eyeYaw ?? 0.34, ep = o.eyePitch ?? 0.08, es = o.eyeSize ?? 0.11;
  const style = o.eyeStyle ?? 'dot', ecol = o.eyeColor ?? '#3b3a8f';
  for (const sgn of (o.eyes === false ? [] : o.side ? [o.side] : [-1, 1])) {
    const g = surfGroup(head, ey * sgn, ep, -es * 0.18, (o.eyeTilt ?? 0) * sgn);
    const e = mesh(getEyeGeo(), eyeMat(style, ecol), g, [0, 0, 0], [es * (o.eyeW ?? 1), es * (o.eyeH ?? 1.22), es * 0.42]);
    e.userData.noOutline = !o.eyeOutline;
    rig.eyes.push(g);
    // fröhliche Augen ^ ^
    const h = mesh(tubeGeo([[-es * 0.8, -es * 0.25, 0], [0, es * 0.55, 0], [es * 0.8, -es * 0.25, 0]], es * 0.17, { seg: 12, rseg: 8 }), darkLine(), g, [0, 0, es * 0.15]);
    h.visible = false; h.userData.noOutline = true;
    rig.happy.push(h);
    if (o.lids) { // schläfrige Lider
      const lid = ell(g, M(o.lids), [0, es * 0.35, es * 0.05], [es * 1.12, es * 0.75, es * 0.5]);
      lid.userData.noOutline = true;
    }
    if (o.lashes) {
      const l = mesh(tubeGeo([[es * 0.55 * sgn * -1, es * 0.9, 0], [es * 1.05 * sgn * -1, es * 1.15, 0]], es * 0.09, { seg: 6, rseg: 6 }), darkLine(), g, [0, 0, 0]);
      l.userData.noOutline = true;
    }
  }
  // Mund
  if (o.mouth !== false) {
    const mp = o.mouthPitch ?? -0.2, mw = o.mouthW ?? 0.07, mg = surfGroup(head, o.mouthYaw ?? 0, mp, -0.004);
    const style2 = o.mouthStyle ?? 'smile';
    let closed;
    if (style2 === 'w') closed = mesh(tubeGeo([[-mw, mw * 0.25, 0], [-mw * 0.5, -mw * 0.35, 0], [0, 0, 0], [mw * 0.5, -mw * 0.35, 0], [mw, mw * 0.25, 0]], mw * 0.13, { seg: 20, rseg: 8 }), darkLine(), mg);
    else if (style2 === 'o') closed = mesh(torusGeo(0.32), M('#7a2b3b'), mg, [0, 0, 0], [mw * 0.5, mw * 0.6, mw * 0.5]);
    else closed = mesh(tubeGeo([[-mw, mw * 0.18, 0], [0, -mw * 0.38, 0], [mw, mw * 0.18, 0]], mw * 0.12, { seg: 16, rseg: 8 }), darkLine(), mg);
    closed.userData.noOutline = true;
    const open = new THREE.Group(); mg.add(open);
    const ms = new THREE.Shape(); ms.moveTo(-mw, 0); ms.quadraticCurveTo(0, -mw * 1.6, mw, 0); ms.quadraticCurveTo(0, mw * 0.12, -mw, 0);
    const om = mesh(shapeGeo(ms, mw * 0.08, { bevel: mw * 0.06, bevelSize: mw * 0.06 }), M('#7d2337', { r: 0.4 }), open, [0, mw * 0.25, 0]);
    om.userData.noOutline = true;
    const tg = ell(open, M('#ff7a95', { r: 0.4 }), [0, -mw * 0.55, mw * 0.06], [mw * 0.45, mw * 0.25, mw * 0.08]);
    tg.userData.noOutline = true;
    open.visible = false;
    rig.mouth = { closed, open };
  }
  // Bäckchen
  if (o.cheek) {
    for (const sgn of [-1, 1]) {
      const g = surfGroup(head, (o.cheekYaw ?? 0.6) * sgn, o.cheekPitch ?? -0.12, -0.006);
      const c = ell(g, M(o.cheek, { r: 0.5, e: o.cheek, ei: 0.15 }), [0, 0, 0], [o.cheekSize ?? 0.06, (o.cheekSize ?? 0.06) * 0.75, 0.012]);
      c.userData.noOutline = true;
    }
  }
}

// ---------------- Buchstaben-Abzeichen (Aufkleber) ----------------
const letterTexCache = new Map();
export function letterTexture(i, bg = '#ff7aa8', fg = '#ffffff', ring = '#ffffff') {
  const k = i + bg + fg + ring;
  if (letterTexCache.has(k)) return letterTexCache.get(k);
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  if (bg !== 'none') {
    g.fillStyle = ring; g.beginPath(); g.arc(S / 2, S / 2, S * 0.47, 0, 7); g.fill();
    g.fillStyle = bg; g.beginPath(); g.arc(S / 2, S / 2, S * 0.41, 0, 7); g.fill();
  }
  drawLetter(g, LETTERS[i].ch, S / 2, S / 2, S * 0.62, fg);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  letterTexCache.set(k, t);
  return t;
}
// zeichnet Text optisch zentriert
export function drawLetter(g, ch, x, y, size, fill, stroke, sw) {
  g.font = `800 ${size}px ${FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.direction = 'rtl';
  const m = g.measureText(ch);
  const asc = m.actualBoundingBoxAscent || size * 0.6, desc = m.actualBoundingBoxDescent || 0;
  const l = m.actualBoundingBoxLeft ?? m.width / 2, r = m.actualBoundingBoxRight ?? m.width / 2;
  const yy = y + (asc - desc) / 2, xx = x + (l - r) / 2;
  if (stroke) { g.lineJoin = 'round'; g.lineWidth = sw || size * 0.12; g.strokeStyle = stroke; g.strokeText(ch, xx, yy); }
  g.fillStyle = fill; g.fillText(ch, xx, yy);
}
// Aufkleber auf Mesh projizieren (Mesh muss im Modell-Ursprung aufgebaut sein)
export function emblem(rig, target, yaw, pitch, size, i, bg, fg) {
  rig.root.updateMatrixWorld(true);
  const { p, n } = onSurf(target, yaw, pitch);
  const wp = p.clone().applyMatrix4(target.parent.matrixWorld);
  const wn = n.clone().transformDirection(target.parent.matrixWorld);
  const helper = new THREE.Object3D(); helper.position.copy(wp); helper.lookAt(wp.clone().add(wn));
  const geo = new DecalGeometry(target, wp, helper.rotation, V(size, size, size * 0.9));
  geo.applyMatrix4(target.matrixWorld.clone().invert());
  const mat = new THREE.MeshPhysicalMaterial({ map: letterTexture(i, bg, fg), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.45, clearcoat: 0.4 });
  const d = new THREE.Mesh(geo, mat);
  d.userData.noOutline = true; d.renderOrder = 2;
  target.add(d);
  return d;
}

// ---------------- Texturen ----------------
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
export function noiseTex(w = 128, amount = 40, base = 128) {
  const c = document.createElement('canvas'); c.width = c.height = w;
  const g = c.getContext('2d'), d = g.createImageData(w, w);
  for (let i = 0; i < w * w; i++) { const v = base + (Math.random() - 0.5) * amount; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// zufällig, aber wiederholbar
export function rng(seed) {
  let a = seed | 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
