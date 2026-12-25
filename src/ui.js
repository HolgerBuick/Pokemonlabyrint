// Oberflächen-Helfer: Texte, Sprechblase, Konfetti, Übergänge, Porträtbilder
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Speech, Audio } from './audio.js';
import { buildCreature, animate } from './creatures.js';
import { buildAvatar, animateAvatar } from './player.js';
import { LETTERS, CREATURES, PHRASES, PRAISE } from './data.js';
import { pick, wait, disposeTree } from './util.js';
import { wearHat } from './hats.js';

export const $ = (id) => document.getElementById(id);
export const CFG = { lang: 'en', helper: false };
// nur Arabisch sprechen (Standard); die Hilfssprache steht dann nur als Text darunter
export const arOnly = () => CFG.lang === 'ar' || !CFG.helper; // Hilfssprache: en, de oder ar (nur Arabisch)

const UI = {
  sub: { en: 'Letter Islands', de: 'Buchstaben-Inseln', ar: 'جُزُرُ الحُرُوف' },
  who: { en: 'Who are you?', de: 'Wer bist du?', ar: 'مَنْ أَنْتَ؟' },
  book: { en: 'Letter Book', de: 'Buchstabenbuch', ar: '' },
  newFriend: { en: 'New friend!', de: 'Neuer Freund!', ar: 'صَدِيقٌ جَدِيد!' },
  friend: { en: 'Friend', de: 'Freund', ar: 'صَدِيق' },
  sounds: { en: 'Sounds', de: 'Laute', ar: 'الأَصْوَات' },
  forms: { en: 'Letter shapes', de: 'Buchstabenformen', ar: 'الأَشْكَال' },
  words: { en: 'Words', de: 'Wörter', ar: 'كَلِمَات' },
  alone: { en: 'alone', de: 'allein', ar: 'وَحْدَهُ' }, start: { en: 'start', de: 'Anfang', ar: 'أَوَّل' }, middle: { en: 'middle', de: 'Mitte', ar: 'وَسَط' }, end: { en: 'end', de: 'Ende', ar: 'آخِر' },
  trace: { en: 'Trace', de: 'Nachfahren', ar: 'اُرْسُمْ' },
  walk: { en: 'Walk with me', de: 'Lauf mit mir', ar: 'تَعَالَ مَعِي' },
  pops: { en: 'Pop!', de: 'Platzen!', ar: '' },
  champ: { en: 'Letter Champion!', de: 'Buchstaben-Champion!', ar: '' },
  champW: { en: 'Word Champion!', de: 'Wörter-Champion!', ar: '' },
  champM: { en: 'Word Star!', de: 'Wort-Star!', ar: '' },
  level: { en: 'Level', de: 'Level', ar: 'مُسْتَوَى' },
  lv1: { en: 'Letters', de: 'Buchstaben', ar: 'حُرُوف' },
  lv2: { en: 'Words', de: 'Wörter', ar: 'كَلِمَات' },
  lv3: { en: 'Build', de: 'Bauen', ar: 'رَكِّبْ' },
  lv4: { en: 'Memory', de: 'Memory', ar: 'ذَاكِرَة' },
  daily: { en: 'Challenge of the day', de: 'Tagesaufgabe', ar: 'تَحَدِّي اليَوْم' },
  play: { en: 'Play', de: 'Spielen', ar: 'اِلْعَبْ' },
  forms2: { en: 'Shapes', de: 'Formen', ar: 'الأَشْكَال' },
  shop: { en: 'Star shop', de: 'Sternenladen', ar: 'دُكَّانُ النُّجُوم' },
  lvLocked: { en: 'First finish the Words level!', de: 'Schaffe zuerst das Wörter-Level!', ar: '' },
};
export function tr(k) { const e = UI[k]; if (!e) return k; return e[CFG.lang] ?? e.en; }
export function letterTr(i) { return LETTERS[i].tr; }
export function crName(i) { const c = CREATURES[i]; return CFG.lang === 'de' ? c.de : c.en; }

