// Harfimon – Hauptprogramm: Laden, Titel, Inselwelt, Ablauf, Speichern
import * as THREE from 'three';
import { createCore, makeStars, FollowCam, AUTO_STEPS } from './core.js';
import { buildWorld, ISL, BRIDGES, openBridge, drawSign, groundH, terrainH, walkable, nearestIsland, OCC, inCollider, bridgeAt, PARTY, updateFade, FADERS } from './world.js';
import { buildCreature, animate } from './creatures.js';
import { buildAvatar, Walker, islandOf, routeTo } from './player.js';
import { Arena, runEncounter, abort as abortEncounter, currentEncounter } from './encounter.js';
import { Showcase, openBook, closeBook, openDetail } from './book.js';
import { Speech, Audio, Music } from './audio.js';
import { makeCritters } from './critters.js';
import { openShare } from './share.js';
import { openVoiceHelp, arabicMissing, isAndroid } from './voicehelp.js';
import { setupUpdates, install, canInstall, refreshInstallBtn, checkNow, currentVersion, isStandalone } from './app.js';
import { $, el, CFG, tr, talk, phrase, bubble, hideBubble, toast, swirl, flash, confetti, portrait, hasPortrait, wire, crName } from './ui.js';
import { LETTERS, CREATURES, ZONES, zoneOf } from './data.js';
import { Q, drawLetter } from './models.js';
import { lerp, smooth, wait, nextFrame, easeInOut, shuffle, disposeTree } from './util.js';
import { sanitize, mastery, weakest, dailyOpen, exportCode, importCode } from './progress.js';
import { openShop } from './shop.js';
import { wearHat } from './hats.js';

// ---------------- Spielstand ----------------
const SAVE_KEY = 'harfimon_v1';
const params = new URLSearchParams(location.search);
const autoLang = /^de/i.test(navigator.language || '') ? 'de' : 'en';
let stored = null;
try { stored = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (e) { /* neu */ }
const state = sanitize(stored, autoLang);
// Level je Freund: 0 = noch nicht getroffen, 1 = Buchstabe, 2 = Wörter, 3 = Wörter bauen
function fixLevels() { for (let i = 0; i < 28; i++) state.lvl[i] = Math.max(state.caught.includes(i) ? 1 : 0, state.lvl[i] | 0); }
function save() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) { /* voll */ } }
function applySettings() {
  CFG.lang = state.lang; CFG.helper = !!state.helper; Speech.on = state.voice && !params.has('mute'); Speech.rate = state.slow ? 0.68 : 0.82;
  Audio.setSfx(state.sfx); Audio.setMusic(state.music);
  document.documentElement.lang = state.lang === 'ar' ? 'ar' : state.lang;
  $('tSub').textContent = tr('sub'); $('pickT').textContent = tr('who');
}

// ---------------- Kern ----------------
let core, world, stars, fcam, arena, show, player, mode = 'load', T = 0;
const crs = [];
const G = {
  state, save,
  setMode(m) { mode = m; if (m === 'arena') arena.frame(); if (m === 'show') show.frame(); },
  addStars(n) { state.stars += n; save(); updateHud(); },
  backToWorld() { mode = 'world'; $('hud').classList.remove('hide'); updateHud(true); musicForZone(true); if (!busy) { busy = true; checkChamps().finally(() => { busy = false; }); } },
  practice, setFollower, stage: stageFromBook,
  // Stufe geschafft: Level merken, Sterne geben; Rückgabe = Sterne
  levelUp(i, st) {
    if (state.lvl[i] >= st) return 0;
    state.lvl[i] = st; const gain = st === 2 ? 3 : 5; state.stars += gain; save(); updateHud(); refreshSigns();
    return gain;
  },
};

// ---------------- Laden ----------------
async function boot() {
  applySettings();
  const bar = $('loadBar'); const prog = (k) => (bar.style.width = Math.round(k * 100) + '%');
  prog(0.05);
  try { await Promise.race([Promise.all(['500', '700', '800'].map((w) => document.fonts.load(`${w} 60px "Baloo Bhaijaan 2"`, 'ابتث Harfimon Ḥṭ'))), wait(4000)]); } catch (e) { /* weiter */ }
  prog(0.15); await nextFrame();
  const q = state.quality === 'auto' ? pickAutoQuality() : state.quality;
  Q.seg = q === 'low' || q === 'tiny' ? 0.6 : 1; Q.outline = q !== 'low' && q !== 'tiny';
  core = createCore($('c'), q); G.core = core;
  fcam = new FollowCam(core.camera);
  prog(0.25); await nextFrame();
  world = buildWorld(core.scene);
  stars = makeStars(); core.scene.add(stars);
  core.setTime(0, world.sky, stars);
  critters = makeCritters(core.scene, 9);
  prog(0.5); await nextFrame();
  refreshIslands(false);
  // Figuren
  for (let i = 0; i < 28; i++) {
    crs.push(makeWorldCreature(i));
    if (i % 4 === 3) { prog(0.5 + (i / 28) * 0.35); await nextFrame(); }
  }
  player = new Walker(makeKid(state.avatar));
  core.scene.add(player.rig.root);
  const sp = startPoint(); player.place(sp.x, sp.z, Math.PI);
  arena = new Arena(core); G.arena = arena;
  show = new Showcase(core); G.show = show;
  prog(0.92); await nextFrame();
  refreshSigns();
  placeCreatures();
  if (state.follower >= 0 && state.caught.includes(state.follower)) setFollower(state.follower, true);
  // erste Bilder vorbereiten (kompiliert auch Shader)
  fcam.snap(player.pos);
  core.render();
  prog(1);
  await wait(250);
  $('load').style.opacity = 0; setTimeout(() => $('load').classList.add('hide'), 600);
  Speech.init(); Speech.arOk = !!state.arOk;
  Speech.onArOk = (ok) => { state.arOk = ok; save(); };
  showTitle();
  document.documentElement.dataset.ready = '1';
  requestAnimationFrame(loop);
}
// Startstufe der Automatik: gemerkter Wert (7 Tage), sonst Schätzung nach Gerät
function pickAutoQuality() {
  if (params.get('q')) return params.get('q');
  if (AUTO_STEPS.includes(state.autoQ) && Date.now() - (state.autoT || 0) < 7 * 864e5) return state.autoQ;
  const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  if (mem <= 2 || cores <= 4 && mem <= 3) return 'low';
  const phone = /Android|iPhone|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 700);
  if (phone) return mem <= 3 || cores <= 6 ? 'low' : 'medium';
  return 'high';
}
// Automatik: misst die Bildrate im Spiel und geht bei Rucklern Stufe für Stufe herunter (und merkt sich das)
const autoQ = { t: 0, acc: 0, n: 0, slow: 0, wait: 3 };
function autoQuality(raw, dt) {
  if (state.quality !== 'auto' || mode !== 'world' || busy || document.hidden) { autoQ.acc = 0; autoQ.n = 0; autoQ.wait = Math.max(autoQ.wait, 2); return; }
  if (autoQ.wait > 0) { autoQ.wait -= dt; autoQ.acc = 0; autoQ.n = 0; return; }
  if (raw > 0.5) return; // einzelner Aussetzer (Laden, Tab-Wechsel) zählt nicht
  autoQ.acc += raw; autoQ.n++;
  if (autoQ.acc < 1.5) return;
  const fps = autoQ.n / autoQ.acc; autoQ.acc = 0; autoQ.n = 0;
  autoQ.slow = fps < 24 ? autoQ.slow + 2 : fps < 42 ? autoQ.slow + 1 : 0;
  if (autoQ.slow >= 2) {
    autoQ.slow = 0; autoQ.wait = 3;
    const i = AUTO_STEPS.indexOf(core.quality);
    if (i >= 0 && i < AUTO_STEPS.length - 1) { const q = AUTO_STEPS[i + 1]; core.setQuality(q); state.autoQ = q; state.autoT = Date.now(); save(); }
  }
}
function makeKid(k) { const rig = buildAvatar(Math.max(0, k)); wearHat(rig, state.hat); return rig; }
function startPoint() { const s = ISL[0]; return { x: s.x - 4, z: s.z + 9 }; }

