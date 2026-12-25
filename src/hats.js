// Hüte für die Spielfigur: im Sternenladen mit ⭐ freischaltbar. Alles aus Grundformen gebaut.
import * as THREE from 'three';
import { M, mesh, ell, pivot, addOutlines } from './models.js';
import { disposeTree } from './util.js';

export const HATS = [
  { id: 'party', price: 15, icon: '🥳', de: 'Partyhut', en: 'Party hat' },
  { id: 'flowers', price: 25, icon: '🌸', de: 'Blumenkranz', en: 'Flower crown' },
  { id: 'bunny', price: 40, icon: '🐰', de: 'Hasenohren', en: 'Bunny ears' },
  { id: 'wizard', price: 60, icon: '🧙', de: 'Zauberhut', en: 'Wizard hat' },
  { id: 'crown', price: 90, icon: '👑', de: 'Krone', en: 'Crown' },
  { id: 'halo', price: 120, icon: '✨', de: 'Sternenkranz', en: 'Star ring' },
];

function starShape(r) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r * 0.45 : r; i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  return new THREE.ExtrudeGeometry(s, { depth: r * 0.3, bevelEnabled: false });
}

function build(id) {
  const g = new THREE.Group();
  const gold = M('#ffd23f', { r: 0.3, e: '#ffb000', ei: 0.25 });
  if (id === 'party') {
    mesh(new THREE.ConeGeometry(0.14, 0.32, 24), M('#ff5a9a', { r: 0.5 }), g, [0, 0.14, 0]);
    for (const [y, r] of [[0.05, 0.12], [0.16, 0.07]]) mesh(new THREE.TorusGeometry(r, 0.017, 8, 24), gold, g, [0, y, 0], 1, [Math.PI / 2, 0, 0]);
    ell(g, M('#ffffff', { r: 0.8 }), [0, 0.32, 0], [0.05, 0.05, 0.05]);
  } else if (id === 'flowers') {
    const cols = ['#ff6f9f', '#ffffff', '#ffd23a', '#b38bff', '#ff8a3d'];
    mesh(new THREE.TorusGeometry(0.21, 0.022, 8, 40), M('#4fb552', { r: 0.8 }), g, [0, 0, 0], 1, [Math.PI / 2, 0, 0]);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, x = Math.sin(a) * 0.21, z = Math.cos(a) * 0.21; ell(g, M(cols[k % 5], { r: 0.6 }), [x, 0.02, z], [0.055, 0.042, 0.055]); ell(g, gold, [x * 1.04, 0.055, z * 1.04], [0.018, 0.018, 0.018]); }
  } else if (id === 'bunny') {
    for (const s of [-1, 1]) { const p = pivot(g, [s * 0.11, 0, 0], [0, 0, s * -0.22]); ell(p, M('#ffffff', { r: 0.8 }), [0, 0.2, 0], [0.068, 0.22, 0.045]); ell(p, M('#ff9ab8', { r: 0.8 }), [0, 0.2, 0.033], [0.035, 0.16, 0.018]); }
  } else if (id === 'wizard') {
    const blue = M('#4b3fc4', { r: 0.6, sheen: 0.5 });
    mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.025, 32), blue, g, [0, 0.01, 0]);
    mesh(new THREE.ConeGeometry(0.17, 0.42, 24), blue, g, [0, 0.22, 0]);
    mesh(starShape(0.055), gold, g, [0, 0.14, 0.12], 1, [-0.35, 0, 0]);
  } else if (id === 'crown') {
    mesh(new THREE.CylinderGeometry(0.17, 0.155, 0.08, 32, 1, true), M('#ffd23f', { r: 0.3, e: '#ffb000', ei: 0.25, ds: true }), g, [0, 0.04, 0]);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, x = Math.sin(a) * 0.165, z = Math.cos(a) * 0.165; mesh(new THREE.ConeGeometry(0.045, 0.1, 8), gold, g, [x, 0.12, z]); ell(g, M(['#ff4d6d', '#3f9dff', '#4cd07d'][k % 3], { r: 0.2, cc: 1 }), [x, 0.04, z], [0.025, 0.025, 0.025]); }
  } else if (id === 'halo') {
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; mesh(starShape(0.065), M(k % 2 ? '#7ff0ff' : '#ffe35c', { r: 0.3, e: k % 2 ? '#3fd0ff' : '#ffb000', ei: 0.6 }), g, [Math.sin(a) * 0.3, 0.08 + (k % 2) * 0.04, Math.cos(a) * 0.3], 1, [0, a, 0]); }
  }
  addOutlines(g, '#2a2040', 0.009);
  return g;
}

// Hut aufsetzen oder (id = '') abnehmen
export function wearHat(rig, id) {
  if (rig.hat) { rig.head.remove(rig.hat); disposeTree(rig.hat); rig.hat = null; }
  if (!id || !HATS.some((h) => h.id === id)) return;
  rig.hat = build(id); rig.hat.position.set(0, 0.43, -0.01); rig.hat.rotation.x = -0.08;
  // Mütze (Junge) und Kopftuch tragen etwas höher auf
  if (rig.kind !== 1) rig.hat.position.y += 0.03;
  rig.head.add(rig.hat);
}
