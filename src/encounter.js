// Begegnung: Bühne, Lernspiele (3 Herzen), Freundschaftsball, Freundeskarte
import * as THREE from 'three';
import { buildCreature, animate } from './creatures.js';
import { buildAvatar, animateAvatar } from './player.js';
import { arenaDecor, PAL } from './world.js';
import { LETTERS, CREATURES, WORDS2, SIMILAR, zoneOf, letterForms } from './data.js';
import { $, el, CFG, arOnly, talk, phrase, praise, bubble, hideBubble, confetti, flash, portrait, wire, tr, crName, toast } from './ui.js';
import { Speech, Audio, Music } from './audio.js';
import { M, drawLetter, FONT } from './models.js';
import { VOCAB, stageWords, uniquePics, picHTML, wordName } from './words.js';
import { shuffle, pick, wait, nextFrame, clamp, lerp, easeOutBack, easeInOut, easeOut, disposeTree } from './util.js';
import { note, DAILY_STARS, dayKey } from './progress.js';

export const ABORT = new Error('abort');

// ---------------- Bühne ----------------
const SKY = [
  ['#58b4ff', '#d6f0ff'], ['#7cc8ff', '#ffe9c4'], ['#6cc0ff', '#e3f6d8'], ['#4fb0ff', '#c8f2ff'],
  ['#8ac6ff', '#ffe6b0'], ['#ff9f7a', '#ffd9a8'], ['#1b1f5e', '#5a4fb0'],
];
export class Arena {
  constructor(core) {
    this.core = core;
    const s = (this.scene = new THREE.Scene());
    s.environment = core.env; s.environmentIntensity = 0.6;
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, uTime: { value: 0 }, uStars: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 bot; uniform float uTime; uniform float uStars; varying vec3 vP;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
        void main(){ float k = smoothstep(-0.05, 0.6, vP.y); vec3 c = mix(bot, top, k);
          vec3 q = floor(vP * 180.0); float st = step(0.996, h(q)) * uStars * smoothstep(0.05, 0.3, vP.y) * (0.6 + 0.4*sin(uTime*3.0 + h(q+1.0)*20.0));
          c += vec3(st);
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide, depthWrite: false,
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 16), this.skyMat); s.add(sky);
    this.hemi = new THREE.HemisphereLight('#e2f4ff', '#89b86a', 1.2); s.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight('#fff1d8', 2.4)); sun.position.set(5, 9, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 }); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
    s.add(sun);
    // Plattform
    this.plat = new THREE.Group(); s.add(this.plat);
    this.platTop = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.58, 0.3, 64), new THREE.MeshStandardMaterial({ color: '#9be07a', roughness: 0.9 }));
    this.platTop.position.y = 0.15; this.platTop.receiveShadow = true; this.platTop.castShadow = true; this.plat.add(this.platTop);
    this.platRim = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.07, 10, 64), new THREE.MeshStandardMaterial({ color: '#fff3c4', roughness: 0.5 }));
    this.platRim.rotation.x = Math.PI / 2; this.platRim.position.y = 0.3; this.plat.add(this.platRim);
    this.platY = 0.3;
    // Glitzer
    const n = 70, pos = new Float32Array(n * 3); this.sp = [];
    for (let i = 0; i < n; i++) this.sp.push({ x: (Math.random() - 0.5) * 9, y: Math.random() * 5, z: (Math.random() - 0.5) * 6 - 1, v: 0.2 + Math.random() * 0.4, p: Math.random() * 6 });
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,250,200,.8)'); gr.addColorStop(1, 'rgba(255,240,150,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64);
    this.pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#fff6c0' }));
    this.pts.frustumCulled = false; s.add(this.pts);
    this.decor = null; this.cr = null; this.t = 0; this.orb = null; this.crState = { emote: '' }; this.emoteUntil = 0;
  }
  setup(zone, idx, avatarKind) {
    const s = this.scene;
    if (this.decor) { s.remove(this.decor); disposeTree(this.decor); }
    this.decor = arenaDecor(zone); s.add(this.decor);
    const P = PAL[zone];
    this.platTop.material.color.set(P.g1).offsetHSL(0, 0.08, -0.02);
    this.skyMat.uniforms.top.value.set(SKY[zone][0]); this.skyMat.uniforms.bot.value.set(SKY[zone][1]); this.skyMat.uniforms.uStars.value = zone === 6 ? 1 : 0;
    const night = zone === 6;
    this.hemi.intensity = night ? 0.9 : 1.2; this.sun.intensity = night ? 1.2 : 2.4; this.sun.color.set(night ? '#b9c3ff' : zone === 5 ? '#ffd2a0' : '#fff1d8');
    this.hemi.color.set(night ? '#9aa0ff' : '#e2f4ff');
    this.setCreature(idx);
    this.crState = { emote: '' }; this.crScale = 0.001; this.cr.root.scale.setScalar(0.001);
    if (this.orb) { s.remove(this.orb); this.orb = null; }
    this.frame();
  }
  setCreature(idx) {
    if (this.cr) { this.plat.remove(this.cr.root); disposeTree(this.cr.root); }
    this.cr = buildCreature(idx); this.cr.root.position.y = this.platY; this.cr.root.rotation.y = -0.2; this.plat.add(this.cr.root);
  }
  frame() {
    const w = this.core.size.w, h = this.core.size.h, portrait = w < h;
    const cam = this.camera; cam.aspect = w / h; cam.fov = portrait ? 52 : 40;
    const ch = this.cr ? this.cr.h || 1.2 : 1.2;
    const d = portrait ? 0.92 : 0.86;
    this.camBase = new THREE.Vector3(1.3 * d, (1.25 + ch * 0.55) * d, (3.5 + ch * 1.25) * d);
    cam.position.copy(this.camBase);
    this.camLook = new THREE.Vector3(0, 0.3 + ch * 0.5, 0);
    cam.lookAt(this.camLook);
    cam.clearViewOffset();
    cam.setViewOffset(w, h, 0, h * (portrait ? 0.1 : 0.12), w, h);
    cam.updateProjectionMatrix();
  }
  emote(e, sec = 1.2) { this.crState.emote = e; this.emoteUntil = this.t + sec; }
  update(dt) {
    this.t += dt; const t = this.t;
    if (this.crState.emote && this.emoteUntil && t > this.emoteUntil) { this.crState.emote = ''; this.emoteUntil = 0; }
    if (this.cr) {
      const st = { ...this.crState, lookY: 0 };
      if (Speech.speaking && this.talking && !st.emote) st.emote = 'talk';
      animate(this.cr, dt, st);
      const s = this.cr.root.scale.x, target = this.crScale;
      if (Math.abs(s - target) > 0.001) this.cr.root.scale.setScalar(lerp(s, target, Math.min(1, dt * 9)));
    }
    const p = this.pts.geometry.attributes.position;
    this.sp.forEach((q, i) => { q.y += q.v * dt; if (q.y > 5) q.y = 0; p.setXYZ(i, q.x + Math.sin(t + q.p) * 0.3, q.y, q.z); });
    p.needsUpdate = true;
    this.skyMat.uniforms.uTime.value = t;
    if (this.orbUpd) this.orbUpd(dt);
    if (this.camBase) { this.camera.position.set(this.camBase.x + Math.sin(t * 0.25) * 0.2, this.camBase.y + Math.sin(t * 0.33) * 0.05, this.camBase.z); this.camera.lookAt(this.camLook); }
  }
  screenPos(v) { const p = v.clone().project(this.camera); return { x: (p.x * 0.5 + 0.5) * this.core.size.w, y: (-p.y * 0.5 + 0.5) * this.core.size.h }; }
}

