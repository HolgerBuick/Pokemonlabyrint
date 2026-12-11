// Spielfigur: drei Kinder zur Auswahl, Laufen per Tippen, Wege über Brücken
import * as THREE from 'three';
import { M, mesh, ell, pivot, face, addOutlines, tubeGeo, RoundedBoxGeometry } from './models.js';
import { ISL, BRIDGES, nearestIsland, groundH, walkable, pushOut, bridgeAt } from './world.js';
import { clamp, lerp } from './util.js';

export const AVATARS = [
  { id: 'boy', skin: '#f2c09b', hair: '#4a2c1d', shirt: '#3d8bff', pants: '#2f3f73', shoes: '#ff5a5a', acc: '#ff4d4d' },
  { id: 'girl', skin: '#f6cfae', hair: '#6b3b22', shirt: '#ff6fa8', pants: '#7a4fd6', shoes: '#ffd23a', acc: '#ffd23a' },
  { id: 'hijab', skin: '#e9b48e', hair: '#2b1d18', shirt: '#2ec4a6', pants: '#3a5a8c', shoes: '#ff8a3d', acc: '#b277ff' },
];

function capsule(r, len) { return new THREE.CapsuleGeometry(r, len, 6, 14); }

export function buildAvatar(kind = 0) {
  const A = AVATARS[kind] || AVATARS[0];
  const root = new THREE.Group(); root.name = 'player';
  const body = pivot(root);
  const rig = { root, body, legs: [], arms: [], eyes: [], happy: [], mouth: null, t: 0, phase: 0, mv: 0, blinkT: 2, blinkD: 0, kind, emote: '', emoteT: 0 };
  const skin = M(A.skin, { r: 0.6, sheen: 0.3, sheenColor: '#ffd9c7' });
  const shirt = M(A.shirt, { r: 0.7, sheen: 0.5, sheenColor: '#ffffff' });
  const pants = M(A.pants, { r: 0.75, sheen: 0.4 });
  const shoes = M(A.shoes, { r: 0.45, cc: 0.4 });
  const hairM = M(A.hair, { r: 0.55, sheen: 0.6, sheenColor: '#c08a6a' });
  const white = M('#ffffff', { r: 0.5 });
  // Beine
  for (const s of [-1, 1]) {
    const p = pivot(body, [s * 0.1, 0.44, 0]); p.userData.side = s;
    mesh(capsule(0.075, 0.2), pants, p, [0, -0.17, 0]);
    ell(p, shoes, [0, -0.38, 0.045], [0.095, 0.07, 0.14]);
    ell(p, white, [0, -0.43, 0.045], [0.1, 0.02, 0.145]);
    rig.legs.push(p);
  }
  // Rumpf
  const torso = pivot(body, [0, 0.47, 0]); rig.torso = torso;
  if (A.id === 'girl') {
    // Kleid
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.27, 0.3, 24, 1, false), shirt); sk.position.set(0, 0.12, 0); sk.castShadow = true; torso.add(sk);
    ell(torso, shirt, [0, 0.27, 0], [0.17, 0.16, 0.14]);
    ell(torso, white, [0, 0.36, 0.04], [0.11, 0.035, 0.09]);
  } else if (A.id === 'hijab') {
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 0.36, 24, 1, false), shirt); sk.position.set(0, 0.1, 0); sk.castShadow = true; torso.add(sk);
    ell(torso, shirt, [0, 0.27, 0], [0.18, 0.17, 0.15]);
  } else {
    ell(torso, pants, [0, 0.03, 0], [0.17, 0.1, 0.14]);
    ell(torso, shirt, [0, 0.2, 0], [0.19, 0.21, 0.155]);
    // Streifen
    ell(torso, white, [0, 0.2, 0.005], [0.193, 0.035, 0.157]);
  }
  // Rucksack
  const bp = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.26, 0.12, 3, 0.05), M('#ffc93c', { r: 0.6 }));
  bp.position.set(0, 0.25, -0.17); bp.castShadow = true; torso.add(bp);
  const flap = new THREE.Mesh(new RoundedBoxGeometry(0.25, 0.12, 0.13, 3, 0.05), M('#ff9f1c', { r: 0.6 })); flap.position.set(0, 0.33, -0.175); torso.add(flap);
  // Arme
  for (const s of [-1, 1]) {
    const p = pivot(torso, [s * 0.2, 0.34, 0], [0, 0, s * 0.18]); p.userData.side = s;
    ell(p, shirt, [0, -0.04, 0], [0.07, 0.075, 0.07]);
    mesh(capsule(0.05, 0.14), A.id === 'hijab' ? shirt : skin, p, [0, -0.15, 0]);
    ell(p, skin, [0, -0.27, 0.0], [0.058, 0.058, 0.058]);
    rig.arms.push(p);
  }
  // Kopf
  const head = pivot(torso, [0, 0.47, 0.0]); rig.head = head;
  const hm = ell(head, skin, [0, 0.17, 0], [0.27, 0.25, 0.25]);
  // Ohren
  if (A.id !== 'hijab') for (const s of [-1, 1]) ell(head, skin, [s * 0.255, 0.15, -0.01], [0.05, 0.065, 0.04]);
  face(rig, hm, { eyeYaw: 0.33, eyePitch: 0.05, eyeSize: 0.075, eyeStyle: 'dot', eyeColor: '#3a2a20', mouthPitch: -0.28, mouthW: 0.045, cheek: '#ff9a9a', cheekYaw: 0.55, cheekPitch: -0.17, cheekSize: 0.045, lashes: A.id !== 'boy' });
  // Haare / Mütze / Kopftuch
  if (A.id === 'boy') {
    ell(head, hairM, [0, 0.17, -0.04], [0.28, 0.22, 0.26]);
    for (const s2 of [-1, 1]) ell(head, hairM, [s2 * 0.2, 0.2, 0.1], [0.08, 0.1, 0.08]);
    const cap = M(A.acc, { r: 0.6 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.29, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), cap); dome.position.set(0, 0.24, -0.01); dome.scale.set(1.03, 0.85, 1.03); dome.castShadow = true; head.add(dome);
    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.03, 24, 1, false, -Math.PI / 2, Math.PI), cap); visor.position.set(0, 0.28, 0.13); visor.scale.set(1.05, 1, 1.25); visor.rotation.x = 0.18; visor.castShadow = true; head.add(visor);
    ell(head, M('#ffffff', { r: 0.5 }), [0, 0.47, -0.01], [0.035, 0.025, 0.035]);
  } else if (A.id === 'girl') {
    ell(head, hairM, [0, 0.22, -0.04], [0.29, 0.26, 0.28]);
    ell(head, hairM, [0, 0.3, 0.14], [0.22, 0.1, 0.12]);
    for (const s of [-1, 1]) {
      const pt = pivot(head, [s * 0.27, 0.22, -0.05], [0, 0, s * -0.5]); rig.pigtails = rig.pigtails || []; rig.pigtails.push(pt);
      ell(pt, hairM, [s * 0.06, -0.08, 0], [0.09, 0.15, 0.09]);
      ell(pt, M(A.acc, { r: 0.5 }), [0, 0.03, 0], [0.06, 0.045, 0.06]);
    }
    // Schleife
    const bow = M('#ff4d8d', { r: 0.5 });
    ell(head, bow, [-0.07, 0.43, 0.06], [0.07, 0.045, 0.035], [0, 0, 0.4]);
    ell(head, bow, [0.07, 0.43, 0.06], [0.07, 0.045, 0.035], [0, 0, -0.4]);
    ell(head, bow, [0, 0.43, 0.07], [0.03, 0.03, 0.03]);
  } else {
    const scarf = M(A.acc, { r: 0.75, sheen: 0.6, sheenColor: '#ffe0ff' });
    // Kopftuch umschließt Kopf, Gesicht bleibt frei
    const hood = new THREE.Mesh(new THREE.SphereGeometry(0.3, 32, 20, Math.PI * 0.5 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.78), scarf);
    hood.position.set(0, 0.18, -0.005); hood.scale.set(1.02, 1.0, 1.0); hood.castShadow = true; head.add(hood);
    hood.material.side = THREE.DoubleSide;
    ell(head, scarf, [0, 0.31, 0.02], [0.3, 0.17, 0.27]);
    // Rahmen ums Gesicht
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.235, 0.035, 10, 40), scarf); rim.position.set(0, 0.15, 0.135); rim.scale.set(1, 1.12, 1); head.add(rim);
    // Umhang über Schultern
    const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.27, 0.22, 28, 1, true), scarf); cape.position.set(0, 0.36, -0.005); cape.material.side = THREE.DoubleSide; cape.castShadow = true; torso.add(cape);
    ell(head, M('#ffffff', { r: 0.4, e: '#ffffff', ei: 0.2 }), [0.18, 0.33, 0.17], [0.03, 0.03, 0.02]);
  }
  addOutlines(root, '#2a2040', 0.011);
  rig.shadowBlob = null;
  return rig;
}