// ---------------- Inseln, Brücken, Schilder ----------------
function zoneDone(z) { for (let k = 0; k < 4; k++) if (!state.caught.includes(z * 4 + k)) return false; return true; }
function refreshIslands(animateNew) {
  ISL.forEach((s, i) => { s.open = i === 0 || state.unlockAll || zoneDone(i - 1); });
  BRIDGES.forEach((b, i) => { const open = ISL[i + 1].open; if (open && !b.open) openBridge(i, animateNew === i); });
}
function refreshSigns() { world.signs.forEach((s, i) => drawSign(s, i, state.caught)); }

// ---------------- Figuren in der Welt ----------------
function markerTex(i) {
  const c = document.createElement('canvas'); c.width = 160; c.height = 190; const g = c.getContext('2d');
  g.fillStyle = 'rgba(42,32,64,0.25)'; g.beginPath(); g.ellipse(80, 182, 26, 7, 0, 0, 7); g.fill();
  g.fillStyle = '#ffffff'; g.strokeStyle = '#2a2040'; g.lineWidth = 9;
  g.beginPath(); g.arc(80, 78, 66, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(60, 138); g.lineTo(80, 165); g.lineTo(100, 138); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.fillRect(58, 126, 44, 16);
  drawLetter(g, LETTERS[i].ch, 80, 78, 92, '#2a2040');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function heartTex() {
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
  g.font = '72px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('💖', 48, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let HEART = null;
function makeWorldCreature(i) {
  const rig = buildCreature(i);
  core.scene.add(rig.root);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: markerTex(i), depthTest: true, transparent: true }));
  sp.scale.set(0.95, 1.13, 1); sp.renderOrder = 5; core.scene.add(sp);
  HEART ||= heartTex();
  const hs = new THREE.Sprite(new THREE.SpriteMaterial({ map: HEART, transparent: true, depthWrite: false })); hs.scale.setScalar(0.001); core.scene.add(hs);
  return { i, rig, sp, hs, heartT: 0, home: new THREE.Vector3(), pos: new THREE.Vector3(), tgt: null, wait: Math.random() * 3, yaw: Math.random() * 6, emote: '', emoteT: 0, follow: false, frozen: false, noticed: false };
}
function placeCreatures() {
  for (let z = 0; z < 7; z++) {
    const s = ISL[z];
    for (let k = 0; k < 4; k++) {
      const c = crs[z * 4 + k];
      let best = null;
      for (let tries = 0; tries < 80 && !best; tries++) {
        const a = (k / 4) * Math.PI * 2 + 0.6 + (tries * 0.37), r = s.R * (0.42 + ((tries * 7) % 10) * 0.025);
        const x = s.x + Math.cos(a) * r, zz = s.z + Math.sin(a) * r;
        if (terrainH(x, zz) > 0.6 && !inCollider(x, zz, 1.2)) best = [x, zz];
      }
      best ||= [s.x + k, s.z + 2];
      c.home.set(best[0], 0, best[1]); c.pos.set(best[0], terrainH(best[0], best[1]), best[1]);
      c.tgt = null;
    }
  }
}
function setFollower(i, quiet) {
  const old = crs.find((c) => c.follow);
  if (old) { old.follow = false; old.pos.copy(old.home); old.pos.y = terrainH(old.home.x, old.home.z); }
  state.follower = i; save();
  const c = crs[i]; if (!c) return;
  c.follow = true;
  if (player) { const b = player.pos.clone(); b.x -= Math.sin(player.yaw) * 1.6; b.z -= Math.cos(player.yaw) * 1.6; c.pos.copy(b); }
}
function updateCreatures(dt, active) {
  const P = player.pos;
  for (const c of crs) {
    const caught = state.caught.includes(c.i);
    const near = Math.abs(c.pos.x - P.x) < 75 && Math.abs(c.pos.z - P.z) < 75;
    const vis = near || mode === 'title';
    c.rig.root.visible = vis; c.sp.visible = vis && !caught; c.hs.visible = vis && c.heartT > 0;
    if (!vis) continue;
    let moving = false, speed = c.rig.move === 'crawl' ? 1.0 : c.rig.move === 'hop' ? 2.0 : 1.6;
    if (c.party) {
      const pp = c.party; pp.t += dt; pp.a += pp.w * dt * Math.min(1, pp.t / 2.5);
      const x = PARTY.x + Math.cos(pp.a) * pp.r, z = PARTY.z + Math.sin(pp.a) * pp.r;
      const dx = x - c.pos.x, dz = z - c.pos.z, d = Math.hypot(dx, dz);
      if (d > 0.001) { const st = Math.min(d, Math.max(2.5, d * 2.2) * dt); c.pos.x += (dx / d) * st; c.pos.z += (dz / d) * st; }
      const sg = Math.sign(pp.w), want = d > 0.8 ? Math.atan2(dx, dz) : Math.atan2(-Math.sin(pp.a) * sg, Math.cos(pp.a) * sg);
      let dd = want - c.yaw; while (dd > Math.PI) dd -= 6.283; while (dd < -Math.PI) dd += 6.283; c.yaw += dd * Math.min(1, dt * 6);
      moving = true; speed = 2.2;
      const ph = (pp.t + pp.off) % 4; c.emote = ph < 0.9 && pp.t > 2.5 ? 'dance' : 'happy'; c.emoteT = 0.5;
    } else if (c.follow) {
      const d = Math.hypot(P.x - c.pos.x, P.z - c.pos.z);
      if (d > 2.0) {
        speed = Math.max(speed, player.speed * (d > 4 ? 1.25 : 0.95));
        const dir = new THREE.Vector3(P.x - c.pos.x, 0, P.z - c.pos.z).normalize();
        c.pos.addScaledVector(dir, Math.min(d - 1.9, speed * dt)); c.yaw = Math.atan2(dir.x, dir.z); moving = true;
        if (d > 14) { c.pos.set(P.x - Math.sin(player.yaw) * 1.6, 0, P.z - Math.cos(player.yaw) * 1.6); }
      }
    } else if (!c.frozen) {
      c.wait -= dt;
      if (!c.tgt && c.wait <= 0) {
        for (let k = 0; k < 6; k++) { const a = Math.random() * 6.28, r = Math.random() * 3.5; const x = c.home.x + Math.cos(a) * r, z = c.home.z + Math.sin(a) * r; if (terrainH(x, z) > 0.5 && !inCollider(x, z, 0.5)) { c.tgt = new THREE.Vector3(x, 0, z); break; } }
        c.wait = 2 + Math.random() * 4;
      }
      if (c.tgt) {
        const dx = c.tgt.x - c.pos.x, dz = c.tgt.z - c.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.1) c.tgt = null;
        else { const st = Math.min(d, speed * dt * 0.6); c.pos.x += (dx / d) * st; c.pos.z += (dz / d) * st; const want = Math.atan2(dx, dz); let dd = want - c.yaw; while (dd > Math.PI) dd -= 6.283; while (dd < -Math.PI) dd += 6.283; c.yaw += dd * Math.min(1, dt * 6); moving = true; }
      }
      // Spieler bemerken
      const dp = Math.hypot(P.x - c.pos.x, P.z - c.pos.z);
      if (!caught && dp < 4.5) { const want = Math.atan2(P.x - c.pos.x, P.z - c.pos.z); let dd = want - c.yaw; while (dd > Math.PI) dd -= 6.283; while (dd < -Math.PI) dd += 6.283; c.yaw += dd * Math.min(1, dt * 4); if (!c.noticed) { c.noticed = true; c.emote = 'surprise'; c.emoteT = 0.9; Audio.play('cry', CREATURES[c.i].cry); } }
      else if (dp > 8) c.noticed = false;
    }
    c.pos.y = lerp(c.pos.y, groundH(c.pos.x, c.pos.z), Math.min(1, dt * 12));
    c.rig.root.position.copy(c.pos); c.rig.root.rotation.y = c.yaw;
    if (c.emoteT > 0) { c.emoteT -= dt; if (c.emoteT <= 0) c.emote = ''; }
    animate(c.rig, dt, { moving, emote: c.emote, speed });
    const hy = (c.rig.labelY || 1.6) * 1.0;
    c.sp.position.set(c.pos.x, c.pos.y + hy + 0.55 + Math.sin(T * 2.4 + c.i) * 0.1, c.pos.z);
    if (c.heartT > 0) { c.heartT -= dt; const k = Math.min(1, c.heartT * 2); c.hs.scale.setScalar(0.7 * k); c.hs.position.set(c.pos.x, c.pos.y + hy + 0.4 + (1.6 - c.heartT) * 0.5, c.pos.z); }
  }
}

