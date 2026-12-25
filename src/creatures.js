// Die 28 Harfimon: Modelle (aus weichen Grundformen) und Animation
import {
  THREE, Q, V, M, mesh, ell, cone, cyl, pivot, tube, tubeGeo, leafGeo, shapeGeo, onSurf, surfGroup, groupAt,
  face, emblem, addOutlines, canvasTex, letterTexture, RoundedBoxGeometry, ParametricGeometry, sphereGeo, torusGeo, cylGeo, rng,
} from './models.js';
import { CREATURES } from './data.js';
import { keep } from './util.js';

const capCache = new Map();
function capsule(r, len) {
  const k = r + '|' + len + '|' + Q.seg;
  if (!capCache.has(k)) capCache.set(k, keep(new THREE.CapsuleGeometry(r, Math.max(0.001, len), Math.round(8 * Q.seg), Math.round(18 * Q.seg))));
  return capCache.get(k);
}

function newRig(idx) {
  const root = new THREE.Group();
  root.name = 'harfimon' + idx;
  const body = pivot(root);
  return {
    idx, root, body, head: null, headMesh: null, legs: [], arms: [], wings: [], ears: [], tails: [], eyes: [], happy: [], mouth: null,
    beak: null, custom: null, h: 1.2, r: 0.45, labelY: 1.6, t: Math.random() * 10, blinkT: 1 + Math.random() * 3, blinkD: 0,
    phase: Math.random() * 6, mv: 0, seed: Math.random() * 6, move: CREATURES[idx].move, hover: 0, emoteT: 0, flap: 16, legAmp: 0.55,
  };
}

// ---------- gemeinsame Bauteile ----------
function chibi(rig, o) {
  const B = o.mat || M(o.color, { sheen: o.sheen ?? 0.35, sheenColor: o.sheenColor ?? '#ffffff' });
  const body = ell(rig.body, B, [0, o.by, o.bz ?? 0], o.bR);
  let belly = null;
  if (o.belly) belly = ell(rig.body, o.bellyMat || M(o.belly, { sheen: 0.3 }), [0, o.by - (o.bellyDy ?? 0.03), (o.bz ?? 0) + o.bR[2] * (o.bellyZ ?? 0.4)], [o.bR[0] * (o.bellyS ?? 0.74), o.bR[1] * (o.bellyS ?? 0.74), o.bR[2] * 0.66]);
  const head = pivot(rig.body, [0, o.hy, o.hz ?? 0.02]);
  const hm = ell(head, o.headMat || B, [0, 0, 0], o.hR);
  rig.head = head; rig.headMesh = hm;
  return { B, body, belly, head, hm };
}
function feet(rig, mat, o = {}) {
  const x = o.x ?? 0.14, y = o.y ?? 0.13;
  for (const s of [-1, 1]) {
    const p = pivot(rig.body, [s * x, y, o.z ?? 0.02]);
    p.userData.ph = s > 0 ? 0 : Math.PI;
    ell(p, mat, [0, -y + (o.h ?? 0.055), o.fz ?? 0.05], o.s ?? [0.1, 0.062, 0.14]);
    rig.legs.push(p);
  }
}
function arms(rig, mat, o) {
  for (const s of [-1, 1]) {
    const p = pivot(rig.body, [s * o.x, o.y, o.z ?? 0.02], [o.rx ?? 0, 0, s * (o.rz ?? 0.45)]);
    p.userData.side = s; p.userData.base = p.rotation.z;
    ell(p, mat, [0, -(o.len ?? 0.09), 0], o.s ?? [0.06, 0.11, 0.06]);
    rig.arms.push(p);
  }
}
function legs4(rig, mat, o) {
  const len = Math.max(0.01, o.top - 2 * o.r - (o.paw ? o.pawH ?? 0.03 : 0));
  const g = capsule(o.r, len);
  for (const [sx, sz, ph] of [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]]) {
    const p = pivot(rig.body, [sx * o.x, o.top, sz * o.z + (o.dz ?? 0)]);
    p.userData.ph = ph;
    mesh(g, mat, p, [0, -(len / 2 + o.r), 0]);
    if (o.paw) ell(p, o.paw, [0, -o.top + (o.pawH ?? 0.03), 0.02], o.pawS ?? [o.r * 1.25, o.pawH ?? 0.04, o.r * 1.45]);
    rig.legs.push(p);
  }
}
function earPivot(rig, parent, pos, rot, side) {
  const e = pivot(parent, pos, rot);
  e.userData.side = side; e.userData.rz = e.rotation.z; e.userData.rx = e.rotation.x;
  rig.ears.push(e);
  return e;
}
function wingPivot(rig, parent, pos, rot, side) {
  const w = pivot(parent, pos, rot);
  w.userData.side = side; w.userData.rz = w.rotation.z; w.userData.ry = w.rotation.y;
  rig.wings.push(w);
  return w;
}
function tailPivot(rig, parent, pos, rot) {
  const t = pivot(parent, pos, rot);
  t.userData.ry = t.rotation.y; t.userData.rx = t.rotation.x;
  rig.tails.push(t);
  return t;
}
const box = (parent, mat, pos, size, r = 0.02, rot) => mesh(new RoundedBoxGeometry(size[0], size[1], size[2], 3, r), mat, parent, pos, undefined, rot);

const WHITE = () => M('#ffffff', { r: 0.35 });
const DARK = () => M('#2b2233', { r: 0.5 });

// ---------- die 28 Modelle ----------
const BUILD = [];

// 0 ا أَرْنَب – Hase
BUILD[0] = (rig) => {
  const W = M('#f9f4f7', { sheen: 0.9, sheenColor: '#ffe3ef' }), P = M('#ff9fc0', { sheen: 0.5 });
  const { hm, head, belly } = chibi(rig, { mat: W, by: 0.34, bR: [0.29, 0.29, 0.27], belly: '#fff3f8', hy: 0.84, hR: [0.35, 0.32, 0.32] });
  for (const s of [-1, 1]) {
    const e = earPivot(rig, head, [s * 0.13, 0.22, -0.04], [-0.15, 0, -s * 0.16], s);
    ell(e, W, [0, 0.27, 0], [0.09, 0.28, 0.058]);
    ell(e, P, [0, 0.27, 0.038], [0.052, 0.21, 0.028]);
  }
  ell(head, P, [0, -0.025, 0.31], [0.045, 0.032, 0.03]);
  for (const s of [-1, 1]) box(head, WHITE(), [s * 0.022, -0.115, 0.29], [0.04, 0.05, 0.02], 0.008);
  const tl = tailPivot(rig, rig.body, [0, 0.3, -0.27]);
  ell(tl, W, [0, 0, 0], 0.11);
  feet(rig, W, { x: 0.14, s: [0.1, 0.06, 0.17] });
  arms(rig, W, { x: 0.25, y: 0.42 });
  face(rig, hm, { eyeYaw: 0.34, eyePitch: 0.07, eyeSize: 0.1, eyeColor: '#d81b60', cheek: '#ff8fb5', mouthPitch: -0.22, mouthStyle: 'w', mouthW: 0.045 });
  emblem(rig, belly, 0, -0.05, 0.26, 0, '#ff6f9f');
  rig.h = 1.55; rig.r = 0.4; rig.labelY = 1.75;
};

// 1 ب بَطَّة – Ente
BUILD[1] = (rig) => {
  const Y = M('#ffd43b', { sheen: 0.7, sheenColor: '#fff3b0' }), O = M('#ff9a2e', { r: 0.4, cc: 0.4 });
  const { hm, head, belly } = chibi(rig, { mat: Y, by: 0.35, bR: [0.31, 0.29, 0.33], belly: '#fff4c2', hy: 0.8, hz: 0.06, hR: [0.29, 0.28, 0.28] });
  ell(head, O, [0, -0.06, 0.27], [0.15, 0.05, 0.13]);
  const lb = pivot(head, [0, -0.1, 0.2]);
  ell(lb, O, [0, 0, 0.06], [0.12, 0.035, 0.1]);
  rig.beak = lb;
  for (const [x, rz, s] of [[0, 0, 1], [-0.04, 0.5, 0.8], [0.04, -0.5, 0.8]]) ell(head, Y, [x, 0.28, -0.02], [0.03 * s, 0.09 * s, 0.03 * s], [0.3, 0, rz]);
  for (const s of [-1, 1]) {
    const w = wingPivot(rig, rig.body, [s * 0.28, 0.42, -0.03], [0, 0, s * 0.25], s);
    ell(w, Y, [s * 0.04, -0.06, -0.03], [0.07, 0.17, 0.2], [0.2, 0, s * 0.1]);
  }
  const tl = tailPivot(rig, rig.body, [0, 0.44, -0.3], [-0.6, 0, 0]);
  ell(tl, Y, [0, 0.06, 0], [0.07, 0.12, 0.05]);
  feet(rig, O, { x: 0.13, s: [0.11, 0.035, 0.15] });
  face(rig, hm, { eyeYaw: 0.42, eyePitch: 0.1, eyeSize: 0.085, eyeColor: '#2d3a8c', cheek: '#ff9b7a', cheekYaw: 0.75, mouth: false });
  emblem(rig, belly, 0, -0.05, 0.26, 1, '#ff9a2e');
  rig.h = 1.15; rig.r = 0.42; rig.labelY = 1.4;
};

// 2 ت تِمْسَاح – Krokodil
BUILD[2] = (rig) => {
  const G = M('#4fc46c', { sheen: 0.2, cc: 0.3 }), D = M('#2f9a52', { cc: 0.3 });
  const { hm, head, belly } = chibi(rig, { mat: G, by: 0.38, bR: [0.3, 0.33, 0.28], belly: '#f6eeb4', hy: 0.84, hz: 0.04, hR: [0.32, 0.27, 0.29] });
  const sn = ell(head, G, [0, -0.07, 0.25], [0.24, 0.12, 0.25]);
  for (const s of [-1, 1]) ell(head, D, [s * 0.06, -0.01, 0.47], [0.025, 0.015, 0.015]);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) cone(head, WHITE(), [s * (0.17 - i * 0.02), -0.14, 0.24 + i * 0.08], [0.022, 0.05, 0.022], [Math.PI, 0, 0]);
  for (const s of [-1, 1]) ell(head, G, [s * 0.13, 0.18, 0.06], [0.11, 0.1, 0.11]);
  // Augen auf den Höckern
  const tmp = ell(head, G, [0, 0.16, 0.06], [0.25, 0.13, 0.12]); tmp.visible = false;
  face(rig, tmp, { eyeYaw: 0.5, eyePitch: 0.2, eyeSize: 0.075, eyeStyle: 'white', eyeColor: '#e6a700', mouth: false });
  face(rig, sn, { eyes: false, mouthPitch: -0.25, mouthW: 0.13, cheek: '#ff9a9a', cheekYaw: 0.75, cheekPitch: 0.05 });
  for (let i = 0; i < 4; i++) cone(rig.body, D, [0, 0.66 - i * 0.12, -0.2 - i * 0.04], [0.05, 0.09, 0.05], [-0.9, 0, 0]);
  const tl = tailPivot(rig, rig.body, [0, 0.24, -0.2]);
  tube(tl, G, [[0, 0, 0], [0, -0.06, -0.22], [0, -0.14, -0.42], [0, -0.17, -0.58]], [0.15, 0.1, 0.05, 0.02]);
  for (let i = 0; i < 3; i++) cone(tl, D, [0, 0.07 - i * 0.07, -0.15 - i * 0.15], [0.04, 0.07, 0.04], [-1.1, 0, 0]);
  feet(rig, G, { x: 0.15, s: [0.11, 0.065, 0.15] });
  arms(rig, G, { x: 0.27, y: 0.45 });
  emblem(rig, belly, 0, -0.08, 0.27, 2, '#2f9a52');
  rig.h = 1.3; rig.r = 0.45; rig.labelY = 1.5;
};