// ---------------- Freundschaftsball ----------------
function makeOrb() {
  const g = new THREE.Group();
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const c = cv.getContext('2d');
  const cols = ['#ff5a7a', '#ff9f3d', '#ffd23f', '#4cd07d', '#3fb0ff', '#9a6bff'];
  for (let k = 0; k < 12; k++) { c.fillStyle = cols[k % 6]; c.fillRect((k * 512) / 12, 0, 512 / 12 + 1, 256); }
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 1, 0, 1); c.fillRect(0, 0, 512, 22); c.fillRect(0, 234, 512, 22);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 40, 28), new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, emissive: '#ffffff', emissiveIntensity: 0 }));
  const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.05 : 0.115; i ? st.lineTo(Math.cos(a) * r, Math.sin(a) * r) : st.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  const sg = new THREE.ExtrudeGeometry(st, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }); sg.center();
  const star = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#ffe066', emissive: '#ffb000', emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.5 }));
  star.position.z = 0.165;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 })); cap.position.y = 0.165; cap.scale.y = 0.5;
  g.add(ball, star, cap);
  g.userData = { core: ball, star };
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// ---------------- Auswahl der Ablenker ----------------
function simGroup(i) { return SIMILAR.find((g) => g.includes(i)) || [i]; }
function distractors(i, n, level, pool) {
  const sim = simGroup(i).filter((k) => k !== i);
  const all = shuffle((pool || [...Array(28).keys()]).filter((k) => k !== i));
  const out = [];
  if (level >= 2 && sim.length && Math.random() < 0.75) out.push(pick(sim));
  for (const k of all) { if (out.length >= n) break; if (out.includes(k)) continue; if (level < 2 && sim.includes(k)) continue; if (out.some((o) => simGroup(o).includes(k))) continue; out.push(k); }
  for (const k of all) { if (out.length >= n) break; if (!out.includes(k)) out.push(k); }
  return out;
}

// ---------------- Ablauf ----------------
let E = null;
export function currentEncounter() { return E; }
function guard() { if (!E || E.aborted) throw ABORT; }
// noch dieselbe, laufende Begegnung? (für verzögerte Aktionen: nach ✕ darf nichts mehr passieren)
const alive = (me) => E === me && !me.aborted;
// „Versuch es nochmal“ – aber nicht, wenn inzwischen richtig geantwortet oder abgebrochen wurde
function retryHint(i, solved) { const me = E; setTimeout(() => { if (alive(me) && !solved()) talk(phrase('tryAgain', i)); }, 900); }
// Hör-Aufgaben nur, wenn das Gerät überhaupt Arabisch sprechen kann (sonst wären sie unlösbar)
export const canHear = () => Speech.on && (Speech.hasAr() || !Speech.list.length);
// Lernstand merken
function score(i, ok) { note(E.G.state, i, ok); E.G.save(); }
function gameRoot(on = true) { const g = $('game'); g.innerHTML = ''; document.body.classList.toggle('ingame', on); return g; }
function mkPrompt(html) { const p = el('div', 'panel', html); p.id = 'prompt'; $('game').appendChild(p); return p; }
function setHearts(n) { document.querySelectorAll('#encTop .heart').forEach((h, k) => h.classList.toggle('on', k < n)); }