// Hilfs-Pfeil: nach einer Weile ohne Bewegung zeigt ein Pfeil zum nächsten unbekannten Freund
function updateGuide() {
  const g = $('guide');
  if (busy || mode !== 'world' || idleT < 9) { if (!g.classList.contains('hide')) g.classList.add('hide'); return; }
  let best = null, bd = 1e9;
  for (const c of crs) {
    if (state.caught.includes(c.i) || !ISL[islandOf(c.pos)].open) continue;
    const d = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z);
    if (d < bd) { bd = d; best = c; }
  }
  if (!best) { g.classList.add('hide'); return; }
  const w = core.size.w, h = core.size.h, s = screenOf(best.sp.position);
  let x = s.x, y = s.y - 78, rot = 90; // Pfeil über dem Freund, zeigt nach unten
  const inside = s.z < 1 && s.x > 40 && s.x < w - 40 && s.y > 110 && s.y < h - 40;
  if (!inside) {
    let dx = s.x - w / 2, dy = s.y - h / 2; if (s.z > 1) { dx = -dx; dy = -dy; }
    const k = Math.min((w / 2 - 50) / Math.abs(dx || 1e-3), (h / 2 - 80) / Math.abs(dy || 1e-3));
    x = w / 2 + dx * k; y = h / 2 + dy * k; rot = Math.atan2(dy, dx) * 180 / Math.PI;
  }
  g.style.transform = `translate(${x}px,${y}px)`; $('guideA').style.rotate = rot + 'deg';
  g.classList.remove('hide');
}
// ---------------- Eingabe ----------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function groundPoint(cx, cy) {
  ndc.set((cx / core.size.w) * 2 - 1, -(cy / core.size.h) * 2 + 1);
  ray.setFromCamera(ndc, core.camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let t = 0, prev = 0;
  for (let k = 0; k < 600; k++) {
    t += 0.5; const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y <= Math.max(groundH(x, z), -0.2)) { // fein suchen
      let a = prev, b = t;
      for (let j = 0; j < 12; j++) { const m = (a + b) / 2; const yy = o.y + d.y * m; if (yy <= Math.max(groundH(o.x + d.x * m, o.z + d.z * m), -0.2)) b = m; else a = m; }
      return new THREE.Vector3(o.x + d.x * b, 0, o.z + d.z * b);
    }
    prev = t;
  }
  return null;
}
function screenOf(v) { const p = v.clone().project(core.camera); return { x: (p.x * 0.5 + 0.5) * core.size.w, y: (-p.y * 0.5 + 0.5) * core.size.h, z: p.z }; }
function pickCreature(cx, cy) {
  let best = null, bd = 1e9;
  for (const c of crs) {
    if (!c.rig.root.visible) continue;
    const top = screenOf(c.pos.clone().add(new THREE.Vector3(0, (c.rig.h || 1.2) * 0.55, 0)));
    if (top.z > 1) continue;
    const pxPerUnit = Math.abs(screenOf(c.pos.clone().add(new THREE.Vector3(0, 1, 0))).y - screenOf(c.pos).y);
    const r = Math.max(46, pxPerUnit * 0.85);
    const d = Math.hypot(top.x - cx, top.y - cy);
    if (d < r && d < bd) { bd = d; best = c; }
    if (!state.caught.includes(c.i)) { const m = screenOf(c.sp.position); const dm = Math.hypot(m.x - cx, m.y - cy); if (dm < Math.max(40, pxPerUnit * 0.6) && dm < bd) { bd = dm; best = c; } }
  }
  return best;
}
let pdown = null, busy = false, idleT = 0, chasing = null;
function release() { if (chasing) { chasing.frozen = false; chasing = null; } }
function onDown(e) {
  Audio.ensure(); Speech.unlock();
  if (mode !== 'world' || busy || resting) return;
  pdown = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, hold: false };
  idleT = 0; $('guide').classList.add('hide');
}
function onMove(e) {
  if (!pdown || pdown.id !== e.pointerId || mode !== 'world' || busy) return;
  const moved = Math.hypot(e.clientX - pdown.x, e.clientY - pdown.y);
  if (pdown.hold || (performance.now() - pdown.t > 220 && moved > 14) || moved > 40) {
    pdown.hold = true;
    const g = groundPoint(e.clientX, e.clientY);
    if (g) { release(); player.path = []; player.onArrive = null; player.free = g; }
  }
}
function onUp(e) {
  if (!pdown || pdown.id !== e.pointerId) return;
  const wasHold = pdown.hold; pdown = null; player.free = null;
  if (wasHold || mode !== 'world' || busy) return;
  tap(e.clientX, e.clientY);
}
function tap(cx, cy) {
  release();
  const c = pickCreature(cx, cy);
  if (c) { goToCreature(c); return; }
  // Buchstabenhaus
  const hs = screenOf(new THREE.Vector3(-10, terrainH(-10, -10) + 2.5, -10));
  if (Math.hypot(hs.x - cx, hs.y - cy) < 90 && Math.abs(player.pos.x) < 60) { ring(new THREE.Vector3(-10, 0, -6.6)); player.goTo(-10, -6.4, () => { player.yaw = Math.PI; openBookUI(); }); return; }
  const g = groundPoint(cx, cy);
  if (!g) return;
  const isl = nearestIsland(g.x, g.z), br = bridgeAt(g.x, g.z, false);
  if ((br && !br.b.open) || (!br && isl.d < 1.08 && !ISL[isl.i].open)) { lockedMsg(); return; }
  let target = g;
  if (!walkable(g.x, g.z)) {
    // ans Ufer
    const from = player.pos; let ok = null;
    for (let k = 1; k <= 40; k++) { const p = g.clone().lerp(from, k / 40); if (walkable(p.x, p.z)) { ok = p; break; } }
    if (!ok) return; target = ok;
  }
  if (player.goTo(target.x, target.z)) { ring(target); Audio.play('tap'); }
}
function lockedMsg() {
  const z = islandOf(player.pos);
  Audio.play('wrong');
  talk({ ...phrase('locked', z * 4) }, { top: true });
  document.querySelectorAll('.slot').forEach((s) => { s.classList.remove('wrong'); void s.offsetWidth; s.style.animation = 'shake .5s'; setTimeout(() => (s.style.animation = ''), 600); });
}
function goToCreature(c) {
  const caught = state.caught.includes(c.i);
  release();
  c.frozen = true; c.tgt = null;
  const d = Math.hypot(c.pos.x - player.pos.x, c.pos.z - player.pos.z);
  const arrive = () => {
    release(); c.frozen = false;
    player.yaw = Math.atan2(c.pos.x - player.pos.x, c.pos.z - player.pos.z);
    if (caught) friendMenu(c); else startEncounter(c.i);
  };
  if (islandOf(c.pos) !== islandOf(player.pos) && !c.follow) {
    const route = routeTo(player.pos, c.pos);
    if (!ISL[islandOf(c.pos)].open) { c.frozen = false; lockedMsg(); return; }
    if (!route.length) { c.frozen = false; return; }
  }
  if (d < 2.4 || c.follow) { arrive(); return; }
  const dir = new THREE.Vector3(player.pos.x - c.pos.x, 0, player.pos.z - c.pos.z).normalize();
  const tx = c.pos.x + dir.x * 1.5, tz = c.pos.z + dir.z * 1.5;
  ring(new THREE.Vector3(c.pos.x, 0, c.pos.z), '#ffd23f');
  Audio.play('tap');
  if (player.goTo(tx, tz, arrive)) chasing = c; else c.frozen = false;
}
async function greetFriend(c) {
  c.emote = 'happy'; c.emoteT = 1.6; c.heartT = 1.6;
  Audio.play('cry', CREATURES[c.i].cry); Audio.play('heart');
  const L = LETTERS[c.i], C = CREATURES[c.i];
  bubble(`${C.word} – ${L.ch}`, `${C.tr} – ${L.tr}`, { ms: 2600 });
  await Speech.say(C.word, 'ar'); await Speech.say(L.name, 'ar'); await Speech.say(L.snd, 'ar');
}