// 3 ث ثَعْلَب – Fuchs
BUILD[3] = (rig) => {
  const O = M('#ff8a3c', { sheen: 0.6, sheenColor: '#ffd2a8' }), W = M('#fff4e6', { sheen: 0.5 }), Dk = M('#5a3426', { sheen: 0.3 });
  const body = ell(rig.body, O, [0, 0.44, -0.02], [0.24, 0.22, 0.33]);
  const chest = ell(rig.body, W, [0, 0.47, 0.2], [0.17, 0.18, 0.12]);
  const head = pivot(rig.body, [0, 0.78, 0.28]); rig.head = head;
  const hm = ell(head, O, [0, 0, 0], [0.31, 0.27, 0.27]); rig.headMesh = hm;
  ell(head, W, [0, -0.08, 0.18], [0.16, 0.11, 0.14]);
  ell(head, DARK(), [0, -0.04, 0.33], [0.04, 0.03, 0.03]);
  for (const s of [-1, 1]) {
    const e = earPivot(rig, head, [s * 0.15, 0.17, -0.02], [0, 0, -s * 0.3], s);
    cone(e, O, [0, 0, 0], [0.11, 0.27, 0.055]);
    cone(e, Dk, [0, 0.17, 0.0], [0.05, 0.1, 0.04]);
    cone(e, W, [0, 0.02, 0.03], [0.065, 0.17, 0.02]);
  }
  legs4(rig, O, { x: 0.13, z: 0.17, top: 0.36, r: 0.055, paw: Dk, pawH: 0.045 });
  const tl = tailPivot(rig, rig.body, [0, 0.48, -0.3], [0, 0, 0]);
  tube(tl, O, [[0, 0, 0], [0, 0.1, -0.2], [0, 0.32, -0.32], [0, 0.48, -0.28]], [0.06, 0.15, 0.14, 0.06], { seg: 30 });
  ell(tl, W, [0, 0.5, -0.27], [0.09, 0.1, 0.09]);
  face(rig, hm, { eyeYaw: 0.38, eyePitch: 0.12, eyeSize: 0.085, eyeColor: '#7a4a00', eyeTilt: 0.15, cheek: '#ff9e8a', cheekYaw: 0.7, mouthPitch: -0.32, mouthStyle: 'w', mouthW: 0.045 });
  emblem(rig, chest, 0, 0.05, 0.22, 3, '#ff7a1f');
  rig.h = 1.2; rig.r = 0.45; rig.labelY = 1.45;
};

// 4 ج جَمَل – Kamel (mit arabischer Satteldecke)
BUILD[4] = (rig) => {
  const S = M('#e4b877', { sheen: 0.5, sheenColor: '#fff0cf' }), Sd = M('#c9955a', { sheen: 0.3 });
  const blanketTex = canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = '#d6334a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd54a'; g.fillRect(0, h * 0.78, w, h * 0.08); g.fillRect(0, h * 0.12, w, h * 0.06);
    for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, h * 0.3); g.lineTo(x + 16, h * 0.5); g.lineTo(x, h * 0.7); g.lineTo(x - 16, h * 0.5); g.closePath(); g.fillStyle = x % 64 ? '#2a9d8f' : '#ffd54a'; g.fill(); }
  });
  const B = M('#ffffff', { map: blanketTex, sheen: 0.6 });
  ell(rig.body, S, [0, 0.66, 0], [0.26, 0.23, 0.37]);
  ell(rig.body, S, [0, 0.86, -0.04], [0.19, 0.2, 0.21]);
  const blanket = ell(rig.body, B, [0, 0.8, -0.04], [0.245, 0.15, 0.27]);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ell(rig.body, M('#ffd54a', { m: 0.3, r: 0.3 }), [Math.sin(a) * 0.25, 0.68, -0.04 + Math.cos(a) * 0.28], 0.025); }
  tube(rig.body, S, [[0, 0.72, 0.26], [0, 0.92, 0.42], [0, 1.1, 0.44]], [0.1, 0.085, 0.08]);
  const head = pivot(rig.body, [0, 1.16, 0.46]); rig.head = head;
  const hm = ell(head, S, [0, 0.02, 0.03], [0.17, 0.155, 0.19]); rig.headMesh = hm;
  ell(head, S, [0, -0.04, 0.2], [0.12, 0.1, 0.11]);
  ell(head, M('#b9844a'), [0, -0.09, 0.24], [0.1, 0.04, 0.08]);
  for (const s of [-1, 1]) ell(head, DARK(), [s * 0.04, -0.02, 0.3], [0.018, 0.012, 0.01]);
  for (const s of [-1, 1]) { const e = earPivot(rig, head, [s * 0.14, 0.11, -0.05], [0, 0, -s * 0.9], s); ell(e, S, [0, 0.05, 0], [0.035, 0.065, 0.025]); }
  ell(head, Sd, [0, 0.15, -0.02], [0.08, 0.05, 0.08]);
  legs4(rig, S, { x: 0.15, z: 0.23, top: 0.56, r: 0.052, paw: Sd, pawH: 0.04 });
  for (const l of rig.legs) ell(l, Sd, [0, -0.3, 0.005], [0.06, 0.05, 0.06]);
  const tl = tailPivot(rig, rig.body, [0, 0.7, -0.36], [0.6, 0, 0]);
  tube(tl, S, [[0, 0, 0], [0, -0.12, -0.04], [0, -0.22, -0.04]], [0.03, 0.025, 0.02]);
  ell(tl, Sd, [0, -0.25, -0.04], [0.04, 0.06, 0.04]);
  face(rig, hm, { eyeYaw: 0.55, eyePitch: 0.18, eyeSize: 0.065, eyeColor: '#5b3a18', lids: '#e4b877', lashes: true, mouth: false, cheek: '#ff9c86', cheekYaw: 0.7, cheekPitch: -0.15, cheekSize: 0.045 });
  emblem(rig, blanket, Math.PI / 2, 0.15, 0.2, 4, '#2a9d8f');
  emblem(rig, blanket, -Math.PI / 2, 0.15, 0.2, 4, '#2a9d8f');
  rig.h = 1.45; rig.r = 0.5; rig.labelY = 1.7; rig.legAmp = 0.45;
};

// 5 ح حِرْبَاء – Chamäleon (wechselt die Farbe)
BUILD[5] = (rig) => {
  const G = M('#69d35a', { unique: true, sheen: 0.3, cc: 0.5 }), L = M('#c9f59a', { unique: true });
  const body = ell(rig.body, G, [0, 0.42, -0.02], [0.2, 0.24, 0.33]);
  const belly = ell(rig.body, L, [0, 0.36, 0.02], [0.15, 0.17, 0.28]);
  for (let i = 0; i < 5; i++) cone(rig.body, G, [0, 0.66 - Math.abs(i - 1) * 0.02, 0.18 - i * 0.12], [0.035, 0.07, 0.035], [-0.3, 0, 0]);
  const head = pivot(rig.body, [0, 0.55, 0.32]); rig.head = head;
  const hm = ell(head, G, [0, 0, 0], [0.19, 0.18, 0.21]); rig.headMesh = hm;
  cone(head, G, [0, 0.1, -0.06], [0.09, 0.2, 0.05], [-0.7, 0, 0]);
  const turrets = [];
  for (const s of [-1, 1]) {
    const t = pivot(head, [s * 0.15, 0.03, 0.05]);
    const tm = ell(t, G, [0, 0, 0], [0.1, 0.1, 0.1]);
    turrets.push(t);
    face({ eyes: rig.eyes, happy: rig.happy }, tm, { side: s, eyeYaw: 0.75, eyePitch: 0.05, eyeSize: 0.065, eyeStyle: 'white', eyeColor: '#ff8a00', mouth: false });
  }
  face(rig, hm, { eyes: false, mouthPitch: -0.2, mouthW: 0.1, cheek: '#ff8fa3', cheekYaw: 0.45, cheekPitch: -0.25, cheekSize: 0.045 });
  const tongue = pivot(head, [0, -0.06, 0.18]);
  const tg = mesh(tubeGeo([[0, 0, 0], [0, 0, 0.5]], [0.02, 0.02, 0.04], { seg: 8 }), M('#ff6f91'), tongue); tongue.scale.z = 0.01; tongue.visible = false;
  legs4(rig, G, { x: 0.13, z: 0.16, top: 0.3, r: 0.045, paw: G, pawH: 0.035 });
  const tl = tailPivot(rig, rig.body, [0, 0.38, -0.32]);
  const pts = [];
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2.4, r = 0.2 * (1 - i / 30); pts.push([0, -0.05 - Math.sin(a) * r + 0.0, -0.12 - (1 - Math.cos(a)) * r * 0.5 - i * 0.004]); }
  tube(tl, G, pts, (t) => 0.07 * (1 - t * 0.75), { seg: 60 });
  emblem(rig, body, Math.PI / 2, 0.1, 0.22, 5, '#1e9e57');
  emblem(rig, body, -Math.PI / 2, 0.1, 0.22, 5, '#1e9e57');
  rig.custom = (r, dt, st, t) => {
    const h = (t * 0.06) % 1;
    G.color.setHSL(h, 0.62, 0.55); L.color.setHSL((h + 0.12) % 1, 0.8, 0.8);
    turrets[0].rotation.y = Math.sin(t * 1.3) * 0.5; turrets[1].rotation.y = Math.sin(t * 1.7 + 2) * 0.5;
    const shoot = st.emote === 'happy' ? Math.max(0, Math.sin(t * 3)) : 0;
    tongue.visible = shoot > 0.05; tongue.scale.z = Math.max(0.01, shoot);
  };
  rig.h = 1.0; rig.r = 0.45; rig.labelY = 1.25;
};