export async function runEncounter(G, idx, o = {}) {
  const A = G.arena;
  E = { aborted: false, idx, G, level: o.level ?? zoneOf(idx), wrong: 0, stars: 0, cancel: null, stage: o.stage || 1 };
  const myE = E;
  $('enc').classList.remove('hide'); $('hud').classList.add('hide'); document.body.classList.add('inenc');
  const second = pick(canHear() ? ['pop', 'listen', 'picture'] : ['pop', 'picture']);
  const rounds = o.daily ? dailyRounds(o.daily)
    : o.stage === 4 ? [{ k: 'wMemory' }] : o.stage >= 2 ? stageRounds(idx, o.stage)
    : (o.rounds || ['match', second, 'trace']).map((k) => (k === 'harakat' && !canHear() ? 'match' : k));
  $('encTop').innerHTML = rounds.map(() => '<div class="heart">❤️</div>').join('');
  setHearts(0); gameRoot(false);
  $('bExit').onclick = () => { Audio.play('click'); abort(); };
  A.setup(zoneOf(idx), idx, G.state.avatar);
  G.setMode('arena');
  Music.play('battle');
  try {
    await wait(350); guard();
    // Auftritt
    A.crScale = 1; A.emote('surprise', 1.0); Audio.play('cry', CREATURES[idx].cry); Audio.play('sparkle');
    await wait(900); guard();
    const L = LETTERS[idx], C = CREATURES[idx];
    if (o.daily) {
      await talk(phrase('dIntro', idx), { linger: 1200 }); guard();
    } else if (o.stage >= 2) {
      showLetterSign(idx);
      await talk(phrase(o.stage === 2 ? 'wIntro' : o.stage === 4 ? 'mIntro' : 'bIntro', idx), { linger: 1200 }); guard();
    } else if (!o.practice) {
      A.talking = true;
      const h = phrase('hello', idx);
      await talk({ ar: h.ar, hl: h.hl, arSay: C.word }); guard();
      showLetterSign(idx);
      const m = phrase('myLetter', idx);
      await talk({ ar: m.ar, hl: m.hl, arSay: L.name }); guard();
      A.talking = false;
      await talk(phrase('letsPlay', idx)); guard();
    } else { showLetterSign(idx); await Speech.say(L.name, 'ar'); guard(); }
    // Runden (Buchstaben: drei, Wörter und Bauen: vier)
    for (let r = 0; r < rounds.length; r++) {
      guard();
      const kind = typeof rounds[r] === 'string' ? rounds[r] : rounds[r].k, wd = rounds[r].w;
      // Tagesaufgabe: jede Runde hat ihren eigenen Buchstaben und Freund
      const li = rounds[r].i ?? idx;
      if (o.daily && li !== A.letter) { A.setCreature(li); E.level = zoneOf(li); }
      A.letter = li;
      if (kind === 'wPic') await gameWord(idx, 'pic', wd);
      else if (kind === 'wHear') await gameWord(idx, 'hear', wd);
      else if (kind === 'wFirst') await gameWord(idx, 'first', wd);
      else if (kind === 'wBuild') await gameBuild(idx, wd);
      else if (kind === 'wMemory') await gameMemory(idx);
      else if (kind === 'match' || kind === 'listen' || kind === 'picture') await gameChoice(li, kind);
      else if (kind === 'harakat') await gameHarakat(li);
      else if (kind === 'forms') await gameForms(li);
      else if (kind === 'pop') await gamePop(li);
      else if (kind === 'trace') await gameTrace(li);
      guard();
      setHearts(r + 1); Audio.play('heart'); A.emote('happy', 1.6); E.stars++;
      G.addStars(1);
      await wait(900); guard();
    }
    gameRoot(false);
    if (o.daily) {
      G.state.daily = dayKey(); G.addStars(DAILY_STARS);
      await friendCard(idx, G, { title: `${tr('daily')}  🎁`, sub: `+${E.stars + DAILY_STARS} ⭐`, phrase: 'levelUp' });
      return { done: true };
    }
    if (o.stage === 4) {
      G.addStars(2);
      await friendCard(idx, G, { title: `${tr('lv4')}!  🃏`, sub: '+3 ⭐', phrase: 'levelUp' });
      return { done: true, stage: 4 };
    }
    if (o.stage >= 2) {
      const gain = G.levelUp(idx, o.stage);
      await friendCard(idx, G, { title: `${tr('level')} ${o.stage}!  ${'⭐'.repeat(o.stage)}`, sub: `+${E.stars + gain} ⭐`, phrase: 'levelUp' });
      return { done: true, stage: o.stage };
    }
    if (o.practice) { await talk({ ar: 'أَحْسَنْتَ!', hl: CFG.lang === 'de' ? 'Super geübt!' : 'Great practice!' }); return { done: true }; }
    // Ball werfen
    await catchSequence(idx); guard();
    await friendCard(idx, G);
    return { caught: true };
  } catch (e) {
    if (e !== ABORT) console.error(e);
    return { caught: false, aborted: true };
  } finally {
    if (E === myE) E = null;
    Speech.stop(); hideBubble(); gameRoot(false);
    $('enc').classList.add('hide'); $('card').classList.add('hide'); document.body.classList.remove('inenc');
  }
}
export function abort() { if (!E) return; E.aborted = true; Speech.stop(); if (E.cancel) E.cancel(); }

// kleines Schild mit dem Buchstaben über der Bühne
function showLetterSign(idx) {
  const p = mkPrompt(`<span class="big ar">${LETTERS[idx].ch}</span><button class="btn round blue spk">🔊</button>`);
  wire(p.querySelector('.spk'), () => Speech.say(LETTERS[idx].name, 'ar'));
}

// Hilfsfunktion: Promise, das bei Abbruch abgelehnt wird
function playable(setup) {
  return new Promise((res, rej) => {
    let done = false;
    const finish = (v) => { if (done) return; done = true; cleanup && cleanup(); E && (E.cancel = null); res(v); };
    let cleanup = null;
    E.cancel = () => { if (done) return; done = true; cleanup && cleanup(); rej(ABORT); };
    cleanup = setup(finish);
  });
}

// --------- Spiel 1/2/5: Auswahl (Buchstabe sehen / hören / Bild) ---------
async function gameChoice(i, mode) {
  const g = gameRoot(), L = LETTERS[i], n = E.level >= 3 ? 4 : 3;
  const others = distractors(i, n - 1, mode === 'picture' ? 0 : E.level);
  const items = shuffle([i, ...others]);
  let say;
  if (mode === 'match') {
    const p = mkPrompt(`<span class="big ar">${L.ch}</span><button class="btn round blue spk">🔊</button>`);
    say = () => talk({ ...phrase('find', i), arSay: L.name }, { linger: 3000 });
    wire(p.querySelector('.spk'), () => { Speech.stop(); say(); });
  } else if (mode === 'listen') {
    const p = mkPrompt(`<button class="btn round blue spk tapme" style="width:96px;height:96px;font-size:48px">🔊</button>`);
    say = async () => { const t = phrase('find', i); bubble('👂', t.hl); await Speech.say(arOnly() ? t.ar : t.hl, arOnly() ? 'ar' : CFG.lang); await Speech.say(L.name, 'ar'); await Speech.say(L.snd, 'ar'); };
    wire(p.querySelector('.spk'), () => { Speech.stop(); Speech.say(L.name, 'ar'); Speech.say(L.snd, 'ar'); });
  } else {
    const p = mkPrompt(`<span class="big ar">${L.ch}</span><button class="btn round blue spk">🔊</button>`);
    say = () => talk({ ...phrase('soundQ', i), arSay: L.snd }, { linger: 3000 });
    wire(p.querySelector('.spk'), () => { Speech.stop(); say(); });
  }
  const box = el('div', 'opts'); g.appendChild(box);
  const btns = items.map((k) => {
    const b = el('button', 'opt' + (mode === 'picture' ? ' pic' : ''));
    if (mode === 'picture') b.innerHTML = `<span>${WORDS2[k].e}</span>`;
    else b.innerHTML = `<span class="ar">${LETTERS[k].ch}</span>`;
    b.dataset.k = k; box.appendChild(b); return b;
  });
  say();
  let wrong = 0;
  await playable((finish) => {
    const on = (b) => async () => {
      const k = +b.dataset.k;
      if (b.classList.contains('right')) return;
      if (k === i) {
        const me = E;
        b.classList.add('right'); Speech.stop(); Audio.play('correct'); score(i, wrong === 0);
        const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 50);
        btns.forEach((o) => o !== b && o.classList.add('gone'));
        E.G.arena.emote('happy', 1.5);
        if (mode === 'picture') { bubble(WORDS2[i].w, (CFG.lang === 'de' ? WORDS2[i].de : WORDS2[i].en), { ms: 2400 }); await Speech.say(WORDS2[i].w, 'ar'); }
        else await Speech.say(LETTERS[i].name, 'ar');
        if (!alive(me)) return;
        await praise();
        finish();
      } else {
        wrong++; b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); Audio.play('wrong');
        E.G.arena.emote('no', 0.9);
        if (mode === 'picture') Speech.say(WORDS2[k].w, 'ar'); else Speech.say(LETTERS[k].name, 'ar');
        if (wrong >= 2) btns.find((o) => +o.dataset.k === i).classList.add('hint');
        if (wrong === 1) retryHint(i, () => !!box.querySelector('.right'));
      }
    };
    btns.forEach((b) => wire(b, on(b), { silent: true }));
    return () => {};
  });
}