export function animateAvatar(rig, dt, moving, speedK = 1) {
  const t = (rig.t += dt);
  rig.mv = lerp(rig.mv, moving ? 1 : 0, Math.min(1, dt * 10));
  const k = rig.mv;
  rig.phase += dt * 11 * speedK * (0.3 + 0.7 * k);
  const ph = rig.phase;
  rig.emoteT += dt;
  const em = rig.emote;
  let y = Math.abs(Math.sin(ph)) * 0.05 * k, armX = 0, armZ = 0, lean = 0.08 * k;
  if (em === 'happy') { y += Math.abs(Math.sin(t * 9)) * 0.25; armZ = 2.4; }
  if (em === 'throw') { const a = clamp(rig.emoteT / 0.5, 0, 1); armX = -Math.sin(a * Math.PI) * 2.6; }
  if (em === 'wave') armZ = 2.2;
  rig.body.position.y = y;
  rig.body.rotation.x = lean;
  rig.body.rotation.z = Math.sin(ph) * 0.03 * k;
  for (const l of rig.legs) { const s = l.userData.side; l.rotation.x = Math.sin(ph + (s > 0 ? 0 : Math.PI)) * 0.75 * k; }
  rig.arms.forEach((a, i) => {
    const s = a.userData.side;
    let x = -Math.sin(ph + (s > 0 ? 0 : Math.PI)) * 0.7 * k, z = s * 0.18;
    if (em === 'happy') { z = s * armZ + Math.sin(t * 14) * 0.2 * s; x = 0; }
    if (em === 'wave' && s > 0) { z = armZ + Math.sin(t * 12) * 0.35; x = 0; }
    if (em === 'throw' && s > 0) { x = armX; z = 0.2; }
    a.rotation.x = lerp(a.rotation.x, x, Math.min(1, dt * 14));
    a.rotation.z = lerp(a.rotation.z, z, Math.min(1, dt * 14));
  });
  rig.head.rotation.y = lerp(rig.head.rotation.y, Math.sin(t * 0.5) * 0.25 * (1 - k), Math.min(1, dt * 4));
  rig.head.rotation.x = Math.sin(ph * 2) * 0.03 * k;
  if (rig.pigtails) rig.pigtails.forEach((p, i) => (p.rotation.x = Math.sin(ph * 2 + i) * 0.25 * k + Math.sin(t * 2) * 0.05));
  rig.blinkT -= dt; let eyeS = 1;
  if (rig.blinkT < 0) { rig.blinkT = 2 + Math.random() * 3; rig.blinkD = 0.12; }
  if (rig.blinkD > 0) { rig.blinkD -= dt; eyeS = 0.1; }
  const happy = em === 'happy';
  for (const e of rig.eyes) { e.visible = !happy; e.scale.y = lerp(e.scale.y, eyeS, Math.min(1, dt * 25)); }
  for (const h of rig.happy) h.visible = happy;
  if (rig.mouth) { rig.mouth.open.visible = happy; rig.mouth.closed.visible = !happy; }
}