// 6 خ خُنْفُسَاء – Marienkäfer
BUILD[6] = (rig) => {
  const R = M('#ff3046', { cc: 1, r: 0.25 }), K = M('#26202e', { cc: 0.6, r: 0.35 });
  const shell = ell(rig.body, R, [0, 0.36, -0.02], [0.36, 0.27, 0.4]);
  mesh(new THREE.BoxGeometry(0.012, 0.02, 0.62), K, rig.body, [0, 0.625, -0.04], undefined, [-0.05, 0, 0]).userData.noOutline = true;
  for (const [y, p, s] of [[0.5, 0.65, 0.08], [-0.5, 0.65, 0.08], [0.9, 0.3, 0.07], [-0.9, 0.3, 0.07], [0.45, 0.15, 0.065], [-0.45, 0.15, 0.065], [Math.PI - 0.5, 0.5, 0.07], [Math.PI + 0.5, 0.5, 0.07]]) {
    const g = surfGroup(shell, y, p, -0.004); ell(g, K, [0, 0, 0], [s, s, 0.02]).userData.noOutline = true;
  }
  const head = pivot(rig.body, [0, 0.34, 0.36]); rig.head = head;
  const hm = ell(head, K, [0, 0, 0], [0.21, 0.18, 0.17]); rig.headMesh = hm;
  for (const s of [-1, 1]) {
    const e = earPivot(rig, head, [s * 0.08, 0.14, 0.02], [0.2, 0, -s * 0.35], s);
    tube(e, K, [[0, 0, 0], [0, 0.12, 0.04], [s * 0.04, 0.22, 0.06]], 0.014, { seg: 12 });
    ell(e, R, [s * 0.04, 0.23, 0.06], 0.035);
  }
  face(rig, hm, { eyeYaw: 0.4, eyePitch: 0.12, eyeSize: 0.075, eyeStyle: 'white', eyeColor: '#3b4bd1', cheek: '#ff7a8c', cheekYaw: 0.7, mouthPitch: -0.2, mouthW: 0.05 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const p = pivot(rig.body, [s * 0.22, 0.18, 0.18 - i * 0.18], [0, 0, s * 0.9]); p.userData.ph = (i + (s > 0 ? 1 : 0)) * Math.PI;
    mesh(capsule(0.025, 0.12), K, p, [0, -0.08, 0]); rig.legs.push(p);
  }
  for (const s of [-1, 1]) {
    const w = wingPivot(rig, rig.body, [s * 0.1, 0.58, -0.1], [0, 0, 0], s);
    const wm = mesh(leafGeo(0.45, 0.16, 0.006), M('#dff3ff', { op: 0.45, ds: true, r: 0.1, e: '#ffffff', ei: 0.2 }), w, [0, 0, 0], undefined, [-1.6, s * 0.4, 0]);
    wm.userData.noOutline = true; w.visible = false;
  }
  rig.custom = (r, dt, st) => { const fly = st.emote === 'happy' || st.flying; r.wings.forEach((w) => (w.visible = fly)); r.hover = fly ? 0.25 : 0; };
  emblem(rig, shell, 0, 0.75, 0.22, 6, '#26202e', '#ffffff');
  rig.h = 0.85; rig.r = 0.45; rig.labelY = 1.15; rig.flap = 30;
};

// 7 د دِينَاصُور – Dino (Langhals)
BUILD[7] = (rig) => {
  const P = M('#9b87f5', { sheen: 0.4, cc: 0.2 }), L = M('#f2ebff'), Pk = M('#ffadd6', { cc: 0.4 }), Sp = M('#7c68e6');
  const body = ell(rig.body, P, [0, 0.5, -0.04], [0.31, 0.29, 0.4]);
  ell(rig.body, L, [0, 0.42, 0.08], [0.25, 0.22, 0.3]);
  for (const [a, b, s] of [[0.5, 0.9, 0.07], [-0.6, 0.8, 0.06], [2.3, 0.7, 0.07], [-2.4, 0.75, 0.06]]) { const g = surfGroup(body, a, b, -0.004); ell(g, Sp, [0, 0, 0], [s, s * 0.8, 0.02]).userData.noOutline = true; }
  tube(rig.body, P, [[0, 0.62, 0.26], [0, 0.88, 0.42], [0, 1.08, 0.45]], [0.13, 0.11, 0.1]);
  const head = pivot(rig.body, [0, 1.16, 0.5]); rig.head = head;
  const hm = ell(head, P, [0, 0, 0.04], [0.21, 0.18, 0.24]); rig.headMesh = hm;
  const tl = tailPivot(rig, rig.body, [0, 0.5, -0.38]);
  tube(tl, P, [[0, 0, 0], [0, -0.13, -0.24], [0, -0.25, -0.46], [0, -0.28, -0.62]], [0.17, 0.11, 0.06, 0.02]);
  const plates = [[0, 0.79, 0.07], [0, 0.82, -0.12], [0, 0.78, -0.3], [0, 1.02, 0.36], [0, 1.2, 0.43], [0, 0.62, -0.46], [0, 0.48, -0.62]];
  plates.forEach((p, i) => ell(i < 5 ? rig.body : tl, Pk, i < 5 ? p : [0, p[1] - 0.5, p[2] + 0.38], [0.025, 0.065, 0.06]));
  legs4(rig, P, { x: 0.17, z: 0.2, top: 0.34, r: 0.09, paw: L, pawH: 0.04 });
  face(rig, hm, { eyeYaw: 0.55, eyePitch: 0.18, eyeSize: 0.075, eyeColor: '#3a2b9c', cheek: '#ff8fc4', cheekYaw: 0.8, mouthPitch: -0.12, mouthW: 0.08 });
  emblem(rig, body, Math.PI / 2, 0.05, 0.25, 7, '#ff7ac0');
  emblem(rig, body, -Math.PI / 2, 0.05, 0.25, 7, '#ff7ac0');
  rig.h = 1.4; rig.r = 0.55; rig.labelY = 1.65; rig.legAmp = 0.4;
};

// 8 ذ ذُرَة – Mais
BUILD[8] = (rig) => {
  const Yl = M('#ffd23f', { cc: 0.5, r: 0.35 }), G = M('#5cc24a', { sheen: 0.3, ds: true });
  const body = ell(rig.body, Yl, [0, 0.6, 0], [0.25, 0.42, 0.24]);
  rig.head = rig.body; rig.headMesh = body;
  // Körner
  const kg = new THREE.SphereGeometry(1, 10, 8), pos = [];
  for (let r = 0; r < 13; r++) for (let c = 0; c < 14; c++) {
    const yaw = (c / 14) * Math.PI * 2 + (r % 2) * 0.22, pitch = -1.05 + (r / 12) * 2.1;
    const yy = ((yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (Math.abs(yy) < 0.85 && pitch > -0.95 && pitch < 0.75) continue;
    pos.push([yaw, pitch]);
  }
  const km = new THREE.InstancedMesh(kg, M('#ffc61a', { cc: 0.6, r: 0.3 }), pos.length);
  const dummy = new THREE.Object3D();
  pos.forEach(([y, p], i) => { const s = onSurf(body, y, p, -0.012); dummy.position.copy(s.p); dummy.quaternion.setFromUnitVectors(V(0, 0, 1), s.n); dummy.scale.set(0.05, 0.055, 0.03); dummy.updateMatrix(); km.setMatrixAt(i, dummy.matrix); });
  km.castShadow = true; rig.body.add(km);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.6;
    const lf = pivot(rig.body, [Math.sin(a) * 0.12, 0.2, Math.cos(a) * 0.12], [0, a, 0]);
    mesh(leafGeo(0.62, 0.17, 0.02, { bend: 0.22 }), G, lf, [0, 0, 0], undefined, [-0.35, 0, 0]);
    if (i === 1 || i === 4) { lf.userData.side = i === 1 ? 1 : -1; lf.userData.base = 0; }
  }
  for (const s of [-1, 1]) {
    const p = pivot(rig.body, [s * 0.23, 0.55, 0.0], [0, 0, s * 0.5]); p.userData.side = s; p.userData.base = p.rotation.z;
    mesh(leafGeo(0.32, 0.08, 0.015, { bend: 0.06 }), G, p, [0, 0, 0], undefined, [Math.PI, s * 0.3, 0]); rig.arms.push(p);
  }
  const silk = M('#d8a64a', { sheen: 0.8 });
  for (let i = 0; i < 6; i++) { const a = i * 1.05; tube(rig.body, silk, [[0, 0.98, 0], [Math.sin(a) * 0.08, 1.1, Math.cos(a) * 0.08], [Math.sin(a) * 0.16, 1.08, Math.cos(a) * 0.17]], [0.016, 0.012, 0.006], { seg: 10, rseg: 6 }); }
  feet(rig, G, { x: 0.1, s: [0.08, 0.05, 0.11] });
  face(rig, body, { eyeYaw: 0.26, eyePitch: 0.28, eyeSize: 0.085, eyeColor: '#4a7a00', cheek: '#ff9b6b', cheekYaw: 0.5, cheekPitch: 0.12, mouthPitch: 0.12, mouthW: 0.06 });
  emblem(rig, body, 0, -0.35, 0.22, 8, '#4aa83a');
  rig.h = 1.25; rig.r = 0.35; rig.labelY = 1.5;
};

// 9 ر رُمَّان – Granatapfel
BUILD[9] = (rig) => {
  const R = M('#d81e47', { cc: 0.9, r: 0.3 }), Dr = M('#9e1534', { cc: 0.5 });
  const body = ell(rig.body, R, [0, 0.46, 0], [0.42, 0.39, 0.41]);
  rig.head = rig.body; rig.headMesh = body;
  cyl(rig.body, Dr, [0, 0.86, 0], [0.09, 0.08, 0.09]);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; cone(rig.body, Dr, [Math.sin(a) * 0.07, 0.88, Math.cos(a) * 0.07], [0.04, 0.11, 0.04], [Math.cos(a) * 0.5, 0, -Math.sin(a) * 0.5]); }
  const lf = pivot(rig.body, [0.04, 0.9, 0]); lf.userData.side = 1;
  mesh(leafGeo(0.22, 0.07, 0.015, { bend: 0.05 }), M('#4fb848'), lf, [0, 0, 0], undefined, [0, 0, -1.1]);
  rig.ears.push(lf); lf.userData.rz = 0; lf.userData.rx = 0;
  feet(rig, Dr, { x: 0.15, s: [0.09, 0.05, 0.12] });
  arms(rig, R, { x: 0.38, y: 0.44, s: [0.055, 0.09, 0.055] });
  face(rig, body, { eyeYaw: 0.3, eyePitch: 0.15, eyeSize: 0.1, eyeColor: '#8a1530', cheek: '#ff8fa8', cheekYaw: 0.55, mouthPitch: -0.07, mouthW: 0.065 });
  emblem(rig, body, 0, -0.42, 0.24, 9, '#9e1534', '#fff1d6');
  rig.h = 1.0; rig.r = 0.45; rig.labelY = 1.3;
};

// 10 ز زَرَافَة – Giraffe
BUILD[10] = (rig) => {
  const spots = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ffd56a'; g.fillRect(0, 0, w, h);
    const r = rng(7); g.fillStyle = '#c8763b';
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, s = 14 + r() * 16; g.beginPath(); for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2, rr = s * (0.75 + r() * 0.4); g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.85); } g.closePath(); g.fill(); }
  }, [2, 2]);
  const Y = M('#ffffff', { map: spots, sheen: 0.4 }), Yp = M('#ffd56a', { sheen: 0.4 }), Br = M('#7a4a26'), Lt = M('#fff1c4');
  const body = ell(rig.body, Y, [0, 0.74, -0.02], [0.24, 0.22, 0.34]);
  const neck = tube(rig.body, Y, [[0, 0.8, 0.22], [0, 1.15, 0.34], [0, 1.42, 0.37]], [0.095, 0.08, 0.075]);
  for (let i = 0; i < 6; i++) ell(rig.body, Br, [0, 0.98 + i * 0.08, 0.2 + i * 0.026], [0.025, 0.05, 0.04]);
  const head = pivot(rig.body, [0, 1.5, 0.41]); rig.head = head;
  const hm = ell(head, Yp, [0, 0, 0.02], [0.155, 0.145, 0.19]); rig.headMesh = hm;
  ell(head, Lt, [0, -0.05, 0.15], [0.1, 0.08, 0.09]);
  for (const s of [-1, 1]) ell(head, DARK(), [s * 0.035, -0.03, 0.235], [0.014, 0.01, 0.008]);
  for (const s of [-1, 1]) { cyl(head, Yp, [s * 0.05, 0.16, -0.03], [0.018, 0.1, 0.018]); ell(head, Br, [s * 0.05, 0.22, -0.03], 0.033); }
  for (const s of [-1, 1]) { const e = earPivot(rig, head, [s * 0.13, 0.06, -0.04], [0, 0, -s * 1.2], s); ell(e, Yp, [0, 0.06, 0], [0.035, 0.07, 0.02]); }
  legs4(rig, Y, { x: 0.13, z: 0.21, top: 0.64, r: 0.05, paw: Br, pawH: 0.045 });
  const tl = tailPivot(rig, rig.body, [0, 0.78, -0.34], [0.5, 0, 0]);
  tube(tl, Yp, [[0, 0, 0], [0, -0.15, -0.04], [0, -0.25, -0.05]], 0.018);
  ell(tl, Br, [0, -0.28, -0.05], [0.035, 0.06, 0.035]);
  face(rig, hm, { eyeYaw: 0.58, eyePitch: 0.2, eyeSize: 0.06, eyeColor: '#6b3a10', lashes: true, cheek: '#ff9b86', cheekYaw: 0.72, cheekSize: 0.04, mouthPitch: -0.32, mouthW: 0.05, mouthYaw: 0 });
  emblem(rig, body, Math.PI / 2, 0.05, 0.2, 10, '#c8763b');
  emblem(rig, body, -Math.PI / 2, 0.05, 0.2, 10, '#c8763b');
  rig.h = 1.75; rig.r = 0.45; rig.labelY = 2.0; rig.legAmp = 0.42;
};