// Satz zusammensetzen
export function phrase(key, i, extra = {}) {
  const P = PHRASES[key], L = LETTERS[i] || {}, C = CREATURES[i] || {};
  const v = { name: C.word, word: C.word, def: L.def, snd: L.snd, tr: C.tr, L: L.tr, snd2: L.tr, ...extra };
  const fill = (s) => (s || '').replace(/\{(\w+)\}/g, (m, k) => v[k] ?? '');
  return { ar: fill(P.ar), hl: fill(P[CFG.lang] ?? P.en) };
}

// ---------------- Sprechen + Sprechblase ----------------
let bubT = null;
export function bubble(ar, hl, o = {}) {
  const b = $('bubble');
  $('bubAr').textContent = ar || ''; $('bubAr').style.display = ar ? '' : 'none';
  $('bubHl').textContent = CFG.lang === 'ar' ? '' : hl || ''; $('bubHl').style.display = hl && CFG.lang !== 'ar' ? '' : 'none';
  b.classList.toggle('top', !!o.top);
  b.classList.add('show');
  clearTimeout(bubT);
  if (o.hold !== true) bubT = setTimeout(() => b.classList.remove('show'), o.ms ?? 4200);
}
export function hideBubble() { $('bubble').classList.remove('show'); }
// talk: zeigt Text und spricht ihn. arSay: arabischer Teil, der zusätzlich gesprochen wird
export async function talk(t, o = {}) {
  bubble(t.ar, t.hl, { top: o.top, hold: true });
  Audio.duck(true);
  try {
    if (arOnly()) { if (t.ar) await Speech.say(t.ar, 'ar'); else if (t.arSay) await Speech.say(t.arSay, 'ar'); }
    else {
      if (o.arFirst && t.arSay) await Speech.say(t.arSay, 'ar');
      if (t.hl) await Speech.say(t.hl, CFG.lang);
      if (!o.arFirst && t.arSay) await Speech.say(t.arSay, 'ar');
    }
  } finally {
    Audio.duck(false);
    clearTimeout(bubT); bubT = setTimeout(hideBubble, o.linger ?? 1600);
  }
}
export function sayAr(text) { return Speech.say(text, 'ar'); }
export function praise() {
  const ar = pick(PRAISE.ar), hl = pick(PRAISE[CFG.lang] || PRAISE.en);
  bubble(ar, CFG.lang === 'ar' ? '' : hl, { ms: 1800 });
  return Speech.say(ar, 'ar');
}

// ---------------- Toast ----------------
let toastT = null;
export function toast(html, ms = 2200) {
  const t = $('toast'); t.innerHTML = html; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms);
}

// ---------------- Übergänge ----------------
let swirlT = null;
export function swirl() {
  const s = $('swirl'); s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
  clearTimeout(swirlT); swirlT = setTimeout(() => s.classList.remove('go'), 1150);
  Audio.play('whoosh');
  return wait(520);
}
export function flash(ms = 250) { const f = $('flash'); f.style.opacity = 1; setTimeout(() => (f.style.opacity = 0), ms); }