// ---------- Steuerung ----------
export class Walker {
  constructor(rig) {
    this.rig = rig; this.pos = new THREE.Vector3(); this.yaw = 0; this.path = []; this.speed = 5.2; this.moving = false; this.stuck = 0; this.onArrive = null; this.free = null;
  }
  place(x, z, yaw = 0) { this.pos.set(x, groundH(x, z), z); this.yaw = yaw; this.path = []; this.sync(); }
  sync() { this.rig.root.position.copy(this.pos); this.rig.root.rotation.y = this.yaw; }
  goTo(x, z, onArrive) { this.path = routeTo(this.pos, new THREE.Vector3(x, 0, z)); this.onArrive = onArrive || null; this.stuck = 0; return this.path.length > 0; }
  stop() { this.path = []; this.onArrive = null; this.free = null; }
  update(dt) {
    let dir = null, dist = 0;
    if (this.free) { // Finger gedrückt halten: in diese Richtung laufen
      dir = new THREE.Vector3(this.free.x - this.pos.x, 0, this.free.z - this.pos.z); dist = dir.length();
      if (dist < 0.6) dir = null; else dir.divideScalar(dist);
    } else if (this.path.length) {
      const wp = this.path[0];
      dir = new THREE.Vector3(wp.x - this.pos.x, 0, wp.z - this.pos.z); dist = dir.length();
      if (dist < 0.25) { this.path.shift(); if (!this.path.length) { const cb = this.onArrive; this.onArrive = null; this.moving = false; if (cb) cb(); } return this.anim(dt); }
      dir.divideScalar(dist);
    }
    if (dir) {
      const step = Math.min(this.speed * dt, dist);
      const nx = this.pos.x + dir.x * step, nz = this.pos.z + dir.z * step;
      let moved = false;
      if (walkable(nx, nz)) { this.pos.x = nx; this.pos.z = nz; moved = true; }
      else if (walkable(nx, this.pos.z)) { this.pos.x = nx; moved = true; }
      else if (walkable(this.pos.x, nz)) { this.pos.z = nz; moved = true; }
      const before = this.pos.clone();
      pushOut(this.pos, 0.35);
      if (!walkable(this.pos.x, this.pos.z)) this.pos.copy(before);
      if (!moved) { this.stuck += dt; if (this.stuck > 0.4) { this.path = []; this.free = null; } }
      else this.stuck = 0;
      const want = Math.atan2(dir.x, dir.z);
      let d = want - this.yaw; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * Math.min(1, dt * 12);
      this.moving = moved;
    } else this.moving = false;
    this.pos.y = lerp(this.pos.y, groundH(this.pos.x, this.pos.z), Math.min(1, dt * 20));
    this.anim(dt);
  }
  anim(dt) { this.sync(); animateAvatar(this.rig, dt, this.moving, this.speed / 5.2); }
}