// 11 س سُلَحْفَاة – Schildkröte
BUILD[11] = (rig) => {
  const Sh = M('#3fa96a', { cc: 0.8, r: 0.3 }), Pl = M('#79d897', { cc: 0.8, r: 0.3 }), Sk = M('#a6e070', { sheen: 0.3 }), Rim = M('#f1d27a', { cc: 0.4 });
  const shell = ell(rig.body, Sh, [0, 0.32, -0.04], [0.4, 0.26, 0.44]);
  ell(rig.body, Rim, [0, 0.24, -0.04], [0.43, 0.065, 0.47]);
  const hexG = new THREE.CylinderGeometry(1, 1, 1, 6);
  const plates = [[0, 1.5708], [0, 0.75], [Math.PI, 0.75], [1.05, 0.72], [-1.05, 0.72], [2.1, 0.72], [-2.1, 0.72]];
  let center = null;
  plates.forEach(([y, p], i) => {
    const s = onSurf(shell, y, p, -0.004), m = mesh(hexG, Pl, rig.body);
    m.position.copy(s.p); m.quaternion.setFromUnitVectors(V(0, 1, 0), s.n); m.scale.set(i ? 0.1 : 0.13, 0.025, i ? 0.1 : 0.13); m.rotateY(0.5);
    if (!i) center = m;
  });
  const head = pivot(rig.body, [0, 0.33, 0.43]); rig.head = head;
  const hm = ell(head, Sk, [0, 0.02, 0.04], [0.17, 0.16, 0.17]); rig.headMesh = hm;
  ell(rig.body, Sk, [0, 0.28, 0.36], [0.1, 0.08, 0.1]);
  for (const [sx, sz, ph] of [[-1, 1, 0], [1, 1, Math.PI], [-1, -1, Math.PI], [1, -1, 0]]) {
    const p = pivot(rig.body, [sx * 0.29, 0.18, sz * 0.27]); p.userData.ph = ph;
    ell(p, Sk, [sx * 0.04, -0.08, 0], [0.09, 0.08, 0.11]); rig.legs.push(p);
  }
  const tl = tailPivot(rig, rig.body, [0, 0.22, -0.46]);
  cone(tl, Sk, [0, 0, 0], [0.04, 0.1, 0.04], [-1.6, 0, 0]);
  face(rig, hm, { eyeYaw: 0.42, eyePitch: 0.12, eyeSize: 0.065, eyeColor: '#1f5e3a', cheek: '#ff9a8a', cheekYaw: 0.75, mouthPitch: -0.22, mouthW: 0.06 });
  // Abzeichen auf der Mittelplatte
  const lt = new THREE.Mesh(new THREE.CircleGeometry(0.105, 32), new THREE.MeshPhysicalMaterial({ map: letterTexture(11, '#1f7a4a', '#ffffff'), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -4 }));
  lt.rotation.x = -Math.PI / 2; lt.position.copy(center.position).add(V(0, 0.0135, 0)); lt.userData.noOutline = true; rig.body.add(lt);
  rig.h = 0.85; rig.r = 0.48; rig.labelY = 1.1; rig.stepRate = 5;
};

// 12 ش شَمْس – Sonne (mit Sonnenbrille)
BUILD[12] = (rig) => {
  const Y = M('#ffd23a', { e: '#ffae00', ei: 0.55, r: 0.4, rim: 0.5 }), Or = M('#ff9a1f', { e: '#ff7a00', ei: 0.6 });
  const core = ell(rig.body, Y, [0, 0.62, 0], 0.42);
  rig.head = rig.body; rig.headMesh = core;
  const rays = pivot(rig.body, [0, 0.62, -0.05]);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; const r = pivot(rays, [0, 0, 0], [0, 0, a]); cone(r, Or, [0, 0.44, 0], [0.085, 0.2, 0.05]); }
  const glasses = pivot(rig.body, [0, 0.98, 0.18], [-0.55, 0, 0]);
  const gl = M('#1d1b2e', { cc: 1, r: 0.1 }), fr = M('#ff5fa2', { cc: 0.5 });
  for (const s of [-1, 1]) { mesh(cylGeo(), gl, glasses, [s * 0.11, 0, 0], [0.09, 0.02, 0.075], [Math.PI / 2, 0, 0]); mesh(torusGeo(0.18), fr, glasses, [s * 0.11, 0, 0], [0.095, 0.08, 0.08]); }
  mesh(capsule(0.012, 0.06), fr, glasses, [0, 0.01, 0], undefined, [0, 0, Math.PI / 2]);
  face(rig, core, { eyeYaw: 0.28, eyePitch: 0.06, eyeSize: 0.1, eyeColor: '#b34700', cheek: '#ff6b6b', cheekYaw: 0.52, cheekPitch: -0.12, mouthPitch: -0.24, mouthW: 0.085 });
  rig.mouth.open.visible = true; rig.mouth.closed.visible = false; rig.mouthAlwaysOpen = true;
  emblem(rig, core, 0, -0.62, 0.2, 12, '#ff7a00');
  rig.custom = (r, dt, st, t) => { rays.rotation.z = t * 0.4; rays.scale.setScalar(1 + Math.sin(t * 3) * 0.04); };
  rig.hover = 0.25; rig.h = 1.4; rig.r = 0.55; rig.labelY = 1.75;
};

// 13 ص صَدَفَة – Muschel mit Perle
BUILD[13] = (rig) => {
  const shellGeo = (top) => {
    const g = new ParametricGeometry((u, v, target) => {
      const a = (u - 0.5) * Math.PI * 1.12, ribs = 7;
      const rib = Math.pow(Math.abs(Math.cos(a * ribs)), 0.5);
      const r = v * 0.46 * (1 + 0.035 * rib * v);
      const env = Math.pow(Math.sin(Math.PI * Math.min(v, 0.999)), 0.55) * Math.pow(Math.sin(Math.PI * u), 0.45);
      const y = (top ? 1 : -0.35) * (0.17 * env + 0.018 * rib * env);
      target.set(Math.sin(a) * r, y, Math.cos(a) * r * 0.92 - 0.02);
    }, Math.round(40 * Q.seg), Math.round(24 * Q.seg));
    const p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i) + 0.02); const k = Math.pow(Math.abs(Math.cos(a * 7)), 3); const c = new THREE.Color('#ff9f8f').lerp(new THREE.Color('#fff3e8'), k * 0.85); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  };
  const SM = M('#ffffff', { cc: 0.7, r: 0.35, ds: true });
  SM.vertexColors = true;
  const base = pivot(rig.body, [0, 0.12, -0.22]); base.scale.setScalar(1.3);
  mesh(shellGeo(false), SM, base, [0, 0, 0]).userData.noOutline = true;
  mesh(shellGeo(true), SM, base, [0, 0, 0]).userData.noOutline = true;
  const lid = pivot(base, [0, 0, 0]);
  const top = mesh(shellGeo(true), SM, lid, [0, 0, 0]); top.userData.noOutline = true;
  ell(base, M('#ffc3b5', { cc: 0.6 }), [0, 0.0, -0.01], [0.09, 0.06, 0.06]);
  const pearl = new THREE.MeshPhysicalMaterial({ color: '#fffaf4', roughness: 0.12, clearcoat: 1, iridescence: 0.9, iridescenceIOR: 1.6, sheen: 0.4 });
  const pm = ell(base, pearl, [0, 0.15, 0.17], 0.16);
  rig.head = base; rig.headMesh = pm;
  face(rig, pm, { eyeYaw: 0.36, eyePitch: 0.12, eyeSize: 0.06, eyeColor: '#c2185b', cheek: '#ff9ab0', cheekYaw: 0.62, cheekSize: 0.035, mouthPitch: -0.18, mouthW: 0.04 });
  for (const s of [-1, 1]) { const p = pivot(rig.body, [s * 0.14, 0.1, 0.05]); p.userData.ph = s > 0 ? 0 : Math.PI; ell(p, M('#ff9f8f', { cc: 0.5 }), [0, -0.05, 0.04], [0.07, 0.04, 0.09]); rig.legs.push(p); }
  const lt = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshPhysicalMaterial({ map: letterTexture(13, '#ff7f6e', '#ffffff'), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -4 }));
  lt.rotation.x = -Math.PI / 2 + 0.25; lt.position.set(0, 0.2, 0.16); lt.userData.noOutline = true; lid.add(lt);
  rig.custom = (r, dt, st, t) => { const open = st.emote === 'happy' || st.emote === 'talk' ? 1.25 : 0.95 + Math.sin(t * 1.4) * 0.12; lid.rotation.x = -open; };
  rig.h = 0.75; rig.r = 0.45; rig.labelY = 1.15;
};

