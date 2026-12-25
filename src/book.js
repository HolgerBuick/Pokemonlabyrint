// Buchstabenbuch: Übersicht aller 28 Buchstaben und Detailseite mit 3D-Figur
import * as THREE from 'three';
import { buildCreature, animate } from './creatures.js';
import { LETTERS, CREATURES, WORDS2, ZONES, zoneOf, letterForms } from './data.js';
import { $, el, CFG, tr, crName, portrait, hasPortrait, wire, talk, phrase, bubble, hideBubble, toast } from './ui.js';
import { Speech, Audio, Music } from './audio.js';
import { PAL } from './world.js';
import { lerp, disposeTree } from './util.js';
import { mastery, hasSticker } from './progress.js';
import { canHear } from './encounter.js';
import { wordsOf, picHTML, wordName } from './words.js';

const STICKERS = ['🌼', '🐫', '🍎', '🐚', '🦁', '🌴', '🌙'];
const ZCOL = ['#4cd07d', '#f2b84b', '#ff7a5a', '#3fc3ff', '#d9b13d', '#2f9e4a', '#7a6bff'];

export class Showcase {
  constructor(core) {
    this.core = core;
    const s = (this.scene = new THREE.Scene());
    s.environment = core.env; s.environmentIntensity = 0.65;
    s.background = new THREE.Color('#ffe9b8');
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
    s.add(new THREE.HemisphereLight('#fff6e8', '#c9a06a', 1.3));
    const d = new THREE.DirectionalLight('#fff4e0', 2.3); d.position.set(3, 6, 5); d.castShadow = true; d.shadow.mapSize.set(1024, 1024);
    Object.assign(d.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 20 }); s.add(d);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.36, 48), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 }));
    ped.position.y = -0.18; ped.receiveShadow = true; s.add(ped); this.ped = ped;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.33, 0.07, 10, 64), new THREE.MeshStandardMaterial({ color: '#ffd23f', roughness: 0.3, metalness: 0.5 }));
    ring.rotation.x = Math.PI / 2; s.add(ring); this.ring = ring;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: '#ffdd9a', roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.36; floor.receiveShadow = true; s.add(floor);
    this.cr = null; this.spin = 0; this.st = { emote: '' }; this.until = 0; this.t = 0; this.drag = null;
  }
  show(idx) {
    if (this.cr) { this.scene.remove(this.cr.root); disposeTree(this.cr.root); }
    this.cr = buildCreature(idx); this.scene.add(this.cr.root); this.cr.root.rotation.y = 0.5; this.spin = 0.5;
    this.ped.material.color.set(PAL[zoneOf(idx)].g1);
    this.frame();
  }
  frame() {
    const w = this.core.size.w, h = this.core.size.h, portrait = w < h || w < 700;
    const cam = this.camera; cam.aspect = w / h; cam.fov = portrait ? 40 : 30;
    const ch = this.cr ? this.cr.h || 1.2 : 1.2;
    cam.position.set(0, 1.0 + ch * 0.4, 4.6 + ch * 1.1); cam.lookAt(0, ch * 0.45, 0);
    cam.clearViewOffset();
    if (portrait) cam.setViewOffset(w, h, 0, h * 0.24, w, h); else cam.setViewOffset(w, h, w * 0.24, 0, w, h);
    cam.updateProjectionMatrix();
  }
  emote(e, sec) { this.st.emote = e; this.until = this.t + sec; }
  update(dt) {
    this.t += dt;
    if (this.until && this.t > this.until) { this.st.emote = ''; this.until = 0; }
    if (!this.cr) return;
    if (!this.drag) this.spin += dt * 0.35;
    this.cr.root.rotation.y = lerp(this.cr.root.rotation.y, this.spin, Math.min(1, dt * 8));
    animate(this.cr, dt, { ...this.st, lookY: 0 });
  }
}