// Level-Menü: Tippt man einen Freund an, den man schon kennt
let lvlResolve = null;
function levelStars(i) { return Math.max(1, state.lvl[i] | 0); }
async function friendMenu(c) {
  if (busy) return; busy = true;
  const i = c.i, L = LETTERS[i], C = CREATURES[i], lv = levelStars(i); lvlCur = i;
  player.stop(); hideBubble();
  c.emote = 'happy'; c.emoteT = 1.6; c.heartT = 1.6;
  Audio.play('cry', C.cry); Audio.play('heart');
  $('lv1').querySelector('.ic').innerHTML = `<span class="ar">${L.ch}</span>`;
  $('lvlPic').src = portrait(i); $('lvlNm').textContent = C.word; $('lvlSub').textContent = `${L.ch}  ·  ${C.tr}`;
  [1, 2, 3, 4].forEach((k) => {
    const b = $('lv' + k); const lock = (k === 3 || k === 4) && lv < 2;
    b.classList.toggle('lock', lock); b.classList.toggle('done', k === 1 || (k < 4 && lv >= k));
    b.querySelector('.t').textContent = tr('lv' + k);
    b.querySelector('.st').textContent = lock ? '🔒' : (k === 1 ? '⭐' : k === 4 ? '♾️' : lv >= k ? '⭐'.repeat(k) : '☆');
  });
  $('lvl').classList.remove('hide');
  Speech.say(C.word, 'ar'); Speech.say(L.name, 'ar');
  const pick = await new Promise((res) => { lvlResolve = res; });
  $('lvl').classList.add('hide'); Speech.stop();
  if (pick > 0) await playStage(i, pick);
  busy = false;
}
function setupLevelMenu() {
  [1, 2, 3, 4].forEach((k) => wire($('lv' + k), () => {
    const i = lvlFor();
    if (k >= 3 && levelStars(i) < 2) { Audio.play('wrong'); toast('🔒 ' + tr('lvLocked')); return; }
    if (lvlResolve) { const r = lvlResolve; lvlResolve = null; r(k); }
  }, { silent: true }));
  wire($('lvlX'), () => { if (lvlResolve) { const r = lvlResolve; lvlResolve = null; r(0); } });
}
let lvlCur = 0; const lvlFor = () => lvlCur;
async function playStage(i, st) {
  player.stop(); hideBubble(); Speech.stop();
  await swirl();
  if (st === 1) await runEncounter(G, i, { practice: true, rounds: practiceRounds() });
  else await runEncounter(G, i, { stage: st });
  await swirl();
  mode = 'world'; $('hud').classList.remove('hide'); updateHud(true); musicForZone(true);
  await checkChamps();
}
// aus dem Buch: spielen und zur Detailseite zurück
async function fromBook(i, opts) {
  if (busy) return; busy = true; // Doppeltipp darf keine zweite Begegnung starten
  $('detail').classList.add('hide');
  await swirl();
  await runEncounter(G, i, opts);
  await swirl();
  $('hud').classList.add('hide');
  busy = false;
  openDetail(G, i);
}
// (als function deklariert: G oben verweist schon darauf)
function practiceRounds() { return shuffle(['match', 'pop', 'picture', 'harakat', 'forms']).slice(0, 2).concat(['trace']); }
function stageFromBook(i, st) { return fromBook(i, { stage: st }); }
function practice(i, rounds) { return fromBook(i, { practice: true, rounds: rounds || practiceRounds() }); }
// Tagesaufgabe: die drei wackeligsten Buchstaben wiederholen
async function playDaily() {
  if (busy || mode !== 'world' || !dailyOpen(state)) return; busy = true;
  const letters = weakest(state, 3);
  release(); player.stop(); hideBubble(); Speech.stop();
  await swirl();
  await runEncounter(G, letters[0], { daily: letters, practice: true });
  await swirl();
  mode = 'world'; $('hud').classList.remove('hide'); updateHud(true); musicForZone(true);
  busy = false;
}

// Urkunden: alle 28 Freunde auf Level 2 bzw. 3
async function checkChamps() {
  const all = (n) => state.lvl.length >= 28 && state.lvl.every((l) => l >= n);
  if (all(3) && !state.mChamp) { state.mChamp = true; state.wChamp = true; save(); await wait(700); await champion('master'); }
  else if (all(2) && !state.wChamp) { state.wChamp = true; save(); await wait(700); await champion('words'); }
}