// --------- Laut-Spiel: Fatha, Kasra oder Damma? (a – i – u) ---------
async function gameHarakat(i) {
  const g = gameRoot(), L = LETTERS[i], want = Math.floor(Math.random() * 3);
  const p = mkPrompt(`<button class="btn round blue spk tapme" style="width:96px;height:96px;font-size:48px">🔊</button>`);
  const hear = () => Speech.say(L.sounds[want], 'ar', { rate: 0.8 });
  wire(p.querySelector('.spk'), () => { Speech.stop(); hear(); });
  const box = el('div', 'opts'); g.appendChild(box);
  const btns = shuffle([0, 1, 2]).map((k) => { const b = el('button', 'opt', `<span class="ar">${L.sounds[k]}</span>`); b.dataset.k = k; box.appendChild(b); return b; });
  const t = phrase('harakat', i); talk({ ar: t.ar, hl: t.hl }, { linger: 1500 }); hear();
  let wrong = 0;
  await playable((finish) => {
    btns.forEach((b) => wire(b, async () => {
      if (box.querySelector('.right')) return;
      const k = +b.dataset.k;
      if (k === want) {
        const me = E;
        b.classList.add('right'); Speech.stop(); Audio.play('correct'); score(i, wrong === 0);
        const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 50);
        btns.forEach((x) => x !== b && x.classList.add('gone'));
        E.G.arena.emote('happy', 1.5);
        await hear(); if (!alive(me)) return;
        await praise(); finish();
      } else {
        wrong++; b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); Audio.play('wrong');
        E.G.arena.emote('no', 0.9);
        Speech.stop(); Speech.say(L.sounds[k], 'ar'); hear();
        if (wrong >= 2) btns.find((x) => +x.dataset.k === want).classList.add('hint');
      }
    }, { silent: true }));
    return () => {};
  });
}

// --------- Formen-Spiel: Wie sieht der Buchstabe am Anfang, in der Mitte oder am Ende aus? ---------
async function gameForms(i) {
  const g = gameRoot(), L = LETTERS[i], n = E.level >= 3 ? 4 : 3;
  // 1 = Anfang, 2 = Mitte, 3 = Ende; nicht verbindende Buchstaben ändern sich nur am Ende
  const pos = L.c ? pick([1, 2, 3]) : 3;
  const pool = [...Array(28).keys()].filter((k) => pos === 3 || LETTERS[k].c);
  const items = shuffle([i, ...distractors(i, n - 1, E.level, pool)]);
  const p = mkPrompt(`<span class="big ar">${L.ch}</span><button class="btn round blue spk">🔊</button>`);
  const say = () => talk({ ...phrase(['', 'formStart', 'formMiddle', 'formEnd'][pos], i), arSay: L.name }, { linger: 3000 });
  wire(p.querySelector('.spk'), () => { Speech.stop(); say(); });
  const box = el('div', 'opts'); g.appendChild(box);
  const btns = items.map((k) => { const b = el('button', 'opt', `<span class="ar">${letterForms(k)[pos]}</span>`); b.dataset.k = k; box.appendChild(b); return b; });
  say();
  let wrong = 0;
  await playable((finish) => {
    btns.forEach((b) => wire(b, async () => {
      if (box.querySelector('.right')) return;
      const k = +b.dataset.k;
      if (k === i) {
        const me = E;
        b.classList.add('right'); Speech.stop(); Audio.play('correct'); score(i, wrong === 0);
        const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 50);
        btns.forEach((x) => x !== b && x.classList.add('gone'));
        E.G.arena.emote('happy', 1.5);
        await Speech.say(L.name, 'ar'); if (!alive(me)) return;
        await praise(); finish();
      } else {
        wrong++; b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); Audio.play('wrong');
        E.G.arena.emote('no', 0.9);
        Speech.say(LETTERS[k].name, 'ar');
        if (wrong >= 2) btns.find((x) => +x.dataset.k === i).classList.add('hint');
        if (wrong === 1) retryHint(i, () => !!box.querySelector('.right'));
      }
    }, { silent: true }));
    return () => {};
  });
}