// ---------------- Buch ----------------
export function openBook(G) {
  const grid = $('grid'); grid.innerHTML = '';
  const caught = G.state.caught;
  $('bookT').textContent = tr('book'); $('bookCnt').textContent = `${caught.length}/28`;
  const imgs = [];
  // Sticker je Insel: verdient, wenn alle vier Buchstaben sicher sitzen
  const row = el('div', 'stickers');
  ZONES.forEach((z, k) => {
    const got = hasSticker(G.state, k);
    const s = el('button', 'sticker' + (got ? ' got' : ''), STICKERS[k]);
    s.style.setProperty('--z', ZCOL[k]);
    wire(s, () => {
      Speech.stop(); Speech.say(z.ar, 'ar');
      const name = CFG.lang === 'de' ? z.de : z.en, sure = [0, 1, 2, 3].filter((n) => mastery(G.state, k * 4 + n) === 3).length;
      bubble(z.ar, got ? `${name} 🏅` : `${name}: ${sure}/4 💪`, { ms: 2600 });
    });
    row.appendChild(s);
  });
  grid.appendChild(row);
  LETTERS.forEach((L, i) => {
    const got = caught.includes(i);
    const c = el('button', 'lc' + (got ? '' : ' no'));
    c.innerHTML = `<div class="bg"></div><img alt=""><span class="L ar">${L.ch}</span><span class="w ar">${got ? CREATURES[i].word : '؟'}</span><span class="zc" style="background:${ZCOL[zoneOf(i)]}"></span>${got ? `<span class="lv">${'⭐'.repeat(Math.max(1, G.state.lvl[i] | 0))}</span>` : ''}${got && mastery(G.state, i) === 3 ? '<span class="ok">💪</span>' : ''}`;
    const img = c.querySelector('img');
    if (hasPortrait(i)) img.src = portrait(i); else imgs.push([i, img]);
    wire(c, () => {
      if (got) openDetail(G, i);
      else {
        Speech.stop(); Speech.say(L.name, 'ar');
        const z = ZONES[zoneOf(i)];
        bubble(L.name, CFG.lang === 'de' ? `Finde mich: ${z.de}!` : `Find me: ${z.en}!`, { ms: 2600 });
      }
    });
    grid.appendChild(c);
  });
  $('book').classList.remove('hide'); $('hud').classList.add('hide');
  Music.play('book');
  // Bilder nach und nach erzeugen
  let k = 0;
  const step = () => { if ($('book').classList.contains('hide')) return; if (k >= imgs.length) return; const [i, img] = imgs[k++]; img.src = portrait(i); requestAnimationFrame(step); };
  requestAnimationFrame(step);
  $('bookBack').onclick = () => { Audio.play('click'); closeBook(G); };
  if (!G.state.seenBook) { G.state.seenBook = true; G.save(); talk({ ar: 'كِتَابُ الحُرُوف', hl: CFG.lang === 'de' ? 'Das ist dein Buchstabenbuch. Hier wohnen deine Freunde.' : 'This is your letter book. Your friends live here.' }); }
}
export function closeBook(G) { $('book').classList.add('hide'); $('detail').classList.add('hide'); Speech.stop(); hideBubble(); G.backToWorld(); }