// Tipp-Ring auf dem Boden
const rings = [];
function ring(p, color = '#ffffff') {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.set(p.x, groundH(p.x, p.z) + 0.06, p.z); m.renderOrder = 3; core.scene.add(m); rings.push({ m, t: 0 });
}
function updateRings(dt) { for (let k = rings.length - 1; k >= 0; k--) { const r = rings[k]; r.t += dt; r.m.scale.setScalar(1 + r.t * 2.5); r.m.material.opacity = Math.max(0, 0.9 - r.t * 1.6); if (r.t > 0.6) { core.scene.remove(r.m); r.m.geometry.dispose(); rings.splice(k, 1); } } }

// ---------------- Begegnung ----------------
async function startEncounter(i) {
  if (busy) return; busy = true;
  player.stop(); hideBubble(); Speech.stop();
  await swirl();
  const res = await runEncounter(G, i);
  await swirl();
  mode = 'world'; $('hud').classList.remove('hide');
  const c = crs[i];
  if (res.caught) {
    if (!state.caught.includes(i)) state.caught.push(i);
    fixLevels(); save(); refreshSigns();
    setFollower(i);
    c.emote = 'happy'; c.emoteT = 2; c.heartT = 1.6;
    updateHud(true);
    musicForZone(true);
    const z = zoneOf(i);
    if (state.caught.length >= 28) { await wait(900); await champion(); }
    else if (zoneDone(z) && z < 6 && !BRIDGES[z].open) { await wait(700); await bridgeScene(z); }
  } else { updateHud(true); musicForZone(true); }
  busy = false;
}
// Brücke bauen (kleine Filmszene)
async function bridgeScene(z) {
  busy = true;
  const b = BRIDGES[z];
  const mid = new THREE.Vector3((b.A.x + b.B.x) / 2, 1, (b.A.y + b.B.y) / 2);
  const from = fcam.look.clone();
  Music.play('book');
  await camMove(from, mid, 1400, 1.5);
  ISL[z + 1].open = true; openBridge(z, true);
  for (let k = 0; k < 4; k++) setTimeout(() => Audio.play('build'), k * 800);
  setTimeout(() => { Audio.play('fanfare'); confetti(innerWidth / 2, innerHeight * 0.45, 120); }, 3000);
  await wait(3300);
  await talk(phrase('zoneDone', z * 4), { top: true });
  await camMove(mid, player.pos.clone(), 1200, 1);
  fcam.override = null;
  musicForZone(true);
  updateHud(true);
  busy = false;
}
function camMove(a, b, ms, zoom) {
  return new Promise((res) => {
    const t0 = performance.now(), z0 = fcam.zoom;
    fcam.override = (fc) => {
      const k = Math.min(1, (performance.now() - t0) / ms), e = easeInOut(k);
      fc.look.lerpVectors(a, b, e); fc.zoom = lerp(z0, zoom, e);
      fc.pos.copy(fc.look).add(fc.off());
      if (k >= 1) { fc.override = (f2) => { f2.pos.copy(f2.look).add(f2.off()); }; res(); }
    };
  });
}
async function champion(kind = 'letters') {
  busy = true;
  await swirl();
  // alle Freunde treffen sich auf dem Festplatz der Blumenwiese
  player.stop(); player.place(PARTY.x, PARTY.z + 0.6, 0); fcam.snap(player.pos); updateHud(true);
  crs.forEach((c, k) => {
    const inner = k % 2 === 0, idx = Math.floor(k / 2);
    const r = inner ? 2.7 : 4.4, a = (idx / 14) * Math.PI * 2 + (inner ? 0 : 0.22);
    const far = 9 + (k % 5) * 1.4, fa = a + 0.5;
    const fx = PARTY.x + Math.cos(fa) * far, fz = PARTY.z + Math.sin(fa) * far;
    c.tgt = null; c.frozen = true; c.noticed = true;
    c.pos.set(fx, terrainH(fx, fz), fz);
    c.party = { a, r, w: inner ? 0.55 : -0.42, t: -k * 0.05, off: (k * 0.37) % 4 };
  });
  Music.play('battle');
  player.rig.emote = 'happy';
  // Kamera: näher heran und langsam hin und her schwenken
  const look = player.pos.clone(), t0 = performance.now(), z0 = fcam.zoom;
  fcam.override = (fc) => {
    const t = (performance.now() - t0) / 1000, e = easeInOut(Math.min(1, t / 1.2));
    fc.look.copy(look); fc.zoom = lerp(z0, 0.92, e);
    const o = fc.off(), th = Math.sin(t * 0.32) * 0.55, cs = Math.cos(th), sn = Math.sin(th);
    fc.pos.set(look.x + o.x * cs + o.z * sn, look.y + o.y, look.z - o.x * sn + o.z * cs);
  };
  await wait(1800);
  Audio.play('fanfare');
  for (let k = 0; k < 6; k++) setTimeout(() => confetti(0, 0, 60, { rain: true, stars: 0.6 }), k * 1100);
  await talk(phrase(CH[kind].phrase, 0), { top: true });
  await wait(5000);
  hideBubble();
  await champCard(kind);
  player.rig.emote = '';
  await swirl();
  crs.forEach((c) => { c.party = null; c.frozen = false; c.emote = ''; c.emoteT = 0; if (!c.follow) { c.pos.copy(c.home); c.pos.y = terrainH(c.home.x, c.home.z); } else { c.pos.set(player.pos.x - 1.2, 0, player.pos.z - 1.2); } });
  fcam.override = null; fcam.zoom = 1; fcam.snap(player.pos);
  musicForZone(true);
  busy = false;
}
// Urkunden: Buchstaben, Wörter, Wörter bauen
const CH = {
  letters: { phrase: 'champion', ar: 'بَطَلُ الحُرُوف', t: 'champ', tro: '🏆' },
  words: { phrase: 'championW', ar: 'بَطَلُ الكَلِمَات', t: 'champW', tro: '📚' },
  master: { phrase: 'championM', ar: 'نَجْمُ الكَلِمَات', t: 'champM', tro: '👑' },
};
// Urkunde mit allen 28 Freunden
async function champCard(kind = 'letters') {
  const K = CH[kind];
  $('champT').textContent = state.lang === 'ar' ? '' : tr(K.t); $('champAr').textContent = K.ar; $('champTro').textContent = K.tro;
  const g = $('champGrid'); g.innerHTML = '';
  LETTERS.forEach((L, i) => {
    const b = el('button', '', `<img src="${portrait(i)}" alt=""><span class="ar">${kind === 'letters' ? L.ch : CREATURES[i].word}</span>`);
    wire(b, () => { Speech.stop(); Speech.say(L.name, 'ar'); const c = crs[i]; c.emote = 'dance'; c.emoteT = 1.2; }, { silent: true });
    g.appendChild(b);
  });
  $('champ').classList.remove('hide');
  Audio.play('fanfare');
  confetti(innerWidth / 2, innerHeight * 0.25, 90, { stars: 0.7 });
  const sayIt = () => { Speech.stop(); talk(phrase(K.phrase, 0), { top: true }); };
  $('champSay').onclick = () => { Audio.play('click'); sayIt(); };
  await new Promise((res) => { $('champOk').onclick = () => { Audio.play('click'); res(); }; });
  Speech.stop(); hideBubble();
  $('champ').classList.add('hide');
}

