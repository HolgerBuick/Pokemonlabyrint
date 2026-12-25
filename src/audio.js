// Ton: Sprachausgabe (Geräte-Stimmen), Klangeffekte und Musik (alles im Browser erzeugt)

// ---------------- Sprache ----------------
const LANGS = { ar: ['ar-SA', 'ar'], en: ['en-US', 'en-GB', 'en'], de: ['de-DE', 'de'] };
export const Speech = {
  on: true, rate: 0.82, voices: {}, list: [], speaking: false, onState: null, arOk: false, onArOk: null, sawStart: false, stuckN: 0, _lastCancel: 0, _q: Promise.resolve(), _gen: 0,
  init() {
    if (!('speechSynthesis' in window)) return;
    const load = () => {
      this.list = speechSynthesis.getVoices() || [];
      for (const k of Object.keys(LANGS)) this.voices[k] = this.best(k);
    };
    load();
    speechSynthesis.onvoiceschanged = load;
    setTimeout(load, 500); setTimeout(load, 2000);
  },
  best(k) {
    // manche Geräte melden ungewöhnliche Sprachkürzel (ar_XA, ara …); Arabisch zusätzlich am Namen erkennen
    const cands = this.list.filter((v) => { const l = (v.lang || '').toLowerCase().replace('_', '-'); return l.startsWith(k) || (k === 'ar' && /arab|عرب/i.test(v.name || '')); });
    if (!cands.length) return null;
    const score = (v) => {
      let s = 0; const n = (v.name || '').toLowerCase(), l = (v.lang || '').toLowerCase();
      if (k === 'ar' && /sa|eg|001/.test(l)) s += 2;
      if (k === 'en' && /us|gb/.test(l)) s += 2;
      if (/google|enhanced|premium|natural|neural|siri/.test(n)) s += 3;
      if (/maged|majed|laila|tarik|hoda|naayf|zariyah|hamed|samantha|anna|helena|katja/.test(n)) s += 2;
      if (v.localService) s += 1;
      return s;
    };
    return cands.sort((a, b) => score(b) - score(a))[0];
  },
  has(k) { return !!this.voices[k]; },
  hasAr() { return !!this.voices.ar || this.arOk; },
  markAr(ok) { if (this.arOk === ok) return; this.arOk = ok; if (this.onArOk) this.onArOk(ok); },
  // leiser Probelauf (nur nach einer Berührung): spricht das Gerät Arabisch, auch ohne gemeldete Stimme?
  probeAr(ms = 2500) {
    return new Promise((res) => {
      if (!('speechSynthesis' in window) || this.voices.ar) return res(!!this.voices.ar);
      const u = new SpeechSynthesisUtterance('أَهْلًا'); u.lang = 'ar-SA'; u.volume = 0;
      const t0 = performance.now(); let done = false;
      const end = (ok) => { if (done) return; done = true; clearTimeout(tm); if (ok !== null) this.markAr(ok); res(ok); };
      const tm = setTimeout(() => { speechSynthesis.cancel(); end(null); }, ms);
      u.onend = () => end(performance.now() - t0 > 250 ? true : null);
      u.onerror = (e) => end(/language|voice/.test((e && e.error) || '') ? false : null);
      try { speechSynthesis.speak(u); } catch (e) { end(null); }
    });
  },
  unlock() { // iOS braucht einen ersten Aufruf innerhalb einer Berührung
    if (!('speechSynthesis' in window) || this._unlocked) return;
    this._unlocked = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch (e) { /* egal */ }
  },
  stop() { this._gen++; this._q = Promise.resolve(); if ('speechSynthesis' in window) {
    // cancel() auf einem ruhenden Sprachmotor ist auf manchen Android-Geräten der Auslöser fürs Hängenbleiben: nur abbrechen, wenn etwas läuft
    let busy = this.speaking; try { busy = busy || speechSynthesis.speaking || speechSynthesis.pending; } catch (e) { busy = true; }
    if (busy) { this._lastCancel = performance.now(); try { speechSynthesis.cancel(); } catch (e) { /* egal */ } setTimeout(() => Audio.recover(), 450); }
  } this.setSpeaking(false); },
  // Sprachmotor zurücksetzen (hängt auf manchen Android-Geräten nach vielen cancel()-Aufrufen)
  reset() { this.stop(); try { if ('speechSynthesis' in window) { speechSynthesis.cancel(); speechSynthesis.resume(); } } catch (e) { /* egal */ } },
  setSpeaking(v) { this.speaking = v; if (this.onState) this.onState(v); },
  // spricht nacheinander; gibt Promise zurück, das nach dem Sprechen erfüllt ist
  say(text, lang = 'ar', o = {}) {
    const gen = this._gen;
    const p = this._q.then(() => (gen === this._gen ? this._speak(text, lang, o) : null));
    this._q = p.catch(() => {});
    return p;
  },
  _speak(text, lang, o, retry = 0) {
    return new Promise((res) => {
      if (!this.on || !text || !('speechSynthesis' in window)) { setTimeout(res, o.silentMs ?? 300); return; }
      const v = this.voices[lang];
      // keine arabische Stimme gemeldet: lieber still – außer auf Android, dort kann die Sprach-App Arabisch oft trotzdem
      if (!v && this.list.length && lang === 'ar' && !/Android/i.test(navigator.userAgent)) { setTimeout(res, 250); return; }
      // direkt nach cancel() nicht sofort sprechen: sonst bleibt der Android-Sprachmotor manchmal hängen
      const wait = Math.max(0, 350 - (performance.now() - this._lastCancel));
      setTimeout(() => { try {
        try { if (speechSynthesis.paused) speechSynthesis.resume(); } catch (e) { /* egal */ }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = v ? v.lang : LANGS[lang][0]; try { if (v) u.voice = v; } catch (e) { /* ungültige Stimme: Standardstimme der Sprache */ }
        u.rate = (o.rate ?? 1) * this.rate * (lang === 'ar' ? 0.95 : 1.05); u.pitch = o.pitch ?? 1.08; u.volume = 1;
        let done = false, started = false;
        const fin = () => { if (done) return; done = true; clearTimeout(tm); clearTimeout(wd); this.setSpeaking(false); setTimeout(() => Audio.recover(), 400); setTimeout(res, o.gap ?? 120); };
        const tm = setTimeout(fin, Math.max(1900, 1500 + text.length * 160));
        // Wächter: hat der Sprachmotor nach 1,4 s nicht angefangen (obwohl er früher funktioniert hat), ist er hängengeblieben -> zurücksetzen und einmal neu versuchen
        const wd = setTimeout(() => {
          if (done || started || !this.sawStart) return;
          this.stuckN++;
          try { speechSynthesis.cancel(); speechSynthesis.resume(); } catch (e) { /* egal */ }
          this._lastCancel = performance.now();
          if (retry < 1) { done = true; clearTimeout(tm); res(this._speak(text, lang, o, retry + 1)); } else fin();
        }, 1400);
        // Arabisch ohne gemeldete Stimme (Android): hat die Sprach-App wirklich gesprochen? Dann merken
        const probeAr = !v && lang === 'ar', t0 = performance.now();
        u.onstart = () => { started = true; this.sawStart = true; };
        u.onend = () => { if (probeAr && performance.now() - t0 > 250) this.markAr(true); fin(); };
        u.onerror = (e) => { if (probeAr && e && /language|voice/.test(e.error || '')) this.markAr(false); fin(); };
        this.setSpeaking(true);
        try { speechSynthesis.speak(u); } catch (e) { fin(); }
        if (o.onStart) o.onStart();
      } catch (e) { res(); } }, wait);
    });
  },
};