// --------- Wort-Spiele (Level 2 und 3) ---------
// Runden für eine Stufe: Stufe 2 = Bild finden / hören / Anfangsbuchstabe, Stufe 3 = Wörter bauen
function stageRounds(i, stage) {
  const ws = stageWords(i, stage, 4), W = (k) => ws[k % ws.length];
  // das Tier auf der Bühne nicht als Bildrätsel (zu leicht): dort lieber Anfangsbuchstabe
  const R = (k, w) => ({ k: w.kind === 'c' && (k === 'wPic' || k === 'wHear') ? 'wFirst' : k, w });
  const hear = canHear() ? 'wHear' : 'wPic';
  if (stage === 2) return shuffle(['wPic', hear, 'wFirst', 'wPic']).map((k, r) => R(k, W(r)));
  return [R('wBuild', W(0)), R(hear, W(3)), R('wBuild', W(1)), R('wBuild', W(2))];
}
// Tagesaufgabe: je Wackelbuchstabe eine Runde, abwechselnde Spielarten
function dailyRounds(letters) {
  const kinds = shuffle(['match', 'pop', 'picture', 'forms'].concat(canHear() ? ['listen', 'harakat'] : []));
  return letters.map((i, r) => ({ k: kinds[r % kinds.length], i }));
}
// Bilder als Antworten: gleiche Art (Tier, Emoji, Farbe, Zahl), damit das Bild nichts verrät
function wordOptions(target, n) {
  let pool = VOCAB.filter((v) => v.w !== target.w && v.kind === target.kind && v.first !== target.first);
  if (pool.length < n - 1) pool = VOCAB.filter((v) => v.w !== target.w && v.kind === target.kind);
  return shuffle([target, ...uniquePics(shuffle(pool), [target]).slice(0, n - 1)]);
}
async function gameWord(i, mode, w) {
  const g = gameRoot(), n = E.level >= 3 ? 4 : 3;
  const key = mode === 'pic' ? 'wPic' : mode === 'hear' ? 'wHear' : 'wFirst';
  const say = () => talk({ ...phrase(key, i, { w: w.w }), arSay: w.w }, { linger: 3000 });
  const p = mkPrompt(mode === 'pic' ? `<span class="wtxt ar">${w.w}</span><button class="btn round blue spk">🔊</button>`
    : mode === 'hear' ? `<button class="btn round blue spk tapme" style="width:96px;height:96px;font-size:48px">🔊</button>`
    : `<span class="wpic">${picHTML(w, portrait)}</span><span class="wtxt ar">${w.w}</span><button class="btn round blue spk">🔊</button>`);
  wire(p.querySelector('.spk'), () => { Speech.stop(); say(); });
  const items = mode === 'first' ? shuffle([w.first, ...distractors(w.first, n - 1, E.level)]) : wordOptions(w, n);
  const box = el('div', 'opts'); g.appendChild(box);
  const btns = items.map((it) => {
    const b = el('button', 'opt' + (mode === 'first' ? '' : ' pic'));
    if (mode === 'first') { b.innerHTML = `<span class="ar">${LETTERS[it].ch}</span>`; b.dataset.k = it; b.dataset.ok = it === w.first ? 1 : 0; }
    else { b.innerHTML = picHTML(it, portrait); b.dataset.k = VOCAB.indexOf(it); b.dataset.ok = it === w ? 1 : 0; }
    box.appendChild(b); return b;
  });
  say();
  let wrong = 0;
  await playable((finish) => {
    const on = (b) => async () => {
      if (b.classList.contains('right')) return;
      if (b.dataset.ok === '1') {
        const me = E;
        b.classList.add('right'); Speech.stop(); Audio.play('correct'); if (mode === 'first') score(w.first, wrong === 0);
        const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 50);
        btns.forEach((o) => o !== b && o.classList.add('gone'));
        E.G.arena.emote('happy', 1.5);
        bubble(w.w, wordName(w, CFG.lang), { ms: 2400 }); await Speech.say(w.w, 'ar');
        if (!alive(me)) return;
        await praise();
        finish();
      } else {
        wrong++; b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); Audio.play('wrong');
        E.G.arena.emote('no', 0.9);
        Speech.say(mode === 'first' ? LETTERS[+b.dataset.k].name : VOCAB[+b.dataset.k].w, 'ar');
        if (wrong >= 2) btns.find((o) => o.dataset.ok === '1').classList.add('hint');
        if (wrong === 1) retryHint(i, () => !!box.querySelector('.right'));
      }
    };
    btns.forEach((b) => wire(b, on(b), { silent: true }));
    return () => {};
  });
}
// Memory: Wort-Karten und Bild-Karten aufdecken und zusammenfinden
async function gameMemory(i) {
  const g = gameRoot(), ws = stageWords(i, 2, 4).slice(0, 4);
  const p = mkPrompt(`<span class="wtxt">🃏 ${tr('lv4')}</span>`);
  const cards = shuffle(ws.flatMap((w) => [{ w, t: 'w' }, { w, t: 'p' }]));
  const box = el('div', 'mem'); g.appendChild(box);
  const btns = cards.map((c) => { const b = el('button', 'mcard', '❓'); box.appendChild(b); return b; });
  let first = -1, lock = false, left = ws.length;
  const show = (k) => { const c = cards[k]; btns[k].classList.add('up'); btns[k].innerHTML = c.t === 'w' ? `<span class="ar">${c.w.w}</span>` : picHTML(c.w, portrait); };
  const hide = (k) => { btns[k].classList.remove('up'); btns[k].innerHTML = '❓'; };
  await playable((finish) => {
    btns.forEach((b, k) => wire(b, async () => {
      if (lock || b.classList.contains('up')) return;
      show(k); Speech.say(cards[k].w.w, 'ar');
      if (first < 0) { first = k; return; }
      const a = first; first = -1;
      if (cards[a].w === cards[k].w) {
        btns[a].classList.add('ok'); btns[k].classList.add('ok'); Audio.play('correct');
        const r = b.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 40);
        E.G.arena.emote('happy', 1.2);
        if (--left === 0) { const me = E; await wait(700); if (!alive(me)) return; await praise(); finish(); }
      } else {
        lock = true; Audio.play('wrong'); await wait(1100); hide(a); hide(k); lock = false;
      }
    }, { silent: true }));
    return () => {};
  });
}
// Wort bauen: Buchstaben in der richtigen Reihenfolge (von rechts nach links) antippen
async function gameBuild(i, w) {
  const g = gameRoot(), want = w.letters;
  const p = mkPrompt(`<span class="wpic">${picHTML(w, portrait)}</span><button class="btn round blue spk">🔊</button>`);
  const say = () => talk({ ...phrase('wBuild', i, { w: w.w }), arSay: w.w }, { linger: 3000 });
  wire(p.querySelector('.spk'), () => { Speech.stop(); say(); });
  const row = el('div', 'bslots'); g.appendChild(row);
  const slots = want.map(() => { const s = el('div', 'bslot'); row.appendChild(s); return s; });
  slots[0].classList.add('cur');
  const box = el('div', 'opts btiles'); g.appendChild(box);
  let order = shuffle(want.map((k, t) => t));
  for (let tries = 0; tries < 8 && order.every((t, q) => want[t] === want[q]); tries++) order = shuffle(order);
  const tiles = order.map((t) => { const b = el('button', 'opt tile', `<span class="ar">${LETTERS[want[t]].ch}</span>`); b.dataset.k = want[t]; box.appendChild(b); return b; });
  say();
  let pos = 0, wrong = 0;
  await playable((finish) => {
    tiles.forEach((b) => wire(b, async () => {
      if (b.classList.contains('used') || pos >= want.length) return;
      const k = +b.dataset.k;
      if (k === want[pos]) {
        b.classList.add('used'); wrong = 0; tiles.forEach((t) => t.classList.remove('hint'));
        slots[pos].classList.remove('cur'); slots[pos].classList.add('fill'); slots[pos].innerHTML = `<span class="ar">${LETTERS[k].ch}</span>`;
        Audio.play('pop'); Speech.stop(); Speech.say(LETTERS[k].snd, 'ar', { rate: 0.9 });
        pos++;
        if (pos < want.length) slots[pos].classList.add('cur');
        else {
          const me = E;
          await wait(450); if (!alive(me)) return;
          row.classList.add('done'); row.innerHTML = `<span class="bword ar">${w.w}</span>`;
          Audio.play('correct'); const r = row.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 60);
          E.G.arena.emote('happy', 1.5);
          bubble(w.w, wordName(w, CFG.lang), { ms: 2600 }); await Speech.say(w.w, 'ar');
          if (!alive(me)) return;
          await praise(); finish();
        }
      } else {
        wrong++; b.classList.remove('wrong'); void b.offsetWidth; b.classList.add('wrong'); Audio.play('wrong');
        Speech.say(LETTERS[k].name, 'ar');
        if (wrong >= 2) { const h = tiles.find((t) => !t.classList.contains('used') && +t.dataset.k === want[pos]); if (h) h.classList.add('hint'); }
        if (wrong === 1) retryHint(i, () => pos >= want.length);
      }
    }, { silent: true }));
    return () => {};
  });
}