// 14 ض ضِفْدَع – Frosch
BUILD[14] = (rig) => {
  const G = M('#4fd15a', { cc: 1, r: 0.25 }), L = M('#e9ffb4', { cc: 0.6 });
  const body = ell(rig.body, G, [0, 0.31, 0], [0.37, 0.27, 0.32]);
  const belly = ell(rig.body, L, [0, 0.27, 0.12], [0.26, 0.2, 0.23]);
  const head = pivot(rig.body, [0, 0.5, 0.08]); rig.head = head;
  const hm = ell(head, G, [0, 0, 0], [0.36, 0.22, 0.29]); rig.headMesh = hm;
  const bumps = [];
  for (const s of [-1, 1]) bumps.push(ell(head, G, [s * 0.17, 0.17, 0.05], 0.13));
  for (const [i, b] of bumps.entries()) {
    const s = i ? 1 : -1;
    const g = surfGroup(b, 0.25 * s, 0.25, -0.02);
    const e = mesh(new THREE.SphereGeometry(1, 28, 20), M('#ffffff', { cc: 1, r: 0.1 }), g, [0, 0, 0], [0.09, 0.09, 0.05]); e.userData.noOutline = true;
  }
  const eyeHost = ell(head, G, [0, 0.17, 0.05], [0.3, 0.13, 0.13]); eyeHost.visible = false;
  face(rig, eyeHost, { eyeYaw: 0.62, eyePitch: 0.25, eyeSize: 0.07, eyeColor: '#1a1a3a', eyeH: 1.05, mouth: false });
  face(rig, hm, { eyes: false, mouthPitch: -0.1, mouthW: 0.2, cheek: '#ff8f9f', cheekYaw: 0.7, cheekPitch: -0.05, cheekSize: 0.06 });
  for (const s of [-1, 1]) {
    const p = pivot(rig.body, [s * 0.27, 0.16, -0.06]); p.userData.ph = 0;
    ell(p, G, [0, 0, 0], [0.13, 0.1, 0.19]); ell(p, G, [s * 0.04, -0.12, 0.13], [0.13, 0.03, 0.12]);
    rig.legs.push(p);
    const a = pivot(rig.body, [s * 0.19, 0.12, 0.22]); ell(a, G, [0, -0.06, 0.03], [0.06, 0.07, 0.07]); a.userData.side = s; a.userData.base = 0; rig.arms.push(a);
  }
  emblem(rig, belly, 0, -0.15, 0.22, 14, '#2fa83a');
  rig.h = 0.9; rig.r = 0.45; rig.labelY = 1.15;
};

// 15 ط طَاوُوس – Pfau
BUILD[15] = (rig) => {
  const Bl = M('#2563eb', { sheen: 0.8, sheenColor: '#7dd3fc', cc: 0.3 }), Te = M('#0ea5a5', { sheen: 0.7, cc: 0.3 });
  const body = ell(rig.body, Bl, [0, 0.45, 0], [0.24, 0.28, 0.26]);
  const chest = ell(rig.body, Te, [0, 0.47, 0.13], [0.17, 0.2, 0.15]);
  tube(rig.body, Bl, [[0, 0.62, 0.1], [0, 0.78, 0.13]], 0.1);
  const head = pivot(rig.body, [0, 0.88, 0.14]); rig.head = head;
  const hm = ell(head, Bl, [0, 0, 0], [0.17, 0.16, 0.16]); rig.headMesh = hm;
  for (const s of [-1, 1]) { const g = surfGroup(hm, 0.55 * s, 0.1, -0.01); ell(g, WHITE(), [0, 0, 0], [0.05, 0.035, 0.01]).userData.noOutline = true; }
  const beak = pivot(head, [0, -0.02, 0.15]);
  cone(beak, M('#ffc23a', { cc: 0.5 }), [0, 0, 0], [0.035, 0.1, 0.03], [Math.PI / 2, 0, 0]); rig.beak = beak;
  for (let i = -1; i <= 1; i++) { const c = pivot(head, [i * 0.03, 0.14, -0.02], [-0.25, 0, i * 0.35]); tube(c, Te, [[0, 0, 0], [0, 0.13, 0]], 0.009, { seg: 6, rseg: 6 }); ell(c, Te, [0, 0.14, 0], 0.025); }
  const fan = pivot(rig.body, [0, 0.42, -0.18]);
  const feather = leafGeo(0.82, 0.14, 0.018, { bend: -0.1 });
  const fm = M('#16a34a', { sheen: 0.6, sheenColor: '#a7f3d0', ds: true }), g1 = M('#f5c542', { e: '#f5c542', ei: 0.2 }), g2 = M('#0ea5a5'), g3 = M('#1e3a8a', { cc: 1 });
  const feathers = [];
  for (let i = 0; i < 11; i++) {
    const a = ((i / 10) - 0.5) * 2.4;
    const p = pivot(fan, [0, 0, 0], [0, 0, a]); p.userData.a = a;
    const f = pivot(p, [0, 0, 0], [-0.35, 0, 0]);
    mesh(feather, fm, f, [0, 0, 0]);
    ell(f, g1, [0, 0.68, 0.02], [0.085, 0.1, 0.018]); ell(f, g2, [0, 0.67, 0.03], [0.06, 0.07, 0.018]); ell(f, g3, [0, 0.665, 0.04], [0.035, 0.04, 0.015]);
    feathers.push(p);
  }
  for (const s of [-1, 1]) { const w = wingPivot(rig, rig.body, [s * 0.22, 0.5, -0.02], [0, 0, s * 0.15], s); ell(w, Te, [s * 0.01, -0.09, -0.02], [0.045, 0.13, 0.16]); }
  for (const s of [-1, 1]) {
    const p = pivot(rig.body, [s * 0.1, 0.24, 0.02]); p.userData.ph = s > 0 ? 0 : Math.PI;
    mesh(capsule(0.02, 0.16), M('#9aa0aa'), p, [0, -0.1, 0]); ell(p, M('#9aa0aa'), [0, -0.22, 0.04], [0.05, 0.02, 0.07]); rig.legs.push(p);
  }
  face(rig, hm, { eyeYaw: 0.55, eyePitch: 0.12, eyeSize: 0.05, eyeColor: '#0b3b8c', cheek: '#ff8ab5', cheekYaw: 0.8, cheekSize: 0.03, mouth: false });
  emblem(rig, chest, 0, 0.0, 0.2, 15, '#f5c542', '#123a8f');
  rig.custom = (r, dt, st, t) => {
    const open = st.emote === 'happy' || st.emote === 'dance' ? 1 : 0.55 + Math.sin(t * 0.5) * 0.08;
    r.fanOpen = (r.fanOpen ?? open) + (open - (r.fanOpen ?? open)) * Math.min(1, dt * 4);
    feathers.forEach((p) => { p.rotation.z = p.userData.a * r.fanOpen; });
    fan.rotation.y = Math.sin(t * 2) * 0.04;
  };
  rig.h = 1.3; rig.r = 0.5; rig.labelY = 1.6;
};

// 16 ظ ظَرْف – Briefumschlag mit Siegel
BUILD[16] = (rig) => {
  const P = M('#fff4dd', { sheen: 0.5, r: 0.7 }), Pf = M('#ffe7bf', { sheen: 0.4 });
  const env = pivot(rig.body, [0, 0.55, 0]); rig.head = env;
  box(env, P, [0, 0, 0], [0.74, 0.5, 0.14], 0.05);
  const tri = new THREE.Shape(); tri.moveTo(-0.34, 0.22); tri.lineTo(0.34, 0.22); tri.lineTo(0, -0.06); tri.closePath();
  mesh(shapeGeo(tri, 0.012, { bevel: 0.008, bevelSize: 0.015 }), Pf, env, [0, 0, 0.078]);
  const seal = mesh(cylGeo(32), [M('#c81e3c', { cc: 0.6 }), new THREE.MeshPhysicalMaterial({ map: letterTexture(16, '#e02f4c', '#fff1d0', '#c81e3c'), roughness: 0.4, clearcoat: 0.6 }), M('#c81e3c')], env, [0, -0.04, 0.1], [0.085, 0.03, 0.085], [Math.PI / 2, 0, 0]);
  seal.userData.noOutline = true;
  mesh(new THREE.BoxGeometry(0.1, 0.12, 0.01), M('#5aa9ff'), env, [0.27, 0.15, -0.075]);
  for (const s of [-1, 1]) {
    const w = wingPivot(rig, env, [s * 0.36, 0.05, -0.02], [0, 0, 0], s);
    const ws = new THREE.Shape(); ws.moveTo(0, -0.1); ws.lineTo(s * 0.32, 0.12); ws.lineTo(s * 0.06, 0.12); ws.closePath();
    mesh(shapeGeo(ws, 0.01, { bevel: 0.006, bevelSize: 0.01 }), M('#ffffff', { sheen: 0.4 }), w, [0, 0, 0], undefined, [0.3, 0, 0]);
  }
  rig.eyes = []; rig.happy = [];
  const host = ell(env, P, [0, -0.05, 0.072], [0.3, 0.2, 0.012]); host.visible = false;
  face(rig, host, { eyeYaw: 0.62, eyePitch: -0.1, eyeSize: 0.07, eyeColor: '#3b4bd1', cheek: '#ff9ab0', cheekYaw: 0.86, cheekPitch: -0.15, cheekSize: 0.04, mouthPitch: -0.55, mouthW: 0.05 });
  rig.hover = 0.35; rig.h = 1.1; rig.r = 0.45; rig.labelY = 1.45; rig.flap = 6;
};

// 17 ع عُصْفُور – Spatz
BUILD[17] = (rig) => {
  const Br = M('#b77b4a', { sheen: 0.7, sheenColor: '#ffd9b0' }), Cr = M('#fff1dc', { sheen: 0.5 }), Dk = M('#7d4f2c', { sheen: 0.4 });
  const body = ell(rig.body, Br, [0, 0.33, 0], [0.26, 0.25, 0.27]);
  const belly = ell(rig.body, Cr, [0, 0.29, 0.1], [0.2, 0.19, 0.19]);
  const head = pivot(rig.body, [0, 0.62, 0.05]); rig.head = head;
  const hm = ell(head, Br, [0, 0, 0], 0.22); rig.headMesh = hm;
  ell(head, Dk, [0, 0.08, -0.02], [0.2, 0.15, 0.19]);
  const beak = pivot(head, [0, -0.02, 0.2]);
  cone(beak, M('#ffb02e', { cc: 0.5 }), [0, 0, 0], [0.04, 0.09, 0.035], [Math.PI / 2, 0, 0]); rig.beak = beak;
  for (const s of [-1, 1]) { const w = wingPivot(rig, rig.body, [s * 0.24, 0.38, -0.03], [0, 0, s * 0.2], s); ell(w, Dk, [s * 0.03, -0.06, -0.02], [0.06, 0.15, 0.19]); }
  const tl = tailPivot(rig, rig.body, [0, 0.36, -0.25], [-0.7, 0, 0]);
  for (const a of [-0.3, 0, 0.3]) mesh(leafGeo(0.22, 0.06, 0.015), Dk, tl, [0, 0, 0], undefined, [0, 0, a]);
  for (const s of [-1, 1]) { const p = pivot(rig.body, [s * 0.09, 0.1, 0.03]); p.userData.ph = s > 0 ? 0 : Math.PI; mesh(capsule(0.016, 0.07), M('#ff9f2e'), p, [0, -0.04, 0]); ell(p, M('#ff9f2e'), [0, -0.09, 0.04], [0.045, 0.018, 0.06]); rig.legs.push(p); }
  face(rig, hm, { eyeYaw: 0.45, eyePitch: 0.15, eyeSize: 0.065, eyeColor: '#2a1d10', cheek: '#ff8f8f', cheekYaw: 0.75, cheekSize: 0.04, mouth: false });
  emblem(rig, belly, 0, -0.08, 0.22, 17, '#7d4f2c');
  rig.h = 0.9; rig.r = 0.35; rig.labelY = 1.15;
};