// ---------------- Anzeige ----------------
let hudZone = -1;
function updateHud(force) {
  const z = islandOf(player.pos);
  $('starN').textContent = state.stars;
  $('bookN').textContent = state.caught.length;
  $('bDaily').classList.toggle('hide', !dailyOpen(state));
  if (z === hudZone && !force) return;
  hudZone = z;
  const Z = ZONES[z];
  $('zoneName').innerHTML = (state.lang === 'ar' ? '' : `<span>${state.lang === 'de' ? Z.de : Z.en}</span>`) + `<span class="ar">${Z.ar}</span>`;
  const sl = $('slots'); sl.innerHTML = '';
  for (let k = 0; k < 4; k++) {
    const i = z * 4 + k, got = state.caught.includes(i);
    const s = el('button', 'slot' + (got ? ' got' : ''), (got ? `<img src="${portrait(i)}" alt="">` : '') + `<span class="l ar">${LETTERS[i].ch}</span>`);
    wire(s, () => { Speech.stop(); Speech.say(LETTERS[i].name, 'ar'); if (got) { const c = crs[i]; c.emote = 'happy'; c.emoteT = 1.2; c.heartT = 1.2; } }, { silent: true });
    sl.appendChild(s);
  }
}
let musicZone = -1;
function musicForZone(force) {
  const z = islandOf(player.pos);
  if (z === musicZone && !force) return;
  musicZone = z;
  if (mode === 'world' || mode === 'title') Music.play(z === 6 ? 'night' : z === 5 ? 'dusk' : 'day');
}
function openBookUI() { if (busy) return; Speech.stop(); hideBubble(); mode = 'book'; openBook(G); }

// ---------------- Titel und Figurenwahl ----------------
function showTitle() {
  mode = 'title';
  wire($('bShare'), () => openShare(state));
  wire($('bInstall'), () => install()); refreshInstallBtn();
  $('title').classList.remove('hide');
  wire($('bPlay'), async () => {
    Audio.ensure(); Speech.unlock();
    $('title').classList.add('hide');
    const go = () => { if (state.avatar < 0) pickAvatar(true); else enterWorld(); };
    if (!state.voiceHelpSeen && arabicMissing()) {
      // Android: leise prüfen, ob die Sprach-App Arabisch trotzdem kann
      if (isAndroid) await Speech.probeAr();
      if (arabicMissing()) { state.voiceHelpSeen = true; save(); openVoiceHelp(state, { first: true, onClose: go }); return; }
    }
    go();
  });
}
function pickAvatar(first) {
  mode = 'title';
  const box = $('pickCards'); box.innerHTML = '';
  [0, 1, 2].forEach((k) => {
    const c = el('button', 'card', `<img src="${portrait(k, 'a')}" alt="">`);
    wire(c, () => {
      state.avatar = k; save();
      core.scene.remove(player.rig.root); disposeTree(player.rig.root);
      const pos = player.pos.clone(), yaw = player.yaw;
      player.rig = makeKid(k); core.scene.add(player.rig.root); player.place(pos.x, pos.z, yaw);
      $('pick').classList.add('hide');
      Audio.play('sparkle');
      if (first) enterWorld(); else { mode = 'world'; $('hud').classList.remove('hide'); }
    });
    box.appendChild(c);
  });
  $('pick').classList.remove('hide');
  talk({ ar: 'مَنْ أَنْتَ؟', hl: tr('who') });
}
async function enterWorld() {
  $('title').classList.add('hide'); $('pick').classList.add('hide');
  mode = 'world'; busy = true;
  Music.play('day'); musicZone = -1;
  $('hud').classList.remove('hide'); updateHud(true);
  const from = titleLook.clone();
  fcam.pos.copy(core.camera.position); fcam.look.copy(from);
  await camMove(from, player.pos.clone(), 1600, 1);
  fcam.override = null;
  busy = false;
  musicForZone(true);
  if (!state.seenIntro) {
    state.seenIntro = true; save();
    player.rig.emote = 'wave';
    await talk(phrase('welcome', 0));
    player.rig.emote = '';
  }
}
const titleLook = new THREE.Vector3(ISL[0].x, 1, ISL[0].z);
function titleCam(dt) {
  const a = T * 0.06;
  core.camera.position.set(titleLook.x + Math.sin(a) * 34, 20, titleLook.z + Math.cos(a) * 34);
  core.camera.lookAt(titleLook.x, 0, titleLook.z);
  fcam.pos.copy(core.camera.position);
}