// --------- Spiel 3: Blasen platzen lassen ---------
async function gamePop(i) {
  const g = gameRoot(), L = LETTERS[i], need = 4;
  const p = mkPrompt(`<span class="big ar">${L.ch}</span><button class="btn round blue spk">🔊</button>`);
  const cnt = el('div', 'panel', `0 / ${need}`); cnt.id = 'count'; g.appendChild(cnt);
  const say = () => talk({ ...phrase('pop', i), arSay: L.name }, { linger: 2500 });
  wire(p.querySelector('.spk'), () => { Speech.stop(); say(); });
  say();
  const others = distractors(i, 5, E.level);
  const W = () => innerWidth, H = () => innerHeight;
  const size = Math.round(Math.min(130, Math.max(96, Math.min(innerWidth, innerHeight) * 0.16)));
  let got = 0, misses = 0, bubs = [];
  await playable((finish) => {
    let raf = 0, last = performance.now(), ended = false;
    const spawn = (b, first) => {
      const targets = bubs.filter((q) => q !== b && q.k === i && !q.dead).length;
      b.k = targets < 2 || Math.random() < 0.4 ? i : pick(others);
      b.el.innerHTML = `<span class="ar">${LETTERS[b.k].ch}</span>`;
      const lanes = Math.max(3, Math.floor(W() / (size * 1.15))); b.lane = b.lane ?? (bubs.indexOf(b) % lanes); b.x = ((b.lane + 0.5) * W()) / lanes + (Math.random() - 0.5) * size * 0.2; b.y = first ? H() * (0.3 + ((bubs.indexOf(b) * 0.37) % 1) * 0.75) : H() + size + Math.random() * size;
      b.v = 38 + Math.random() * 32 + E.level * 4; b.ph = Math.random() * 6; b.dead = false;
      b.el.classList.remove('popd', 'no'); b.el.style.opacity = 1;
    };
    for (let n = 0; n < 8; n++) {
      const e = el('button', 'bub'); e.style.width = e.style.height = size + 'px'; e.style.fontSize = size * 0.6 + 'px';
      g.appendChild(e); const b = { el: e }; bubs.push(b); spawn(b, true);
      e.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation(); if (b.dead || ended) return;
        if (b.k === i) {
          b.dead = true; e.classList.add('popd'); Audio.play('pop'); confetti(b.x, b.y, 18, { stars: 0.5 });
          got++; cnt.textContent = `${got} / ${need}`; Speech.say(L.snd, 'ar');
          if (got >= need) { ended = true; const me = E; score(i, misses <= 1); setTimeout(async () => { if (!alive(me)) return; Audio.play('correct'); me.G.arena.emote('happy', 1.5); await praise(); finish(); }, 350); }
          else setTimeout(() => spawn(b), 700);
        } else { misses++; e.classList.remove('no'); void e.offsetWidth; e.classList.add('no'); Audio.play('wrong'); Speech.say(LETTERS[b.k].name, 'ar'); }
      });
    }
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      for (const b of bubs) {
        if (b.dead) continue;
        b.y -= b.v * dt; b.ph += dt * 1.6;
        const x = b.x + Math.sin(b.ph) * 10;
        if (b.y < -size) spawn(b);
        b.el.style.transform = `translate(${x - size / 2}px, ${b.y - size / 2}px)`;
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); };
  });
}