// 18 غ غَزَال – Gazelle
BUILD[18] = (rig) => {
  const T = M('#dfa05c', { sheen: 0.5 }), W = M('#fff6ea', { sheen: 0.4 }), Dk = M('#7a4a24'), Hn = M('#5a3a24', { cc: 0.3 });
  const body = ell(rig.body, T, [0, 0.68, 0], [0.2, 0.19, 0.32]);
  ell(rig.body, W, [0, 0.6, 0.02], [0.16, 0.13, 0.28]);
  for (const s of [-1, 1]) { const g = surfGroup(body, s * Math.PI / 2, -0.2, -0.002); ell(g, Dk, [0, 0, 0], [0.24, 0.025, 0.01], [0, 0, 0]).userData.noOutline = true; }
  tube(rig.body, T, [[0, 0.74, 0.22], [0, 0.92, 0.3], [0, 1.02, 0.33]], [0.075, 0.065, 0.06]);
  const head = pivot(rig.body, [0, 1.08, 0.37]); rig.head = head;
  const hm = ell(head, T, [0, 0, 0.02], [0.13, 0.13, 0.16]); rig.headMesh = hm;
  ell(head, W, [0, -0.05, 0.12], [0.075, 0.06, 0.07]);
  ell(head, DARK(), [0, -0.03, 0.19], [0.025, 0.018, 0.015]);
  for (const s of [-1, 1]) {
    const e = earPivot(rig, head, [s * 0.11, 0.07, -0.04], [0, 0, -s * 0.9], s);
    mesh(leafGeo(0.14, 0.05, 0.02, { cup: 3 }), T, e, [0, 0, 0]);
    tube(head, Hn, [[s * 0.04, 0.1, -0.02], [s * 0.06, 0.25, -0.08], [s * 0.04, 0.36, -0.18], [s * 0.01, 0.38, -0.25]], [0.025, 0.02, 0.014, 0.006], { seg: 30, ridges: [1, 0], rmod: (t) => 1 + 0.18 * Math.max(0, Math.sin(t * 40)) });
  }
  legs4(rig, T, { x: 0.11, z: 0.2, top: 0.6, r: 0.035, paw: DARK(), pawH: 0.035 });
  const tl = tailPivot(rig, rig.body, [0, 0.74, -0.32], [0.6, 0, 0]);
  ell(tl, T, [0, -0.05, 0], [0.03, 0.07, 0.03]); ell(tl, DARK(), [0, -0.11, 0], [0.025, 0.035, 0.025]);
  face(rig, hm, { eyeYaw: 0.55, eyePitch: 0.15, eyeSize: 0.065, eyeColor: '#4a2a10', lashes: true, cheek: '#ff9b86', cheekYaw: 0.75, cheekSize: 0.035, mouthPitch: -0.38, mouthW: 0.04 });
  emblem(rig, body, Math.PI / 2, 0.25, 0.18, 18, '#b8732f');
  emblem(rig, body, -Math.PI / 2, 0.25, 0.18, 18, '#b8732f');
  rig.h = 1.5; rig.r = 0.42; rig.labelY = 1.75; rig.legAmp = 0.5;
};

// 19 ف فِيل – Elefant
BUILD[19] = (rig) => {
  const Gr = M('#9db2d3', { sheen: 0.4, sheenColor: '#e0ecff' }), Pk = M('#ffb3c6'), W = M('#fffaf0', { cc: 0.6 });
  const body = ell(rig.body, Gr, [0, 0.53, -0.04], [0.36, 0.33, 0.42]);
  const head = pivot(rig.body, [0, 0.82, 0.3]); rig.head = head;
  const hm = ell(head, Gr, [0, 0, 0], [0.33, 0.31, 0.29]); rig.headMesh = hm;
  for (const s of [-1, 1]) {
    const e = earPivot(rig, head, [s * 0.27, 0.02, -0.06], [0, s * 0.35, 0], s);
    ell(e, Gr, [s * 0.16, 0, 0], [0.24, 0.27, 0.04]);
    ell(e, Pk, [s * 0.16, -0.01, 0.025], [0.17, 0.2, 0.02]);
  }
  const trunk = pivot(head, [0, -0.1, 0.25]); rig.trunk = trunk;
  tube(trunk, Gr, [[0, 0, 0], [0, -0.14, 0.09], [0, -0.26, 0.14], [0, -0.3, 0.24]], [0.1, 0.075, 0.06, 0.055], { rmod: (t, a) => 1 + 0.06 * Math.max(0, Math.sin(t * 60)) * (Math.cos(a) > 0 ? 1 : 0) });
  for (const s of [-1, 1]) cone(head, W, [s * 0.11, -0.16, 0.2], [0.03, 0.1, 0.03], [1.9, 0, s * 0.3]);
  legs4(rig, Gr, { x: 0.19, z: 0.22, top: 0.38, r: 0.1, paw: W, pawH: 0.03, pawS: [0.11, 0.03, 0.11] });
  const tl = tailPivot(rig, rig.body, [0, 0.55, -0.44], [0.4, 0, 0]);
  tube(tl, Gr, [[0, 0, 0], [0, -0.12, -0.03], [0, -0.2, -0.03]], 0.02); ell(tl, M('#5d6f8f'), [0, -0.22, -0.03], 0.035);
  face(rig, hm, { eyeYaw: 0.4, eyePitch: 0.18, eyeSize: 0.075, eyeColor: '#26386b', cheek: '#ff9fb8', cheekYaw: 0.6, cheekPitch: -0.1, mouthPitch: -0.45, mouthW: 0.06 });
  emblem(rig, body, Math.PI / 2, 0.05, 0.3, 19, '#5d78b0');
  emblem(rig, body, -Math.PI / 2, 0.05, 0.3, 19, '#5d78b0');
  rig.custom = (r, dt, st, t) => { trunk.rotation.x = Math.sin(t * 1.6) * 0.18 - (st.emote === 'happy' ? 0.9 : 0); trunk.rotation.z = Math.sin(t * 1.1) * 0.1; };
  rig.h = 1.3; rig.r = 0.6; rig.labelY = 1.55; rig.legAmp = 0.4; rig.stepRate = 5.5;
};

// 20 ق قِرْد – Affe
BUILD[20] = (rig) => {
  const Br = M('#9b6a45', { sheen: 0.7, sheenColor: '#e8c4a0' }), Pe = M('#f7d2a8', { sheen: 0.4 });
  const { hm, head, belly } = chibi(rig, { mat: Br, by: 0.38, bR: [0.25, 0.28, 0.23], belly: '#f7d2a8', hy: 0.82, hR: [0.32, 0.3, 0.29] });
  const fp = ell(head, Pe, [0, -0.08, 0.14], [0.22, 0.16, 0.18]);
  const patches = [-1, 1].map((sg) => ell(head, Pe, [sg * 0.085, 0.05, 0.15], [0.115, 0.12, 0.15]));
  patches.forEach((pm, i) => face(rig, pm, { side: i ? 1 : -1, eyeYaw: 0.18, eyePitch: 0.05, eyeSize: 0.072, eyeColor: '#4a2a10', mouth: false }));
  for (const s of [-1, 1]) { const e = earPivot(rig, head, [s * 0.31, 0.02, -0.02], [0, 0, 0], s); ell(e, Br, [0, 0, 0], [0.11, 0.11, 0.05]); ell(e, Pe, [s * 0.01, 0, 0.025], [0.07, 0.07, 0.02]); }
  for (const s of [-1, 1]) {
    const a = pivot(rig.body, [s * 0.23, 0.52, 0.02], [0, 0, s * 0.35]); a.userData.side = s; a.userData.base = a.rotation.z;
    mesh(capsule(0.05, 0.22), Br, a, [0, -0.14, 0]); ell(a, Pe, [0, -0.29, 0], 0.06); rig.arms.push(a);
  }
  feet(rig, Br, { x: 0.13, s: [0.09, 0.06, 0.13] });
  const tl = tailPivot(rig, rig.body, [0, 0.25, -0.22]);
  const pts = []; for (let i = 0; i <= 20; i++) { const t = i / 20; const a = t * Math.PI * 1.8; pts.push([0, -0.05 + t * 0.55 + (t > 0.7 ? Math.sin((t - 0.7) * 12) * 0.05 : 0), -0.1 - t * 0.2 - (t > 0.7 ? (1 - Math.cos((t - 0.7) * 10)) * 0.08 : 0)]); }
  tube(tl, Br, pts, [0.045, 0.035, 0.025]);
  face(rig, fp, { eyes: false, cheek: '#ff9b8f', cheekYaw: 0.7, cheekPitch: 0.2, cheekSize: 0.04, mouthPitch: -0.05, mouthW: 0.07 });
  emblem(rig, belly, 0, -0.05, 0.24, 20, '#9b6a45');
  rig.h = 1.25; rig.r = 0.42; rig.labelY = 1.55;
};

// 21 ك كَنْغَر – Känguru mit Baby im Beutel
BUILD[21] = (rig) => {
  const O = M('#d9874a', { sheen: 0.6, sheenColor: '#ffd8b0' }), Cr = M('#ffe7cc', { sheen: 0.4 });
  const body = ell(rig.body, O, [0, 0.42, 0], [0.29, 0.37, 0.26]);
  const pouch = ell(rig.body, Cr, [0, 0.33, 0.14], [0.21, 0.21, 0.14]);
  const head = pivot(rig.body, [0, 0.9, 0.06]); rig.head = head;
  const hm = ell(head, O, [0, 0, 0], [0.22, 0.21, 0.22]); rig.headMesh = hm;
  ell(head, Cr, [0, -0.06, 0.16], [0.12, 0.09, 0.12]);
  ell(head, DARK(), [0, -0.03, 0.27], [0.03, 0.022, 0.02]);
  for (const s of [-1, 1]) { const e = earPivot(rig, head, [s * 0.11, 0.17, -0.03], [0, 0, -s * 0.25], s); ell(e, O, [0, 0.12, 0], [0.065, 0.15, 0.035]); ell(e, M('#ffb3a0'), [0, 0.12, 0.022], [0.04, 0.11, 0.015]); }
  // Baby
  const joey = pivot(rig.body, [0, 0.47, 0.2]);
  const jm = ell(joey, O, [0, 0, 0], [0.1, 0.095, 0.1]);
  for (const s of [-1, 1]) ell(joey, O, [s * 0.05, 0.09, -0.01], [0.03, 0.06, 0.02], [0, 0, -s * 0.3]);
  face({ eyes: [], happy: [] }, jm, { eyeYaw: 0.35, eyePitch: 0.12, eyeSize: 0.035, eyeColor: '#3a2010', mouth: false, cheek: '#ff9f8f', cheekSize: 0.02 });
  for (const s of [-1, 1]) { const p = pivot(rig.body, [s * 0.15, 0.1, 0.02]); p.userData.ph = 0; ell(p, O, [0, -0.04, 0.1], [0.09, 0.06, 0.22]); rig.legs.push(p); }
  arms(rig, O, { x: 0.22, y: 0.6, z: 0.12, s: [0.045, 0.1, 0.045], rz: 0.25 });
  const tl = tailPivot(rig, rig.body, [0, 0.22, -0.2]);
  tube(tl, O, [[0, 0, 0], [0, -0.1, -0.2], [0, -0.16, -0.42]], [0.11, 0.07, 0.035]);
  face(rig, hm, { eyeYaw: 0.4, eyePitch: 0.18, eyeSize: 0.07, eyeColor: '#4a2a10', cheek: '#ff9b86', cheekYaw: 0.72, cheekSize: 0.04, mouthPitch: -0.38, mouthW: 0.045, mouthStyle: 'w' });
  emblem(rig, pouch, 0, -0.25, 0.2, 21, '#b8622a');
  rig.custom = (r, dt, st, t) => { joey.rotation.y = Math.sin(t * 1.3) * 0.4; joey.position.y = 0.47 + Math.max(0, Math.sin(t * 0.9)) * 0.03; };
  rig.h = 1.25; rig.r = 0.42; rig.labelY = 1.55;
};