// Weg über die Brücken planen
export function islandOf(p) {
  const br = bridgeAt(p.x, p.z, false);
  if (br) return br.t < 0.5 ? br.b.i : br.b.i + 1;
  return nearestIsland(p.x, p.z).i;
}
export function routeTo(from, to) {
  const a = islandOf(from), b = islandOf(to), pts = [];
  if (a !== b) {
    const step = b > a ? 1 : -1;
    for (let i = a; i !== b; i += step) {
      const br = BRIDGES[step > 0 ? i : i - 1];
      if (!br || !br.open) break;
      const p1 = step > 0 ? br.A : br.B, p2 = step > 0 ? br.B : br.A, d = step > 0 ? 1 : -1;
      pts.push(new THREE.Vector3(p1.x - br.dir.x * d * 1.2, 0, p1.y - br.dir.y * d * 1.2));
      pts.push(new THREE.Vector3(p2.x + br.dir.x * d * 1.2, 0, p2.y + br.dir.y * d * 1.2));
      if (i + step === b) pts.push(to.clone());
    }
    if (!pts.length || pts[pts.length - 1] !== to && islandOf(pts[pts.length - 1]) !== b) {
      // nicht erreichbar: bis zur Brücke gehen
      return pts.length ? pts : [];
    }
    return pts;
  }
  return [to.clone()];
}