// --------- Spiel 4: Nachfahren ---------
export async function gameTrace(i, standalone) {
  const g = gameRoot(), L = LETTERS[i];
  const box = el('div', 'panel'); box.id = 'traceBox';
  const guide = document.createElement('canvas'), ink = document.createElement('canvas');
  const meter = el('div', '', '<i></i>'); meter.id = 'traceMeter';
  const dot = el('div'); dot.style.cssText = 'position:absolute;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;background:#4cd07d;border:4px solid #fff;box-shadow:0 0 0 4px #2a2040;pointer-events:none;animation:tapme 0.9s ease-in-out infinite';
  box.append(guide, ink, meter, dot); g.appendChild(box);
  const bar = el('div'); bar.id = 'traceBar';
  const bClr = el('button', 'btn round white', '↺'), bSay = el('button', 'btn round blue', '🔊');
  bar.append(bSay, bClr); g.appendChild(bar);
  const say = () => talk({ ...phrase('trace', i), arSay: L.name }, { linger: 2500 });
  wire(bSay, () => { Speech.stop(); say(); });
  await nextFrame();
  const S = box.clientWidth, dpr = Math.min(2, devicePixelRatio || 1), R = 120;
  for (const c of [guide, ink]) { c.width = c.height = Math.round(S * dpr); }
  const gc = guide.getContext('2d'), ic = ink.getContext('2d');
  gc.scale(dpr, dpr); ic.scale(dpr, dpr);
  gc.font = `800 100px ${FONT}`; gc.direction = 'rtl';
  const mm = gc.measureText(L.ch), gw = (mm.actualBoundingBoxLeft || 0) + (mm.actualBoundingBoxRight || 60), gh = (mm.actualBoundingBoxAscent || 60) + (mm.actualBoundingBoxDescent || 0);
  const fs = Math.min(S * 0.95, (S * 0.7) / (gw / 100), (S * 0.7) / (gh / 100));
  // Hilfslinien
  gc.fillStyle = '#fffdf6'; gc.fillRect(0, 0, S, S);
  gc.strokeStyle = 'rgba(63,157,255,.18)'; gc.lineWidth = 3; gc.setLineDash([10, 10]);
  for (const y of [0.3, 0.7]) { gc.beginPath(); gc.moveTo(20, S * y); gc.lineTo(S - 20, S * y); gc.stroke(); }
  gc.setLineDash([16, 12]);
  drawLetter(gc, L.ch, S / 2, S / 2, fs, '#ece6fa', '#b8acdf', 5);
  gc.setLineDash([]);
  // Maske
  const mc = document.createElement('canvas'); mc.width = mc.height = R; const mx = mc.getContext('2d', { willReadFrequently: true });
  drawLetter(mx, L.ch, R / 2, R / 2, fs * R / S, '#000');
  const md = mx.getImageData(0, 0, R, R).data, mask = [];
  let best = null, bestS = -1e9;
  for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) if (md[(y * R + x) * 4 + 3] > 120) { mask.push(y * R + x); const sc = x - y * 0.6; if (sc > bestS) { bestS = sc; best = [x, y]; } }
  if (best) { dot.style.left = (best[0] / R) * S + 'px'; dot.style.top = (best[1] / R) * S + 'px'; }
  // Teile des Buchstabens (Bogen und jeder Punkt): Punkte unterscheiden ب ت ث, sie dürfen nicht fehlen
  const parts = components(mask, R);
  // Ink-Abbild klein
  const kc = document.createElement('canvas'); kc.width = kc.height = R; const kx = kc.getContext('2d', { willReadFrequently: true });
  const brush = S * 0.1;
  say();
  await playable((finish) => {
    let drawing = false, lx = 0, ly = 0, hue = Math.random() * 360, lastCheck = 0, ended = false, len = 0;
    const pos = (e) => { const r = ink.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * S, ((e.clientY - r.top) / r.height) * S]; };
    const seg = (x0, y0, x1, y1) => {
      hue = (hue + Math.hypot(x1 - x0, y1 - y0) * 0.6) % 360;
      ic.strokeStyle = `hsl(${hue},90%,58%)`; ic.lineWidth = brush; ic.lineCap = ic.lineJoin = 'round';
      ic.beginPath(); ic.moveTo(x0, y0); ic.lineTo(x1, y1); ic.stroke();
      kx.strokeStyle = '#000'; kx.lineWidth = brush * R / S * 1.1; kx.lineCap = 'round';
      kx.beginPath(); kx.moveTo(x0 * R / S, y0 * R / S); kx.lineTo(x1 * R / S, y1 * R / S); kx.stroke();
      len += Math.hypot(x1 - x0, y1 - y0);
      if (len > 40) { len = 0; Audio.play('step'); }
    };
    const check = (final) => {
      const d = kx.getImageData(0, 0, R, R).data;
      let hit = 0, out = 0;
      for (const k of mask) if (d[k * 4 + 3] > 60) hit++;
      for (let k = 0; k < R * R; k++) if (d[k * 4 + 3] > 60 && md[k * 4 + 3] < 40) out++;
      const cov = hit / Math.max(1, mask.length);
      const missing = parts.find((part) => part.filter((k) => d[k * 4 + 3] > 60).length < part.length * 0.35);
      meter.firstChild.style.width = Math.min(missing ? 90 : 100, (cov / 0.62) * 100) + '%';
      if (cov >= 0.62 && !missing && out < mask.length * 2.6) win();
      else if (final && missing && cov >= 0.45) { // grünen Punkt auf das fehlende Stück setzen
        const k = missing[missing.length >> 1];
        dot.style.left = (((k % R) + 0.5) / R) * S + 'px'; dot.style.top = ((Math.floor(k / R) + 0.5) / R) * S + 'px'; dot.style.display = '';
      }
      else if (final && out > mask.length * 3.2) { clear(); talk({ ar: 'عَلَى الخَطّ!', hl: CFG.lang === 'de' ? 'Fahr genau auf dem Buchstaben!' : 'Stay on the letter!' }); }
    };
    const clear = () => { ic.clearRect(0, 0, S, S); kx.clearRect(0, 0, R, R); meter.firstChild.style.width = '0%'; };
    const win = async () => {
      if (ended) return; ended = true; drawing = false;
      dot.style.display = 'none';
      // Buchstabe golden füllen
      gc.save(); drawLetter(gc, L.ch, S / 2, S / 2, fs, '#ffd23f', '#ff9f00', 6); gc.restore();
      ic.globalAlpha = 0.5;
      Audio.play('correct'); const r = box.getBoundingClientRect(); confetti(r.left + r.width / 2, r.top + r.height / 2, 80);
      E && E.G.arena.emote('happy', 1.5);
      await Speech.say(L.name, 'ar'); await praise();
      await wait(300); finish();
    };
    const down = (e) => { if (ended) return; e.preventDefault(); ink.setPointerCapture(e.pointerId); drawing = true; [lx, ly] = pos(e); seg(lx, ly, lx + 0.1, ly); dot.style.display = 'none'; };
    const move = (e) => { if (!drawing) return; e.preventDefault(); const [x, y] = pos(e); seg(lx, ly, x, y); lx = x; ly = y; const now = performance.now(); if (now - lastCheck > 120) { lastCheck = now; check(false); } };
    const up = () => { if (!drawing) return; drawing = false; check(true); };
    if (E) E.testWin = win;
    ink.addEventListener('pointerdown', down); ink.addEventListener('pointermove', move); ink.addEventListener('pointerup', up); ink.addEventListener('pointercancel', up);
    wire(bClr, () => { clear(); });
    return () => { ink.removeEventListener('pointerdown', down); ink.removeEventListener('pointermove', move); };
  });
}