// 22 ل لَيْمُون – Zitrone
BUILD[22] = (rig) => {
  const bump = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#888'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 700; i++) { g.fillStyle = Math.random() < 0.5 ? '#6a6a6a' : '#a0a0a0'; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 1.6, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; })();
  const Y = M('#ffe03b', { cc: 0.5, r: 0.45, bump, bumpScale: 1.2 });
  const body = ell(rig.body, Y, [0, 0.5, 0], [0.33, 0.41, 0.32]);
  rig.head = rig.body; rig.headMesh = body;
  ell(rig.body, Y, [0, 0.92, 0], [0.07, 0.06, 0.07]);
  ell(rig.body, Y, [0, 0.08, 0], [0.06, 0.05, 0.06]);
  const lf = pivot(rig.body, [0.02, 0.96, 0]); lf.userData.side = 1; lf.userData.rz = -0.9; lf.userData.rx = 0; lf.rotation.z = -0.9;
  mesh(leafGeo(0.26, 0.09, 0.016, { bend: 0.05 }), M('#3fb84a', { sheen: 0.3 }), lf, [0, 0, 0]);
  rig.ears.push(lf);
  feet(rig, M('#e8c21c'), { x: 0.12, s: [0.08, 0.05, 0.11] });
  arms(rig, Y, { x: 0.31, y: 0.48, s: [0.05, 0.08, 0.05] });
  face(rig, body, { eyeYaw: 0.3, eyePitch: 0.14, eyeSize: 0.09, eyeColor: '#6b5a00', cheek: '#ff9a6b', cheekYaw: 0.55, mouthPitch: -0.05, mouthW: 0.06, mouthStyle: 'o' });
  emblem(rig, body, 0, -0.42, 0.22, 22, '#e0a800');
  rig.h = 1.05; rig.r = 0.4; rig.labelY = 1.35;
};

// 23 م مَوْز – Banane
BUILD[23] = (rig) => {
  const Y = M('#ffe04d', { cc: 0.4, r: 0.4 }), Yd = M('#f2c53a', { cc: 0.3, r: 0.45, ds: true }), Br = M('#7a5326'), In = M('#fff6cf', { sheen: 0.3 });
  const pts = [[0, 0.12, 0.08], [0, 0.36, -0.05], [0, 0.62, -0.07], [0, 0.84, 0.0]];
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
  tube(rig.body, Y, curve, [0.09, 0.23, 0.22, 0.15], { rseg: 9, seg: 40 });
  ell(rig.body, Br, [0, 0.07, 0.1], [0.06, 0.05, 0.06]);
  ell(rig.body, In, [0, 0.9, 0.01], [0.12, 0.13, 0.12]);
  const peel = [];
  for (const a of [Math.PI / 2 + 0.2, -Math.PI / 2 - 0.2, Math.PI]) {
    const p = pivot(rig.body, [Math.sin(a) * 0.1, 0.8, Math.cos(a) * 0.1], [0, a, 0]);
    mesh(leafGeo(0.3, 0.12, 0.02, { bend: 0.1 }), Yd, p, [0, 0, 0], undefined, [2.25, 0, 0]);
    peel.push(p);
  }
  const host = ell(rig.body, Y, [0, 0.56, -0.07], [0.21, 0.21, 0.205]); host.visible = false;
  rig.head = rig.body; rig.headMesh = host;
  face(rig, host, { eyeYaw: 0.36, eyePitch: 0.2, eyeSize: 0.072, eyeColor: '#6b4a00', cheek: '#ff9a6b', cheekYaw: 0.68, cheekSize: 0.04, mouthPitch: -0.12, mouthW: 0.055 });
  for (const s of [-1, 1]) { const a = pivot(rig.body, [s * 0.2, 0.48, -0.04], [0, 0, s * 0.5]); a.userData.side = s; a.userData.base = a.rotation.z; ell(a, Yd, [0, -0.07, 0], [0.045, 0.09, 0.045]); rig.arms.push(a); }
  for (const s of [-1, 1]) { const p = pivot(rig.body, [s * 0.09, 0.12, 0.02]); p.userData.ph = s > 0 ? 0 : Math.PI; ell(p, Br, [0, -0.07, 0.04], [0.06, 0.04, 0.08]); rig.legs.push(p); }
  rig.custom = (r, dt, st, t) => { peel.forEach((p, i) => { p.rotation.x = Math.sin(t * 2 + i) * 0.06; }); };
  const bm = new THREE.Mesh(new THREE.CircleGeometry(0.085, 32), new THREE.MeshPhysicalMaterial({ map: letterTexture(23, '#c99a00', '#ffffff'), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -4 }));
  bm.position.set(0, 0.3, 0.175); bm.rotation.x = -0.45; bm.userData.noOutline = true; rig.body.add(bm);
  rig.h = 1.1; rig.r = 0.35; rig.labelY = 1.4;
};

// 24 ن نَجْمَة – Stern
BUILD[24] = (rig) => {
  const st = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.19 : 0.42; const x = Math.cos(a) * r, y = Math.sin(a) * r; if (!i) st.moveTo(x, y); else st.lineTo(x, y); }
  st.closePath();
  const geo = new THREE.ExtrudeGeometry(st, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 8, curveSegments: 4 });
  geo.translate(0, 0, -0.04); geo.computeVertexNormals();
  const Y = M('#ffd43b', { e: '#ffb300', ei: 0.5, cc: 0.8, r: 0.3, rim: 0.5 });
  const star = pivot(rig.body, [0, 0.62, 0]); rig.head = star;
  mesh(geo, Y, star, [0, 0, 0]);
  const host = ell(star, Y, [0, 0.02, 0.135], [0.2, 0.2, 0.012]); host.visible = false;
  rig.headMesh = host;
  face(rig, host, { eyeYaw: 0.45, eyePitch: 0.2, eyeSize: 0.075, eyeColor: '#b35a00', cheek: '#ff7a7a', cheekYaw: 0.9, cheekPitch: -0.2, cheekSize: 0.04, mouthPitch: -0.45, mouthW: 0.05 });
  const bm = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshPhysicalMaterial({ map: letterTexture(24, '#ff9f00', '#ffffff'), transparent: true, roughness: 0.4 }));
  bm.position.set(0, 0, -0.105); bm.rotation.y = Math.PI; bm.userData.noOutline = true; star.add(bm);
  rig.custom = (r, dt, s, t) => { star.rotation.y = Math.sin(t * 0.8) * 0.5 + (s.emote === 'dance' ? t * 4 : 0); star.rotation.z = Math.sin(t * 1.2) * 0.12; };
  rig.hover = 0.35; rig.h = 1.3; rig.r = 0.45; rig.labelY = 1.65;
};

// 25 ه هِلَال – Mondsichel mit Schlafmütze
BUILD[25] = (rig) => {
  const Y = M('#fff1a1', { e: '#ffd84d', ei: 0.45, r: 0.35, cc: 0.5, rim: 0.5 });
  const moon = pivot(rig.body, [0, 0.62, 0]); rig.head = moon;
  const arc = new THREE.Curve();
  arc.getPoint = (t, tg = new THREE.Vector3()) => { const a = 0.75 + t * (Math.PI * 2 - 1.5); return tg.set(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0); };
  mesh(tubeGeo(arc, (t) => 0.025 + 0.17 * Math.pow(Math.sin(t * Math.PI), 1.3), { seg: 60, rseg: 20 }), Y, moon, [0, 0, 0], undefined, [0, 0, 0]);
  const host = ell(moon, Y, [-0.3, 0, 0], [0.16, 0.18, 0.205]); host.visible = false;
  rig.headMesh = host;
  face(rig, host, { eyeYaw: 0.45, eyePitch: 0.15, eyeSize: 0.055, eyeColor: '#7a5a00', lids: '#fff1a1', cheek: '#ff9a8a', cheekYaw: 0.8, cheekSize: 0.035, mouthPitch: -0.25, mouthW: 0.04 });
  const cap = pivot(moon, [0.2, 0.22, 0], [0, 0, -0.6]);
  const capM = M('#4f6bed', { sheen: 0.8, sheenColor: '#b9c6ff' });
  mesh(torusGeo(0.35), M('#ffffff', { sheen: 1 }), cap, [0, 0, 0], [0.11, 0.11, 0.11], [Math.PI / 2, 0, 0]);
  tube(cap, capM, [[0, 0, 0], [0.02, 0.15, 0], [0.12, 0.25, 0], [0.22, 0.2, 0]], [0.1, 0.07, 0.04, 0.02]);
  ell(cap, M('#ffffff', { sheen: 1 }), [0.23, 0.19, 0], 0.045);
  const bm = new THREE.Mesh(new THREE.CircleGeometry(0.09, 32), new THREE.MeshPhysicalMaterial({ map: letterTexture(25, '#4f6bed', '#ffffff'), transparent: true, roughness: 0.4 }));
  bm.position.set(-0.3, 0.0, -0.19); bm.rotation.y = Math.PI; bm.userData.noOutline = true; moon.add(bm);
  rig.custom = (r, dt, s, t) => { moon.rotation.z = Math.sin(t * 0.9) * 0.18; moon.rotation.y = 0.35 + Math.sin(t * 0.5) * 0.25; };
  rig.hover = 0.35; rig.h = 1.25; rig.r = 0.42; rig.labelY = 1.6;
};