// ---------------- Detailseite ----------------
export function openDetail(G, i) {
  const L = LETTERS[i], C = CREATURES[i], lv = Math.max(1, G.state.lvl[i] | 0), ws = wordsOf(i).slice(0, 8);
  G.show.show(i); G.setMode('show');
  $('book').classList.add('hide');
  const P = $('detPanel'); P.scrollTop = 0;
  const F = letterForms(i);
  const hlFirst = (w) => { const chars = [...w]; let k = 1; while (k < chars.length && /[ً-ْٰ]/.test(chars[k])) k++; return `<span class="hl">${chars.slice(0, k).join('')}</span>${chars.slice(k).join('')}`; };
  const fl = [tr('alone'), tr('start'), tr('middle'), tr('end')];
  P.innerHTML = `
    <div class="hd"><div class="bigL ar">${L.ch}</div><div><div class="nmA ar">${L.name}</div><div class="nmE">${L.tr} · ${'⭐'.repeat(lv)}</div></div><button class="btn round blue" id="dSay">🔊</button></div>
    <div class="acts"><button class="btn pink" id="dTrace">✍️ ${tr('trace')}</button><button class="btn green" id="dPlay">🎮</button><button class="btn white" id="dSounds">👂 ${tr('sounds')}</button><button class="btn white" id="dForms">🔗 ${tr('forms2')}</button><button class="btn blue" id="dWords">🖼️ ${tr('lv2')}</button><button class="btn ${lv >= 2 ? 'pink' : 'white'}" id="dBuild">${lv >= 2 ? '🧩' : '🔒'} ${tr('lv3')}</button><button class="btn ${lv >= 2 ? 'blue' : 'white'}" id="dMem">${lv >= 2 ? '🃏' : '🔒'} ${tr('lv4')}</button><button class="btn white" id="dWalk">🐾 ${tr('walk')}</button></div>
    <h3>🔤 ${tr('sounds')}</h3><div class="chips">${L.sounds.map((s, k) => `<button class="chip ar" data-s="${k}">${s}</button>`).join('')}</div>
    <h3>✏️ ${tr('forms')}</h3><div class="chips">${F.map((f, k) => (!L.c && (k === 1 || k === 2)) ? '' : `<button class="chip ar" data-f="${k}">${f}<small>${fl[k]}</small></button>`).join('')}</div>
    <h3>💬 ${tr('words')} <small>${ws.length}</small></h3><div class="chips">
      ${ws.map((v, k) => `<button class="chip word ar" data-w="${k}"><span class="e">${picHTML(v, portrait)}</span><span>${hlFirst(v.w)}</span></button>`).join('')}
    </div>`;
  wire(P.querySelector('#dSay'), () => { Speech.stop(); Speech.say(L.name, 'ar'); G.show.emote('happy', 1.2); });
  P.querySelectorAll('[data-s]').forEach((b) => wire(b, () => { Speech.stop(); Speech.say(L.sounds[+b.dataset.s], 'ar', { rate: 0.85 }); }, { silent: true }));
  P.querySelectorAll('[data-f]').forEach((b) => wire(b, () => { Speech.stop(); Speech.say(L.name, 'ar'); }, { silent: true }));
  P.querySelectorAll('[data-w]').forEach((b) => wire(b, () => {
    Speech.stop(); const v = ws[+b.dataset.w];
    if (v.c != null) { G.show.emote('happy', 1.4); Audio.play('cry', C.cry); }
    Speech.say(v.w, 'ar'); bubble(v.w, v.c != null ? `${v.tr} – ${crName(i)}` : wordName(v, CFG.lang), { ms: 2200 });
  }, { silent: true }));
  wire(P.querySelector('#dTrace'), () => G.practice(i, ['trace']));
  wire(P.querySelector('#dPlay'), () => G.practice(i, null));
  wire(P.querySelector('#dSounds'), () => {
    if (!canHear()) { Audio.play('wrong'); toast('🔇 ' + (CFG.lang === 'de' ? 'Dafür braucht es die arabische Stimme' : 'This needs the Arabic voice')); return; }
    G.practice(i, ['harakat', 'harakat', 'harakat']);
  });
  wire(P.querySelector('#dForms'), () => G.practice(i, ['forms', 'forms', 'forms']));
  wire(P.querySelector('#dWords'), () => G.stage(i, 2));
  wire(P.querySelector('#dBuild'), () => { if (lv < 2) { Audio.play('wrong'); toast('🔒 ' + tr('lvLocked')); } else G.stage(i, 3); });
  wire(P.querySelector('#dMem'), () => { if (lv < 2) { Audio.play('wrong'); toast('🔒 ' + tr('lvLocked')); } else G.stage(i, 4); });
  const walk = P.querySelector('#dWalk');
  if (G.state.follower === i) walk.style.opacity = 0.5;
  wire(walk, () => { G.setFollower(i); walk.style.opacity = 0.5; G.show.emote('happy', 1.5); Audio.play('heart'); toast(`🐾 ${C.tr}`); });
  $('detail').classList.remove('hide');
  $('detBack').onclick = () => { Audio.play('click'); $('detail').classList.add('hide'); Speech.stop(); hideBubble(); G.setMode('book'); openBook(G); };
  Speech.stop(); Speech.say(L.name, 'ar'); G.show.emote('happy', 1.2); Audio.play('cry', C.cry);
}