// ---------------- Klänge ----------------
let ctx = null, master = null, sfxBus = null, musBus = null, comp = null;
export const Audio = {
  sfxOn: true, musicOn: true, musicVol: 0.32, sfxVol: 0.75,
  ensure() {
    if (ctx) { if (ctx.state !== 'running' && ctx.state !== 'closed') { try { ctx.resume().catch(() => {}); } catch (e) { /* egal */ } } return ctx; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = ctx.createGain(); master.gain.value = 0.9; master.connect(comp);
    sfxBus = ctx.createGain(); sfxBus.gain.value = this.sfxOn ? this.sfxVol : 0; sfxBus.connect(master);
    musBus = ctx.createGain(); musBus.gain.value = this.musicOn ? this.musicVol : 0; musBus.connect(master);
    if (!this._wd) this._wd = setInterval(() => this.watch(), 1500);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  },
  // Wächter: bleibt der Ton stehen (Audiofokus verloren, Kontext hängt), erst fortsetzen, dann den Audio-Kontext neu aufbauen
  _bad: 0, _lastT: -1, _lastRebuild: 0, rebuilds: 0,
  watch() {
    if (!ctx || document.hidden) { this._bad = 0; return; }
    const stuck = ctx.state !== 'running' || (this._lastT >= 0 && ctx.currentTime - this._lastT < 0.2);
    this._lastT = ctx.currentTime;
    this._bad = stuck ? this._bad + 1 : 0;
    if (this._bad === 1) { try { ctx.resume().catch(() => {}); } catch (e) { /* egal */ } }
    if (this._bad >= 3 && performance.now() - this._lastRebuild > 8000) this.rebuild();
  },
  // schnelle Prüfung nach Sprache: Audiofokus kann nach der Sprachausgabe verloren sein (Musik und Geräusche bleiben dann stumm)
  recover() {
    if (!ctx || document.hidden) return;
    const c = ctx, t0 = c.currentTime;
    try { if (c.state !== 'running') c.resume().catch(() => {}); } catch (e) { /* egal */ }
    setTimeout(() => {
      if (c !== ctx || document.hidden) return;
      if (c.state === 'running' && c.currentTime - t0 > 0.15) return;
      if (performance.now() - this._lastRebuild > 2500) this.rebuild();
    }, 700);
  },
  rebuild() {
    this._lastRebuild = performance.now(); this._bad = 0; this._lastT = -1; this.rebuilds++;
    const old = ctx; ctx = null;
    try { if (old) old.close().catch(() => {}); } catch (e) { /* egal */ }
    const c = this.ensure();
    if (c) Music.next = c.currentTime + 0.1;
    return c;
  },
  get state() { return ctx ? ctx.state : 'none'; },
  setSfx(on) { this.sfxOn = on; if (sfxBus) sfxBus.gain.value = on ? this.sfxVol : 0; },
  setMusic(on) { this.musicOn = on; if (musBus) musBus.gain.setTargetAtTime(on ? this.musicVol : 0, ctx.currentTime, 0.2); },
  duck(on) { if (musBus && this.musicOn) musBus.gain.setTargetAtTime(on ? this.musicVol * 0.35 : this.musicVol, ctx.currentTime, 0.15); },
  play(name, arg) { if (!this.sfxOn) return; const c = this.ensure(); if (!c || !SFX[name]) return; try { SFX[name](c.currentTime + 0.01, arg); } catch (e) { /* egal */ } },
};
let noiseBuf = null;
function env(g, t, a, peak, d, end = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(end, t + a + d); }
function osc(type, f, t, dur, vol, o = {}) {
  const o1 = ctx.createOscillator(), g = ctx.createGain();
  o1.type = type; o1.frequency.setValueAtTime(f, t);
  if (o.to) o1.frequency.exponentialRampToValueAtTime(o.to, t + (o.slide ?? dur));
  env(g, t, o.a ?? 0.005, vol, dur);
  let out = g;
  if (o.lp) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = o.lp; g.connect(f2); out = f2; }
  o1.connect(g); out.connect(o.bus || sfxBus);
  o1.start(t); o1.stop(t + (o.a ?? 0.005) + dur + 0.05);
  return o1;
}
function noise(t, dur, vol, o = {}) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = noiseBuf; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f ?? 2000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + dur); f.Q.value = o.q ?? 1;
  env(g, t, o.a ?? 0.005, vol, dur);
  s.connect(f); f.connect(g); g.connect(o.bus || sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.1);
}
const bell = (f, t, vol = 0.18, dur = 0.6, bus) => { osc('sine', f, t, dur, vol, { bus }); osc('sine', f * 2.01, t, dur * 0.5, vol * 0.35, { bus }); osc('triangle', f * 3.98, t, dur * 0.2, vol * 0.12, { bus }); };
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
const SFX = {
  // Umgebung: Vogelzwitschern am Tag, Grillen in der Nacht (leise)
  chirp: (t) => { const f = 2400 + Math.random() * 900, n = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) { osc('sine', f + i * 120, t + i * 0.11, 0.08, 0.07, { to: f * 1.35, slide: 0.06 }); osc('sine', f * 1.5 + i * 90, t + i * 0.11 + 0.04, 0.05, 0.03, { to: f * 1.9, slide: 0.04 }); } },
  crickets: (t) => { const f = 4300 + Math.random() * 400; for (let i = 0; i < 6; i++) osc('square', f, t + i * 0.07, 0.035, 0.018); },
  tap: (t) => { osc('sine', 880, t, 0.06, 0.12, { to: 1320, slide: 0.05 }); },
  pop: (t) => { osc('sine', 500 + Math.random() * 200, t, 0.12, 0.35, { to: 1400, slide: 0.08 }); noise(t, 0.05, 0.15, { f: 3000, q: 0.8 }); },
  correct: (t) => { [72, 76, 79, 84].forEach((m, i) => bell(N(m), t + i * 0.075, 0.2, 0.5)); },
  wrong: (t) => { osc('triangle', 330, t, 0.22, 0.2, { to: 220, slide: 0.2 }); osc('triangle', 247, t + 0.18, 0.28, 0.18, { to: 180, slide: 0.25 }); },
  sparkle: (t) => { for (let i = 0; i < 6; i++) bell(N(84 + Math.floor(Math.random() * 12)), t + i * 0.05, 0.07, 0.35); },
  whoosh: (t) => { noise(t, 0.45, 0.35, { f: 400, to: 3500, q: 0.7, a: 0.12 }); },
  swoosh: (t) => { noise(t, 0.3, 0.25, { f: 2500, to: 500, q: 0.9, a: 0.05 }); },
  thump: (t) => { osc('sine', 140, t, 0.25, 0.5, { to: 50, slide: 0.2 }); noise(t, 0.08, 0.12, { f: 600, q: 0.5 }); },
  wobble: (t) => { osc('sine', 220, t, 0.18, 0.3, { to: 330, slide: 0.08 }); osc('sine', 330, t + 0.09, 0.15, 0.2, { to: 200, slide: 0.12 }); noise(t, 0.06, 0.08, { f: 1200 }); },
  click: (t) => { osc('square', 1800, t, 0.02, 0.06, { lp: 4000 }); osc('sine', 900, t, 0.08, 0.15); },
  catch: (t) => { [67, 71, 74, 79, 83, 86].forEach((m, i) => bell(N(m), t + i * 0.06, 0.16, 0.7)); noise(t, 0.6, 0.12, { f: 6000, q: 0.5, a: 0.02 }); },
  fanfare: (t) => {
    const mel = [[72, 0, 0.18], [72, 0.2, 0.18], [72, 0.4, 0.18], [76, 0.6, 0.5], [74, 1.15, 0.18], [76, 1.35, 0.18], [79, 1.55, 0.9]];
    mel.forEach(([m, o, d]) => { osc('triangle', N(m), t + o, d, 0.18); osc('sine', N(m + 12), t + o, d * 0.7, 0.06); osc('sawtooth', N(m - 12), t + o, d, 0.03, { lp: 1200 }); });
    [48, 52, 55].forEach((m) => osc('triangle', N(m), t + 1.55, 1.2, 0.08));
  },
  star: (t) => { bell(N(88), t, 0.15, 0.4); bell(N(91), t + 0.08, 0.12, 0.5); },
  build: (t) => { for (let i = 0; i < 8; i++) { osc('square', 160 + i * 30, t + i * 0.09, 0.05, 0.08, { lp: 900 }); noise(t + i * 0.09, 0.05, 0.1, { f: 800 }); } },
  splash: (t) => { noise(t, 0.5, 0.3, { f: 1200, to: 300, q: 0.4, a: 0.01 }); },
  cry: (t, p = 1) => { // kleine Fantasie-Stimme
    const f = 420 * p;
    const o1 = osc('triangle', f, t, 0.16, 0.22, { to: f * 1.5, slide: 0.08 });
    osc('triangle', f * 1.5, t + 0.15, 0.2, 0.2, { to: f * 1.1, slide: 0.18 });
    osc('sine', f * 2, t, 0.3, 0.06, { to: f * 2.6, slide: 0.15 });
    void o1;
  },
  step: (t) => { noise(t, 0.04, 0.04, { f: 700, q: 0.6 }); },
  heart: (t) => { bell(N(79), t, 0.16, 0.3); bell(N(83), t + 0.1, 0.16, 0.3); bell(N(86), t + 0.2, 0.18, 0.6); },
};