// ---------------- Eltern-Menü ----------------
let holdT = null;
function setupParent() {
  const b = $('bParent'), circ = b.querySelector('circle');
  const start = (e) => { e.stopPropagation(); circ.style.transition = 'stroke-dashoffset 1.4s linear'; circ.style.strokeDashoffset = '0'; holdT = setTimeout(() => { reset(); openParent(); }, 1400); };
  const reset = () => { clearTimeout(holdT); circ.style.transition = 'none'; circ.style.strokeDashoffset = '176'; };
  b.addEventListener('pointerdown', start); b.addEventListener('pointerup', reset); b.addEventListener('pointerleave', reset); b.addEventListener('pointercancel', reset);
  b.addEventListener('click', (e) => { e.stopPropagation(); toast(state.lang === 'de' ? 'Für Eltern: gedrückt halten' : 'Parents: press and hold'); });
}
function openParent() {
  if (busy) return;
  release(); if (player) player.stop();
  const de = state.lang === 'de';
  const L = (en, d) => (de ? d : en);
  const arV = Speech.voices.ar;
  const seg = (key, opts) => `<div class="seg">${opts.map(([v, t]) => `<button data-k="${key}" data-v="${v}" class="${String(state[key]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  $('parentC').innerHTML = `
    <h2>⚙️ ${L('For parents', 'Für Eltern')}</h2>
    <div class="grp"><div class="lbl">${L('Helper language', 'Hilfssprache')}</div>${seg('lang', [['de', 'Deutsch'], ['en', 'English'], ['ar', 'عربي فقط']])}
      <div class="note">${L('Arabic letters and words are always spoken in Arabic. The helper language explains the games.', 'Arabische Buchstaben und Wörter werden immer arabisch gesprochen. Die Hilfssprache erklärt die Spiele.')}</div></div>
    <div class="grp"><div class="lbl">${L('Voice', 'Stimme')}</div>${seg('voice', [[true, L('On', 'An')], [false, L('Off', 'Aus')]])} ${seg('slow', [[false, L('Normal speed', 'Normal')], [true, L('Slow', 'Langsam')]])}
      <div class="lbl" style="margin-top:8px">${L('Speak helper language too', 'Hilfssprache mitsprechen')}</div>${seg('helper', [[false, L('Arabic only', 'Nur Arabisch')], [true, L('Arabic + helper', 'Arabisch + Hilfe')]])}
      <div class="note">${arV ? '✅ ' + L('Arabic voice: ', 'Arabische Stimme: ') + arV.name + ' (' + arV.lang + ')' : Speech.arOk ? '✅ ' + L('Arabic voice: works through the phone\'s speech app', 'Arabische Stimme: funktioniert über die Sprach-App des Handys') : '⚠️ ' + L('No Arabic voice found on this device. iPad: Settings › Accessibility › Spoken Content › Voices › Arabic (download a voice). Android: install Google Speech Services with Arabic.', 'Keine arabische Stimme auf diesem Gerät gefunden. iPad: Einstellungen › Bedienungshilfen › Gesprochene Inhalte › Stimmen › Arabisch (Stimme laden). Android: Google Sprachdienste mit Arabisch installieren.')}</div>
      <div class="seg" style="margin-top:6px"><button id="pTest">🔊 ${L('Test Arabic', 'Arabisch testen')}</button>${state.lang === 'ar' ? '' : `<button id="pTestH">🔊 ${L('Test helper voice', 'Hilfsstimme testen')}</button>`}<button id="pFixAudio">🔧 ${L('Fix sound', 'Ton reparieren')}</button><button id="pVoiceHelp">🛠️ ${L('Help: install Arabic voice', 'Hilfe: arabische Stimme installieren')}</button></div></div>
    <div class="grp"><div class="lbl">${L('Music and sounds', 'Musik und Geräusche')}</div>${seg('music', [[true, '🎵 ' + L('On', 'An')], [false, '🎵 ' + L('Off', 'Aus')]])} ${seg('sfx', [[true, '🔔 ' + L('On', 'An')], [false, '🔔 ' + L('Off', 'Aus')]])}</div>
    <div class="grp"><div class="lbl">${L('Graphics', 'Grafik')}</div>${seg('quality', [['auto', 'Auto'], ['high', L('High', 'Hoch')], ['medium', L('Medium', 'Mittel')], ['low', L('Low', 'Niedrig')]])}
      <div class="note">${L('Current', 'Aktuell')}: ${core.quality}. ${L('"Low" saves battery.', '„Niedrig“ spart Akku.')}</div></div>
    <div class="grp"><div class="lbl">${L('Progress', 'Fortschritt')}: ${state.caught.length}/28 ${L('letters', 'Buchstaben')}, ⭐ ${state.stars}</div>
      <div class="seg"><button id="pAvatar">🧒 ${L('Change player', 'Spielfigur ändern')}</button><button id="pUnlock">🌉 ${L('Open all islands', 'Alle Inseln öffnen')}</button><button id="pShare">📤 ${L('Share game', 'Spiel teilen')}</button><button id="pReset" class="danger">🗑️ ${L('Start over', 'Neu anfangen')}</button></div></div>
    <div class="grp"><div class="lbl">${L('Learning progress', 'Lernstand')}</div>
      <div class="mgrid">${LETTERS.map((x, i) => `<span class="m${mastery(state, i)}" title="${x.tr}: ${state.stats[i] ? state.stats[i].r + ' ✓ / ' + state.stats[i].w + ' ✗' : '–'}">${x.ch}</span>`).join('')}</div>
      <div class="note"><b class="key m3"></b>${L('solid', 'sitzt')} <b class="key m2"></b>${L('learning', 'lernt')} <b class="key m1"></b>${L('shaky', 'wackelt')} <b class="key m0"></b>${L('not practised', 'noch nicht geübt')}<br>${L('The daily challenge (🎁) repeats the shaky letters first.', 'Die Tagesaufgabe (🎁) wiederholt zuerst die wackeligen Buchstaben.')}</div></div>
    <div class="grp"><div class="lbl">${L('Break reminder', 'Pause-Erinnerung')}</div>${seg('limit', [[0, L('Off', 'Aus')], [15, '15 min'], [30, '30 min'], [45, '45 min']])}</div>
    <div class="grp"><div class="lbl">${L('Backup', 'Spielstand sichern')}</div>
      <div class="seg"><button id="pExport">💾 ${L('Copy backup code', 'Sicherungscode kopieren')}</button><button id="pImport">📥 ${L('Restore from code', 'Aus Code wiederherstellen')}</button></div>
      <textarea id="pCode" class="code hide" rows="3" spellcheck="false" placeholder="HARFI1.…"></textarea>
      <div class="note">${L('Keep the code somewhere safe: with it you can move progress to another device.', 'Den Code gut aufheben: damit zieht der Spielstand auf ein anderes Gerät um.')}</div></div>
    <div class="grp"><div class="lbl">App</div>
      <div class="seg">${isStandalone() ? '' : `<button id="pInstall">📲 ${L('Install on this device', 'Auf diesem Gerät installieren')}</button>`}<button id="pUpdate">🔄 ${L('Check for updates', 'Nach Updates suchen')}</button></div>
      <div class="note">${isStandalone() ? '✅ ' + L('Installed. ', 'Installiert. ') : ''}${L('Updates come automatically from GitHub when the device is online.', 'Updates kommen automatisch von GitHub, sobald das Gerät online ist.')} ${L('Version', 'Version')}: <span id="pVer">…</span></div></div>
    <div class="grp note">Harfimon · 3D: three.js · ${L('Font', 'Schrift')}: Baloo Bhaijaan 2 (SIL Open Font License) · ${L('All characters are original.', 'Alle Figuren sind eigene Entwürfe.')}</div>
    <div style="text-align:center;margin-top:10px"><button class="btn green" id="pClose">✓</button></div>`;
  $('parent').classList.remove('hide');
  const P = $('parentC');
  P.querySelectorAll('[data-k]').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k; let v = b.dataset.v; if (v === 'true') v = true; else if (v === 'false') v = false; else if (k === 'limit') { v = +v; played = 0; }
    state[k] = v; save(); applySettings();
    if (k === 'quality') { if (v === 'auto') { state.autoQ = null; save(); autoQ.slow = 0; autoQ.wait = 3; } const q = v === 'auto' ? pickAutoQuality() : v; core.setQuality(q); }
    if (k === 'lang') updateHud(true);
    Audio.play('click'); openParent();
  }));
  P.querySelector('#pTest').onclick = () => { Speech.stop(); const was = Speech.arOk; Speech.say('أَهْلًا! أَنَا أَرْنَب.', 'ar').then(() => { if (Speech.arOk !== was && !$('parent').classList.contains('hide')) openParent(); }); };
  const pth = P.querySelector('#pTestH'); if (pth) pth.onclick = () => { Speech.stop(); Speech.say(L('Hello! This is the helper voice.', 'Hallo! Das ist die Hilfsstimme.'), state.lang); };
  P.querySelector('#pAvatar').onclick = () => { $('parent').classList.add('hide'); $('hud').classList.add('hide'); pickAvatar(false); };
  P.querySelector('#pUnlock').onclick = () => { state.unlockAll = true; save(); refreshIslands(false); Audio.play('build'); toast('🌉 ✓'); };
  P.querySelector('#pShare').onclick = () => openShare(state);
  P.querySelector('#pFixAudio').onclick = () => { Audio.rebuild(); Speech.reset(); Music.stop(); musicForZone(true); Audio.play('sparkle'); toast('🔧 ✓ ' + L('Sound restarted', 'Ton neu gestartet')); };
  P.querySelector('#pVoiceHelp').onclick = () => { Audio.play('click'); openVoiceHelp(state, { onClose: () => openParent() }); };
  const pi = P.querySelector('#pInstall'); if (pi) pi.onclick = () => { Audio.play('click'); install(); };
  P.querySelector('#pUpdate').onclick = () => { Audio.play('click'); checkNow(); };
  currentVersion().then((v) => { const e = P.querySelector('#pVer'); if (e) e.textContent = v; });
  let resetArm = false;
  P.querySelector('#pReset').onclick = (e) => {
    if (!resetArm) { resetArm = true; e.target.textContent = L('Really? Tap again', 'Wirklich? Nochmal tippen'); return; }
    try { localStorage.removeItem(SAVE_KEY); } catch (err) { /* kein Speicher */ }
    location.reload();
  };
  const code = P.querySelector('#pCode');
  P.querySelector('#pExport').onclick = async () => {
    Audio.play('click');
    code.value = exportCode(state); code.classList.remove('hide'); code.select();
    try { await navigator.clipboard.writeText(code.value); toast('✓ ' + L('Copied', 'Kopiert')); } catch (e) { /* dann von Hand kopieren */ }
  };
  P.querySelector('#pImport').onclick = () => {
    Audio.play('click');
    if (code.classList.contains('hide') || !code.value.trim()) { code.value = ''; code.classList.remove('hide'); code.focus(); return; }
    const s = importCode(code.value, state.lang);
    if (!s) { toast('⚠️ ' + L('This code is not valid', 'Dieser Code ist ungültig')); return; }
    if (!confirm(L(`Replace progress with ${s.caught.length}/28 letters and ${s.stars} stars?`, `Spielstand ersetzen durch ${s.caught.length}/28 Buchstaben und ${s.stars} Sterne?`))) return;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); location.reload(); } catch (e) { toast('⚠️'); }
  };
  P.querySelector('#pClose').onclick = () => { Audio.play('click'); $('parent').classList.add('hide'); };
}

// ---------------- Pause-Erinnerung ----------------
let played = 0, hiddenAt = 0, resting = false;
function checkRest(raw) {
  if (document.hidden || resting) return;
  played += Math.min(1, raw);
  if (!state.limit || played < state.limit * 60 || mode !== 'world' || busy) return;
  resting = true; release(); player.stop(); pdown = null;
  $('rest').classList.remove('hide');
  talk(phrase('rest', 0), { top: true });
}
function endRest() { resting = false; played = 0; $('rest').classList.add('hide'); }

// ---------------- Hauptschleife ----------------
let critters = null, ambT = 4, nightK = 0;
let last = performance.now(), porT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now; T += dt;
  checkRest(raw);
  if (mode === 'world' || mode === 'title') {
    if (mode === 'world') {
      player.update(dt);
      if (chasing && !player.path.length) release(); // unterwegs stecken geblieben
      fcam.update(player.pos, dt);
      updateHud(false); musicForZone(false);
      idleT += dt; if (player.moving) idleT = Math.min(idleT, 0);
      updateGuide();
    } else titleCam(dt);
    updateCreatures(dt, mode === 'world');
    updateRings(dt);
    const f = mode === 'title' ? titleLook : player.pos;
    world.update(dt, T, f);
    stars.position.copy(core.camera.position);
    const nx = f.x;
    nightK = smooth(262, 312, nx) * 0.45 + smooth(336, 362, nx) * 0.55;
    core.setTime(nightK);
    if (critters) critters.root.visible = core.quality !== 'tiny';
    if (critters && core.quality !== 'tiny') { critters.update(dt, f, nightK); critters.spark(dt, player.pos, mode === 'world' && player.moving); }
    if (mode === 'world' && !busy && (ambT -= dt) < 0) { ambT = 5 + Math.random() * 7; Audio.play(nightK > 0.5 ? 'crickets' : 'chirp'); }
    core.follow(f);
    OCC.on.value = mode === 'world' ? 1 : 0; OCC.cam.value.copy(core.camera.position); OCC.tgt.value.copy(player.pos).y += 0.8;
    if (mode === 'world') updateFade(core.camera.position, OCC.tgt.value, dt, islandOf(player.pos));
    core.render();
    // Porträts im Leerlauf vorbereiten
    porT += dt; if (porT > 0.7 && mode === 'world' && !busy) { porT = 0; for (let i = 0; i < 28; i++) if (!hasPortrait(i)) { portrait(i); break; } }
    autoQuality(raw, dt);
  } else if (mode === 'arena') { arena.update(dt); core.render(arena.scene, arena.camera); }
  else if (mode === 'show') { show.update(dt); core.render(show.scene, show.camera); }
}

// ---------------- Start ----------------
window.addEventListener('resize', () => { if (!core) return; core.resize(); if (arena) arena.frame(); if (show) show.frame(); });
const cv = $('c');
cv.addEventListener('pointerdown', onDown); window.addEventListener('pointermove', onMove); window.addEventListener('pointerup', onUp); window.addEventListener('pointercancel', onUp);
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) { hiddenAt = Date.now(); Speech.stop(); Music.pause(); } else { if (hiddenAt && Date.now() - hiddenAt > 5 * 60000) endRest(); Speech.reset(); Audio.ensure(); Music.resume(); } });
wire($('bBook'), () => openBookUI());
wire($('bDaily'), () => playDaily());
wire($('stars'), () => { if (busy || mode !== 'world') return; release(); player.stop(); openShop(state, () => { wearHat(player.rig, state.hat); save(); updateHud(); }); });
{ // Pause beenden: wie das Eltern-Menü nur durch langes Drücken
  let t = null; const b = $('restOk'), stop = () => clearTimeout(t);
  b.addEventListener('pointerdown', () => { t = setTimeout(() => { Audio.play('sparkle'); endRest(); }, 1400); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => b.addEventListener(n, stop));
}
// Grafik-Kontext verloren (kommt auf Handys vor): nach der Wiederherstellung neu laden, der Spielstand ist gesichert
$('c').addEventListener('webglcontextrestored', () => location.reload());
// Browser bitten, den Spielstand nicht von sich aus zu löschen
try { navigator.storage?.persist?.().catch(() => {}); } catch (e) { /* nicht überall vorhanden */ }
setupParent(); setupLevelMenu();
// Schaltfläche "Buch" im Buch zurück
// in eingebetteten Seiten (z. B. Vorschau-Rahmen) kann schon der Zugriff auf serviceWorker scheitern
try { if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !params.has('nosw')) setupUpdates(() => mode, () => state.lang); } catch (e) { /* ohne Offline-Speicher weiter */ }

// Testzugang
window.HM = {
  homes: () => crs.map((c) => ({ i: c.i, x: c.pos.x, z: c.pos.z, hx: c.home.x, hz: c.home.z, h: terrainH(c.home.x, c.home.z), col: inCollider(c.home.x, c.home.z, 0.5), walk: walkable(c.home.x, c.home.z) })),
  G, state, crs, get mode() { return mode; }, get busy() { return busy; },
  encounter: (i) => startEncounter(i), tap, player: () => player,
  faders: FADERS, audio: Audio, speech: Speech, playDaily, friendMenu: (i) => friendMenu(crs[i]), stage: (i, st) => playStage(i, st), setLvl(n) { for (let i = 0; i < 28; i++) state.lvl[i] = n; save(); }, checkChamps,
  champCard(k) { return champCard(k); },
  place(x, z, yaw = 0) { player.stop(); player.place(x, z, yaw); fcam.snap(player.pos); updateHud(true); },
  teleport(z) { const s = ISL[z]; player.place(s.x - 3, s.z + 6, Math.PI); fcam.snap(player.pos); updateHud(true); },
  catchAll(n = 28) { for (let i = 0; i < n; i++) if (!state.caught.includes(i)) state.caught.push(i); fixLevels(); save(); refreshIslands(false); refreshSigns(); updateHud(true); },
  enterWorld, openBook: openBookUI, core: () => core, abort: abortEncounter, enc: () => currentEncounter(),
};
boot().catch((e) => { console.error(e); $('load').innerHTML = '<div style="color:#fff;font-size:24px;padding:20px;text-align:center">Sorry – 3D graphics could not start on this device.<br><small>' + (e && e.message) + '</small></div>'; });