// 26 و وَطْوَاط – Fledermaus
BUILD[26] = (rig) => {
  const P = M('#7b5ae0', { sheen: 0.7, sheenColor: '#d6c8ff' }), Lv = M('#cdbbff', { sheen: 0.4 }), Wm = M('#5b3db8', { ds: true, sheen: 0.3 });
  const { hm, head, belly } = chibi(rig, { mat: P, by: 0.38, bR: [0.25, 0.26, 0.23], belly: '#cdbbff', hy: 0.72, hR: [0.28, 0.26, 0.26] });
  for (const s of [-1, 1]) { const e = earPivot(rig, head, [s * 0.14, 0.17, -0.02], [0, 0, -s * 0.28], s); cone(e, P, [0, 0, 0], [0.1, 0.24, 0.05]); cone(e, M('#ff9fc4'), [0, 0.02, 0.025], [0.06, 0.17, 0.02]); }
  for (const s of [-1, 1]) cone(head, WHITE(), [s * 0.035, -0.12, 0.24], [0.017, 0.045, 0.017], [Math.PI, 0, 0]);
  const ws = new THREE.Shape();
  ws.moveTo(0, 0.05); ws.quadraticCurveTo(0.25, 0.2, 0.5, 0.12); ws.quadraticCurveTo(0.45, 0.0, 0.42, -0.1); ws.quadraticCurveTo(0.35, -0.02, 0.28, -0.12); ws.quadraticCurveTo(0.22, -0.03, 0.14, -0.12); ws.quadraticCurveTo(0.08, -0.02, 0, -0.06); ws.closePath();
  const wg = shapeGeo(ws, 0.012, { bevel: 0.006, bevelSize: 0.008 });
  for (const s of [-1, 1]) { const w = wingPivot(rig, rig.body, [s * 0.2, 0.46, -0.06], [0, 0, 0], s); mesh(wg, Wm, w, [0, 0, 0], [s, 1, 1], [0, 0, 0]); }
  feet(rig, P, { x: 0.1, s: [0.06, 0.04, 0.08] });
  face(rig, hm, { eyeYaw: 0.36, eyePitch: 0.1, eyeSize: 0.085, eyeColor: '#d6336c', cheek: '#ff8fc0', cheekYaw: 0.65, mouthPitch: -0.27, mouthW: 0.06 });
  emblem(rig, belly, 0, -0.05, 0.22, 26, '#5b3db8');
  rig.hover = 0.5; rig.h = 1.1; rig.r = 0.4; rig.labelY = 1.75; rig.flap = 14;
};

// 27 ي يَرَاعَة – Glühwürmchen
BUILD[27] = (rig) => {
  const N = M('#2d3e78', { sheen: 0.5, sheenColor: '#9fb4ff', cc: 0.4 }), Gl = M('#e4ff5c', { e: '#d4ff3a', ei: 1.4, unique: true, rim: 0.6 });
  ell(rig.body, N, [0, 0.5, 0.02], [0.17, 0.16, 0.18]);
  const abd = ell(rig.body, Gl, [0, 0.43, -0.24], [0.2, 0.19, 0.26]);
  for (let i = 0; i < 2; i++) mesh(torusGeo(0.12), N, rig.body, [0, 0.43, -0.13 - i * 0.12], [0.2 - i * 0.02, 0.19 - i * 0.02, 0.2], [0, 0, 0]);
  const head = pivot(rig.body, [0, 0.6, 0.2]); rig.head = head;
  const hm = ell(head, N, [0, 0, 0], [0.2, 0.19, 0.18]); rig.headMesh = hm;
  for (const s of [-1, 1]) { const e = earPivot(rig, head, [s * 0.07, 0.16, 0.02], [0.3, 0, -s * 0.3], s); tube(e, N, [[0, 0, 0], [0, 0.12, 0.03], [s * 0.05, 0.2, 0.06]], 0.012, { seg: 10 }); ell(e, Gl, [s * 0.05, 0.21, 0.06], 0.03); }
  const wm = M('#e8f6ff', { op: 0.42, ds: true, r: 0.1, e: '#ffffff', ei: 0.25 });
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const w = wingPivot(rig, rig.body, [s * 0.06, 0.64, -0.02 - k * 0.08], [0, 0, 0], s);
    const m = mesh(leafGeo(0.36 - k * 0.06, 0.12, 0.006), wm, w, [0, 0, 0], undefined, [-1.3 - k * 0.3, 0, s * (0.5 + k * 0.4)]); m.userData.noOutline = true;
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const p = pivot(rig.body, [s * 0.12, 0.4, 0.08 - i * 0.08], [0, 0, s * 0.9]); mesh(capsule(0.015, 0.1), N, p, [0, -0.06, 0]); }
  face(rig, hm, { eyeYaw: 0.4, eyePitch: 0.1, eyeSize: 0.08, eyeColor: '#2ab0ff', cheek: '#ff8fb0', cheekYaw: 0.7, cheekSize: 0.04, mouthPitch: -0.25, mouthW: 0.05 });
  emblem(rig, abd, Math.PI / 2, 0.2, 0.2, 27, '#2d3e78', '#e4ff5c');
  emblem(rig, abd, -Math.PI / 2, 0.2, 0.2, 27, '#2d3e78', '#e4ff5c');
  rig.custom = (r, dt, s, t) => { Gl.emissiveIntensity = 1.0 + Math.sin(t * 3) * 0.6; };
  rig.hover = 0.55; rig.h = 0.9; rig.r = 0.35; rig.labelY = 1.75; rig.flap = 34;
};

// ---------- öffentlich ----------
export function buildCreature(idx, opts = {}) {
  const rig = newRig(idx);
  BUILD[idx](rig);
  if (opts.outline !== false) addOutlines(rig.root, '#2a2040', 0.012 * (rig.h > 1.4 ? 1.1 : 1));
  rig.root.traverse((o) => { if (o.isMesh) { o.userData.rig = rig; } });
  return rig;
}

const lerp = (a, b, k) => a + (b - a) * k;
// st: { moving, speed, emote, flying }
export function animate(rig, dt, st) {
  const t = (rig.t += dt);
  const em = st.emote || '';
  rig.emoteT = em === rig.lastEm ? rig.emoteT + dt : 0; rig.lastEm = em;
  rig.mv = lerp(rig.mv, st.moving ? 1 : 0, Math.min(1, dt * 8));
  const k = rig.mv;
  rig.phase += dt * (rig.stepRate ?? 8) * (0.4 + 0.6 * k);
  const ph = rig.phase;
  let y = 0, sq = 1, rz = 0, rx = 0;
  const move = rig.move;
  if (move === 'walk') { y = Math.abs(Math.sin(ph)) * 0.035 * k; rz = Math.sin(ph) * 0.03 * k; }
  else if (move === 'waddle') { rz = Math.sin(ph) * 0.14 * k; y = Math.abs(Math.sin(ph)) * 0.025 * k; }
  else if (move === 'crawl') { y = Math.abs(Math.sin(ph * 2)) * 0.012 * k; }
  else if (move === 'hop') {
    const hp = (ph * 0.16) % 1, s = Math.sin(hp * Math.PI);
    y = s * 0.28 * k; sq = 1 + (0.1 * s - 0.14 * Math.pow(1 - s, 10)) * k; rx = -0.15 * s * k;
  }
  const hov = rig.hover || 0;
  if (move === 'fly' || move === 'float' || hov) y += hov + Math.sin(t * (move === 'fly' ? 2.6 : 1.6) + rig.seed) * (move === 'fly' ? 0.09 : 0.06);
  if (move === 'float') rz += Math.sin(t * 1.1 + rig.seed) * 0.06;
  // Gefühle
  let happy = false, open = false, eyeS = 1;
  if (em === 'happy' || em === 'dance') { happy = true; open = true; y += Math.abs(Math.sin(t * 8)) * 0.16; sq *= 1 + Math.sin(t * 16) * 0.04; }
  if (em === 'surprise') { const a = Math.min(1, rig.emoteT * 4); y += Math.sin(Math.min(1, rig.emoteT * 2.5) * Math.PI) * 0.25; eyeS = 1 + 0.3 * a; open = true; }
  if (em === 'talk') open = Math.sin(t * 22) > 0;
  if (em === 'no') { if (rig.head) rig.head.rotation.y = Math.sin(t * 16) * 0.35; }
  if (em === 'sleep') { eyeS = 0.1; y *= 0.3; sq *= 1 + Math.sin(t * 1.5) * 0.03; }
  if (em === 'dance') rig.body.rotation.y += dt * 7; else rig.body.rotation.y = lerp(rig.body.rotation.y % (Math.PI * 2), 0, Math.min(1, dt * 6));
  if (em === 'caught') { sq = 1; }
  // Atmen
  sq *= 1 + Math.sin(t * 2.2 + rig.seed) * 0.018 * (1 - k * 0.5);
  rig.body.position.y = y;
  rig.body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
  rig.body.rotation.z = rz; rig.body.rotation.x = rx;
  // Beine
  const amp = rig.legAmp;
  for (const l of rig.legs) {
    if (move === 'hop') l.rotation.x = lerp(l.rotation.x, -0.45 * Math.sin(((ph * 0.16) % 1) * Math.PI) * k, Math.min(1, dt * 12));
    else l.rotation.x = Math.sin(ph + (l.userData.ph || 0)) * amp * k;
  }
  // Arme
  for (const a of rig.arms) {
    const s = a.userData.side || 1, base = a.userData.base || 0;
    const target = happy ? base + s * 1.6 + Math.sin(t * 12) * 0.25 * s : base + Math.sin(ph + (s > 0 ? 0 : Math.PI)) * 0.25 * k + Math.sin(t * 2 + s) * 0.05;
    a.rotation.z = lerp(a.rotation.z, target, Math.min(1, dt * 10));
  }
  // Flügel
  const flying = move === 'fly' || st.flying || (hov > 0 && rig.wings.length);
  for (const w of rig.wings) {
    const s = w.userData.side || 1;
    const f = flying || happy ? Math.sin(t * rig.flap) * 0.7 : Math.sin(t * 2) * 0.06;
    w.rotation.z = (w.userData.rz || 0) + f * s;
  }
  // Ohren, Schwanz, Kopf
  for (const e of rig.ears) { const s = e.userData.side || 1; e.rotation.z = (e.userData.rz || 0) + Math.sin(t * 3 + s) * 0.05 + (Math.sin(t * 0.7 + rig.seed) > 0.95 ? Math.sin(t * 30) * 0.12 : 0); }
  for (const tl of rig.tails) tl.rotation.y = (tl.userData.ry || 0) + Math.sin(t * (happy ? 12 : 3)) * (happy ? 0.45 : 0.22);
  if (rig.head && rig.head !== rig.body && em !== 'no') {
    const look = st.lookY ?? Math.sin(t * 0.6 + rig.seed) * 0.28 * (1 - k * 0.6);
    rig.head.rotation.y = lerp(rig.head.rotation.y, look, Math.min(1, dt * 5));
    rig.head.rotation.z = Math.sin(t * 0.9 + rig.seed) * 0.05;
  }
  if (rig.beak) rig.beak.rotation.x = open ? 0.35 : 0;
  // Augen: Blinzeln, Gesichtsausdruck
  rig.blinkT -= dt;
  if (rig.blinkT < 0) { rig.blinkT = 1.8 + Math.random() * 3; rig.blinkD = 0.13; }
  if (rig.blinkD > 0) { rig.blinkD -= dt; eyeS = Math.min(eyeS, 0.12); }
  for (const e of rig.eyes) { e.visible = !happy; e.scale.y = lerp(e.scale.y, eyeS, Math.min(1, dt * 25)); }
  for (const h of rig.happy) h.visible = happy;
  if (rig.mouth && !rig.mouthAlwaysOpen) { rig.mouth.open.visible = open; rig.mouth.closed.visible = !open; }
  if (rig.custom) rig.custom(rig, dt, st, t, k);
}
