// Lernstand: Spielstand prüfen, je Buchstabe mitzählen, Wackelkandidaten wählen, Tagesaufgabe, Sicherungscode.
// Ohne DOM und ohne 3D, damit alles mit „npm test“ geprüft werden kann.
export const N = 28;
export const DAILY_STARS = 5;

export function defaultState(lang = 'en') {
  return { v: 1, avatar: -1, caught: [], stars: 0, follower: -1, lang, sfx: true, music: true, voice: true, slow: false, helper: false, quality: 'auto', seenIntro: false, seenBook: false, unlockAll: false, lvl: [], wChamp: false, mChamp: false, stats: {}, hats: [], hat: '', daily: '', limit: 0 };
}

const int = (x, lo, hi, d = 0) => (Number.isFinite(+x) ? Math.min(hi, Math.max(lo, Math.trunc(+x))) : d);

// macht aus beliebigen (auch kaputten oder alten) Daten einen gültigen Spielstand
export function sanitize(raw, lang) {
  const s = defaultState(lang);
  if (raw && typeof raw === 'object' && raw.v === 1) Object.assign(s, raw);
  s.caught = Array.isArray(s.caught) ? [...new Set(s.caught.filter((i) => Number.isInteger(i) && i >= 0 && i < N))] : [];
  const lvl = Array.isArray(s.lvl) ? s.lvl : [];
  s.lvl = Array.from({ length: N }, (_, i) => Math.max(s.caught.includes(i) ? 1 : 0, int(lvl[i], 0, 3)));
  s.stars = int(s.stars, 0, 1e7);
  s.follower = s.caught.includes(s.follower) ? s.follower : -1;
  s.avatar = int(s.avatar, -1, 2, -1);
  s.limit = [0, 15, 30, 45].includes(+s.limit) ? +s.limit : 0;
  if (!['de', 'en', 'ar'].includes(s.lang)) s.lang = lang || 'en';
  const stats = {};
  for (const [k, v] of Object.entries(s.stats && typeof s.stats === 'object' ? s.stats : {})) {
    const i = +k; if (!Number.isInteger(i) || i < 0 || i >= N || !v) continue;
    stats[i] = { r: int(v.r, 0, 1e6), w: int(v.w, 0, 1e6), s: int(v.s, 0, 1e6), t: int(v.t, 0, 1e12) };
  }
  s.stats = stats;
  s.hats = Array.isArray(s.hats) ? s.hats.filter((h) => typeof h === 'string' && /^[a-z]+$/.test(h)) : [];
  s.hat = s.hats.includes(s.hat) ? s.hat : '';
  s.daily = typeof s.daily === 'string' ? s.daily : '';
  return s;
}

// eine beantwortete Aufgabe zu Buchstabe i: ok = beim ersten Versuch richtig
export function note(state, i, ok, now = Date.now()) {
  if (!(i >= 0 && i < N)) return;
  const e = (state.stats[i] ||= { r: 0, w: 0, s: 0, t: 0 });
  if (ok) { e.r++; e.s++; } else { e.w++; e.s = 0; }
  e.t = now;
}

// 0 = noch nie geübt, 1 = wackelt, 2 = lernt gerade, 3 = sitzt
export function mastery(state, i) {
  const e = state.stats[i];
  if (!e || !(e.r + e.w)) return 0;
  const rate = e.r / (e.r + e.w);
  if (e.s >= 3 && rate >= 0.7) return 3;
  if (rate < 0.5 || (e.s === 0 && rate < 0.7)) return 1;
  return 2;
}

// Insel-Sticker: alle vier Buchstaben der Insel sitzen
export const hasSticker = (state, zone) => [0, 1, 2, 3].every((n) => mastery(state, zone * 4 + n) === 3);

// wie dringend sollte dieser Buchstabe wiederholt werden? (höher = dringender)
export function need(state, i, now = Date.now()) {
  const e = state.stats[i];
  if (!e) return 0.75; // nie geübt: ziemlich dringend
  const error = (e.w + 0.5) / (e.r + e.w + 2);
  const days = Math.min(14, Math.max(0, now - e.t) / 864e5);
  return error + days * 0.05 + (e.s < 2 ? 0.2 : 0);
}

// die n dringendsten unter den gefundenen Buchstaben
export function weakest(state, n = 3, now = Date.now()) {
  return state.caught.slice().sort((a, b) => need(state, b, now) - need(state, a, now)).slice(0, n);
}

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dailyOpen = (state, d = new Date()) => state.caught.length >= 3 && state.daily !== dayKey(d);

// Sicherungscode: kompletter Spielstand als Text zum Abschreiben/Kopieren
const PREFIX = 'HARFI1.';
export function exportCode(state) {
  return PREFIX + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(state))));
}
// gibt einen geprüften Spielstand zurück oder null
export function importCode(code, lang) {
  try {
    const c = String(code).replace(/\s+/g, '');
    if (!c.startsWith(PREFIX)) return null;
    const bin = atob(c.slice(PREFIX.length));
    const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0))));
    return raw && raw.v === 1 ? sanitize(raw, lang) : null;
  } catch (e) { return null; }
}