// zusammenhängende Flächen einer Buchstaben-Maske (Raster R×R); winzige Krümel zählen nicht
export function components(mask, R) {
  const left = new Set(mask), out = [];
  for (const start of mask) {
    if (!left.delete(start)) continue;
    const part = [start];
    for (let n = 0; n < part.length; n++) {
      const k = part[n], x = k % R;
      for (const q of [k - R, k + R, x > 0 ? k - 1 : -1, x < R - 1 ? k + 1 : -1]) if (left.delete(q)) part.push(q);
    }
    if (part.length > 6) out.push(part.sort((a, b) => a - b));
  }
  return out;
}

// --------- Fangen ---------
async function catchSequence(idx) {
  const A = E.G.arena, s = A.scene, cam = A.camera;
  hideBubble();
  const orb = makeOrb(); A.orb = orb; s.add(orb);
  const hint = el('div', 'panel', '👆 ' + (CFG.lang === 'de' ? 'Tippen zum Werfen!' : CFG.lang === 'ar' ? 'اِرْمِ!' : 'Tap to throw!')); hint.id = 'throwHint';
  $('game').appendChild(hint);
  const t = phrase('throwBall', idx); if (arOnly()) Speech.say(t.ar, 'ar'); else Speech.say(t.hl, CFG.lang);
  // Ball vor der Kamera
  const fwd = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const holdPos = () => { cam.getWorldDirection(fwd); const right = new THREE.Vector3().crossVectors(fwd, up).normalize(); return cam.position.clone().addScaledVector(fwd, 2.4).addScaledVector(up, -0.62).addScaledVector(right, 0.05); };
  let phase = 'hold', pt = 0;
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), ground = new THREE.Vector3();
  const crY = () => A.platY + (A.cr.h || 1.2) * 0.45;
  A.orbUpd = (dt) => {
    pt += dt;
    const u = orb.userData;
    u.star.material.emissiveIntensity = 0.5 + Math.sin(pt * 6) * 0.3;
    if (phase === 'hold') { orb.position.copy(holdPos()); orb.position.y += Math.sin(pt * 3) * 0.04; orb.lookAt(cam.position); orb.rotation.z = Math.sin(pt * 2) * 0.2; }
  };
  // warten auf Tipp
  await playable((finish) => {
    const h = (e) => { if (e.target.closest && e.target.closest('button')) return; finish(); };
    window.addEventListener('pointerdown', h);
    return () => window.removeEventListener('pointerdown', h);
  });
  guard();
  hint.remove(); Speech.stop(); hideBubble();
  Audio.play('swoosh');
  // Flug
  p0.copy(orb.position); p1.set(0, crY(), 0.15);
  phase = 'fly';
  await tween(700, (k) => {
    const e = easeInOut(k);
    orb.position.lerpVectors(p0, p1, e); orb.position.y += Math.sin(Math.PI * k) * 1.3;
    orb.rotation.x -= 0.25; orb.rotation.z += 0.1;
  });
  guard();
  // Hinein!
  flash(180); Audio.play('sparkle');
  A.crState.emote = 'caught';
  const crRoot = A.cr.root;
  const startPos = crRoot.position.clone();
  A.crScale = 0.0001;
  await tween(380, (k) => { crRoot.position.lerpVectors(startPos, new THREE.Vector3(0, crY() - 0.2, 0.15), k); orb.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.4); });
  crRoot.visible = false;
  // fallen und hüpfen
  ground.set(0, A.platY + 0.26, 0.15);
  const top = orb.position.clone();
  await tween(520, (k) => { const b = k < 0.7 ? easeIn(k / 0.7) : 1 - Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.18; orb.position.lerpVectors(top, ground, Math.min(1, b)); if (k >= 0.7) orb.position.y = ground.y + Math.sin(((k - 0.7) / 0.3) * Math.PI) * 0.25; orb.rotation.set(0, 0, 0); });
  Audio.play('thump');
  guard();
  // dreimal wackeln
  for (let w = 0; w < 3; w++) {
    await wait(380); guard();
    Audio.play('wobble');
    await tween(520, (k) => { orb.rotation.z = Math.sin(k * Math.PI * 2) * 0.5 * (1 - k * 0.3); });
    orb.userData.core.material.emissiveIntensity = 0.15 * (w + 1);
  }
  await wait(350); guard();
  // geschafft!
  Audio.play('catch');
  const sp = A.screenPos(orb.position);
  confetti(sp.x, sp.y, 90, { stars: 0.8 });
  await tween(420, (k) => { orb.scale.setScalar(1 + easeOutBack(k) * 0.4); orb.rotation.y += 0.2; });
  await tween(260, (k) => orb.scale.setScalar(1.4 * (1 - k) + 0.001));
  s.remove(orb); A.orb = null; A.orbUpd = null;
}
const easeIn = (t) => t * t * t;
function tween(ms, fn) {
  return new Promise((res) => {
    const t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / ms); fn(k); if (k < 1 && E && !E.aborted) requestAnimationFrame(step); else res(); };
    requestAnimationFrame(step);
  });
}

// --------- Freundeskarte ---------
export async function friendCard(idx, G, o = {}) {
  const L = LETTERS[idx], C = CREATURES[idx];
  $('cardT').textContent = o.title || tr('newFriend');
  $('cardPic').src = portrait(idx);
  $('cardNm').textContent = C.word;
  $('cardNm2').textContent = o.sub || `${C.tr} – ${crName(idx)}`;
  $('cardL').textContent = L.ch;
  $('card').classList.remove('hide');
  Music.play('book');
  Audio.play('fanfare');
  confetti(innerWidth / 2, innerHeight * 0.3, 70, { stars: 0.6 });
  const sayIt = async () => { Speech.stop(); const t = phrase(o.phrase || 'newFriend', idx); await talk({ ar: t.ar, hl: o.phrase ? t.hl : `${t.hl} ${C.tr}!`, arSay: C.word }, { top: true }); await Speech.say(L.name, 'ar'); };
  $('cardSay').onclick = () => { Audio.play('click'); sayIt(); };
  sayIt();
  await new Promise((res) => { $('cardOk').onclick = () => { Audio.play('click'); res(); }; });
  Speech.stop(); hideBubble();
  $('card').classList.add('hide');
}