// ---------------- Musik (erzeugt, Endlosschleife) ----------------
const THEMES = {
  day: { arp: 0.035, bpm: 100, root: 60, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], drums: 'soft', pad: 0.03, lead: 'pluck' },
  dusk: { arp: 0.035, bpm: 88, root: 57, scale: [0, 2, 3, 7, 8], chords: [[0, 3, 7], [8, 12, 15], [5, 8, 12], [7, 11, 14]], drums: 'soft', pad: 0.04, lead: 'pluck' },
  night: { arp: 0.035, bpm: 72, root: 62, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [5, 9, 12], [9, 12, 16], [7, 11, 14]], drums: 'none', pad: 0.05, lead: 'bell' },
  battle: { bpm: 122, root: 62, scale: [0, 1, 4, 5, 7, 8, 10], chords: [[0, 4, 7], [0, 4, 7], [5, 8, 12], [7, 10, 13]], drums: 'maqsum', pad: 0.025, lead: 'pluck' },
  book: { bpm: 84, root: 65, scale: [0, 2, 4, 7, 9], chords: [[0, 4, 7], [5, 9, 12], [2, 5, 9], [7, 11, 14]], drums: 'none', pad: 0.04, lead: 'bell' },
};
export const Music = {
  theme: null, timer: null, step: 0, next: 0, motif: null,
  play(name) {
    if (!Audio.ensure()) return;
    if (this.theme === name) return;
    this.theme = name; this.step = 0; this.motif = makeMotif(THEMES[name]); this.next = ctx.currentTime + 0.1;
    if (!this.timer) this.timer = setInterval(() => this.tick(), 40);
  },
  stop() { this.theme = null; this.pause(); },
  // App im Hintergrund: nur anhalten, das Stück merken (auch für Spiel und Buch, nicht nur für die Welt)
  pause() { if (this.timer) clearInterval(this.timer); this.timer = null; },
  resume() { if (!this.theme || this.timer || !Audio.ensure()) return; this.next = ctx.currentTime + 0.1; this.timer = setInterval(() => this.tick(), 40); },
  tick() {
    if (!this.theme || !ctx) return;
    const T = THEMES[this.theme], sd = 60 / T.bpm / 2; // Achtel
    while (this.next < ctx.currentTime + 0.15) { this.note(T, this.step, this.next, sd); this.step++; this.next += sd; }
  },
  note(T, s, t, sd) {
    const bar = Math.floor(s / 8), pos = s % 8, ch = T.chords[Math.floor(bar / 2) % T.chords.length];
    const r = T.root;
    // Bass
    if (pos === 0 || pos === 4) osc('triangle', N(r - 24 + ch[0] + (pos === 4 ? 7 : 0)), t, sd * 3, 0.16, { bus: musBus, lp: 600 });
    // Fläche
    if (pos === 0 && bar % 2 === 0) ch.forEach((n) => { osc('sawtooth', N(r - 12 + n), t, sd * 15, T.pad, { bus: musBus, lp: 900, a: 0.4 }); osc('sine', N(r + n), t, sd * 15, T.pad * 1.6, { bus: musBus, a: 0.5 }); });
    // Melodie (Motiv mit Varianten)
    const m = this.motif[(bar % 4) * 8 + pos];
    if (m !== null && m !== undefined) {
      const deg = T.scale[((m % T.scale.length) + T.scale.length) % T.scale.length] + 12 * Math.floor(m / T.scale.length);
      const f = N(r + 12 + deg);
      if (T.lead === 'bell') bell(f, t, 0.07, sd * 3, musBus);
      else { osc('sine', f, t, sd * 1.6, 0.11, { bus: musBus }); osc('triangle', f * 2, t, sd * 0.5, 0.035, { bus: musBus }); }
    }
    // Spieluhr-Arpeggio: weiche Akkordtöne auf den Achteln
    if (T.arp && (pos % 2 === 1 || pos === 0)) { const n = ch[(pos >> 1) % ch.length]; bell(N(r + 12 + n), t, T.arp, sd * 2.2, musBus); }
    // Trommeln
    if (T.drums === 'maqsum') {
      const pat = ['D', 'T', '', 'T', 'D', '', 'T', ''][pos];
      if (pat === 'D') osc('sine', 110, t, 0.22, 0.35, { bus: musBus, to: 55, slide: 0.15 });
      if (pat === 'T') noise(t, 0.06, 0.12, { f: 3500, q: 1.2, bus: musBus });
      if (pos % 2 === 1 && Math.random() < 0.3) noise(t, 0.03, 0.05, { f: 6000, q: 1, bus: musBus });
    } else if (T.drums === 'soft') {
      if (pos === 0) osc('sine', 90, t, 0.18, 0.18, { bus: musBus, to: 50, slide: 0.12 });
      if (pos === 4) noise(t, 0.08, 0.06, { f: 2500, q: 0.8, bus: musBus });
      if (pos % 2 === 1) noise(t, 0.025, 0.025, { f: 7000, q: 1, bus: musBus });
    }
  },
};
function makeMotif(T) {
  // 4 Takte à 8 Achtel; Takt 3 wiederholt Takt 1, Takt 4 endet auf dem Grundton
  const L = T.scale.length, bar = () => { const out = []; let d = Math.floor(Math.random() * L); for (let i = 0; i < 8; i++) { if (Math.random() < 0.38) { out.push(null); continue; } d += Math.floor(Math.random() * 5) - 2; d = Math.max(-1, Math.min(L + 3, d)); out.push(d); } return out; };
  const a = bar(), b = bar(), c = a.slice(), e = bar();
  e[6] = 0; e[7] = null; e[4] = 2;
  c[7] = c[7] === null ? 4 : c[7] + 1;
  return [...a, ...b, ...c, ...e];
}