// ---------------- Konfetti ----------------
const conf = { parts: [], run: false };
export function confetti(x, y, n = 60, o = {}) {
  const cv = $('confetti'), W = innerWidth, H = innerHeight;
  const cw = Math.round(W * devicePixelRatio), ch = Math.round(H * devicePixelRatio);
  if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
  const cols = o.cols || ['#ffd23f', '#ff6fa8', '#3f9dff', '#4cd07d', '#b277ff', '#ff8a3d'];
  for (let i = 0; i < n; i++) {
    const a = o.rain ? Math.PI / 2 : Math.random() * Math.PI * 2, sp = o.rain ? 1 + Math.random() * 2 : 4 + Math.random() * 9;
    conf.parts.push({ x: o.rain ? Math.random() * W : x, y: o.rain ? -20 - Math.random() * H * 0.5 : y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (o.rain ? 0 : 5), r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4, s: 7 + Math.random() * 9, c: cols[i % cols.length], life: o.rain ? 400 : 120 + Math.random() * 60, star: Math.random() < (o.stars ?? 0.3) });
  }
  if (!conf.run) { conf.run = true; conf.last = 0; requestAnimationFrame(confStep); }
}
function confStep(now) {
  // zeitbasiert (k = Anzahl 60-Hz-Schritte), damit es auf langsamen Geräten nicht ewig dauert
  const k = conf.last ? Math.min(4, Math.max(0.25, (now - conf.last) / 16.67)) : 1; conf.last = now;
  const damp = Math.pow(0.985, k);
  const cv = $('confetti'), c = cv.getContext('2d'), d = devicePixelRatio;
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
  conf.parts = conf.parts.filter((p) => p.life > 0 && p.y < innerHeight + 40);
  for (const p of conf.parts) {
    p.life -= k; p.vy += 0.25 * k; p.vx *= damp; p.vy *= damp; p.x += p.vx * k; p.y += p.vy * k; p.r += p.vr * k;
    c.save(); c.translate(p.x, p.y); c.rotate(p.r); c.fillStyle = p.c; c.globalAlpha = Math.min(1, p.life / 30);
    if (p.star) { c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, rr = k % 2 ? p.s * 0.45 : p.s; c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.fill(); }
    else c.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    c.restore();
  }
  if (conf.parts.length) requestAnimationFrame(confStep); else { conf.run = false; c.clearRect(0, 0, cv.width, cv.height); }
}

// ---------------- Porträts (eigener kleiner Renderer) ----------------
let pr = null;
const cache = new Map();
function portraitKit() {
  if (pr) return pr;
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const r = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(256, 256, false); r.toneMapping = THREE.NeutralToneMapping; r.setClearColor(0x000000, 0);
  const s = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.6;
  s.add(new THREE.HemisphereLight('#e8f6ff', '#b0a080', 1.3));
  const d = new THREE.DirectionalLight('#fff4e0', 2.4); d.position.set(2, 4, 5); s.add(d);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  pr = { r, s, cam, cv };
  return pr;
}
export function portrait(i, kind = 'c', hat = '') {
  const key = kind + i + hat; if (cache.has(key)) return cache.get(key);
  const k = portraitKit();
  let rig;
  if (kind === 'a') { rig = buildAvatar(i); wearHat(rig, hat); rig.emote = 'wave'; for (let n = 0; n < 30; n++) animateAvatar(rig, 0.02, false); }
  else { rig = buildCreature(i); for (let n = 0; n < 20; n++) animate(rig, 0.016, { lookY: 0 }); }
  const root = rig.root; root.rotation.y = kind === 'a' ? 0.25 : 0.42; k.s.add(root);
  const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const span = Math.max(size.y, size.x * 1.05) * 1.12;
  const dist = span / 2 / Math.tan((15 * Math.PI) / 180);
  k.cam.position.set(ctr.x, ctr.y + span * 0.08, ctr.z + dist); k.cam.lookAt(ctr.x, ctr.y, ctr.z);
  k.r.render(k.s, k.cam);
  const url = k.cv.toDataURL('image/png');
  k.s.remove(root);
  disposeTree(root);
  cache.set(key, url);
  return url;
}
export function hasPortrait(i, kind = 'c') { return cache.has(kind + i); }

// Knopfdruck-Ton und kleines Wackeln
export function wire(el, fn, o = {}) {
  el.addEventListener('pointerdown', (e) => { el.classList.add('press'); });
  el.addEventListener('pointerup', () => el.classList.remove('press'));
  el.addEventListener('pointerleave', () => el.classList.remove('press'));
  el.addEventListener('click', (e) => { e.stopPropagation(); if (!o.silent) Audio.play('click'); fn(e); });
}
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
