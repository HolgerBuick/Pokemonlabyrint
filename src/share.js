// Teilen-Fenster: QR-Code zur Spiele-Seite, Teilen-Menü des Geräts, Link kopieren, Nachrichtendienste
import { encode } from 'uqr';
import { $, toast, wire } from './ui.js';
import { Audio } from './audio.js';

const PAGES_URL = 'https://holgerbuick.github.io/Pokemonlabyrint/';
// Läuft das Spiel schon auf einer echten Webadresse (Pages), gilt diese; sonst die feste Adresse
export function gameUrl() {
  const p = location.protocol, h = location.hostname;
  if (p.startsWith('http') && h.endsWith('github.io')) return location.origin + location.pathname.replace(/index\.html$/, '');
  return PAGES_URL;
}

function qrCanvas(url, px) {
  const q = encode(url, { ecc: 'H', border: 2 });
  const n = q.size, s = Math.max(2, Math.floor(px / n));
  const c = document.createElement('canvas'); c.width = c.height = n * s;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#2a2040';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.data[y][x]) g.fillRect(x * s, y * s, s, s);
  return c;
}

let img = null;
function loadIcon() { return new Promise((res) => { if (img) return res(img); const i = new Image(); i.onload = () => res((img = i)); i.onerror = () => res(null); i.src = 'icons/icon-192.png'; }); }

async function qrWithBunny(url, px) {
  const c = qrCanvas(url, px), g = c.getContext('2d'), ic = await loadIcon();
  if (!g.roundRect) g.roundRect = g.rect; // Safari 15 kennt roundRect noch nicht
  if (ic) { const w = c.width * 0.22, x = (c.width - w) / 2; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - 6, x - 6, w + 12, w + 12, 16); g.fill(); g.save(); g.beginPath(); g.roundRect(x, x, w, w, 12); g.clip(); g.drawImage(ic, x, x, w, w); g.restore(); }
  return c;
}

export async function openShare(state) {
  const de = state.lang === 'de', L = (en, d) => (de ? d : en);
  const url = gameUrl();
  const text = L('Harfimon – a 3D game that teaches children the Arabic alphabet:', 'Harfimon – ein 3D-Spiel, das Kindern das arabische Alphabet beibringt:');
  const eu = encodeURIComponent, full = eu(text + ' ' + url);
  const root = $('share'), C = $('shareC');
  const canShare = !!navigator.share;
  C.innerHTML = `<h2 style="margin-right:40px;margin-left:40px">📤 ${L('Share Harfimon', 'Harfimon teilen')}</h2>
    <div class="shr"><div class="qrBox" id="qrBox"></div><div class="shrBtns">
      ${canShare ? `<button class="sb blue" id="shNative">📲 ${L('Share …', 'Teilen …')}</button>` : ''}
      <button class="sb" id="shCopy">🔗 ${L('Copy link', 'Link kopieren')}</button>
      <button class="sb" data-open="https://wa.me/?text=${full}">💬 WhatsApp</button>
      <button class="sb" data-open="https://t.me/share/url?url=${eu(url)}&text=${eu(text)}">✈️ Telegram</button>
      <button class="sb" data-go="mailto:?subject=Harfimon&body=${full}">✉️ ${L('E-mail', 'E-Mail')}</button>
      <button class="sb" data-go="sms:?&body=${full}">💭 SMS</button>
      <button class="sb" data-open="https://www.facebook.com/sharer/sharer.php?u=${eu(url)}">👍 Facebook</button>
      <button class="sb" data-open="https://twitter.com/intent/tweet?text=${eu(text)}&url=${eu(url)}">🐦 X</button>
      <button class="sb" id="shSave">🖼️ ${L('Save QR image', 'QR-Bild speichern')}</button>
    </div></div>
    <div class="shUrl">${url.replace(/^https:\/\//, '')}</div>
    <div class="shNote">${L('Scan with a phone camera', 'Mit der Handy-Kamera scannen')}</div>
    <button class="btn round white shX" id="shClose">✕</button>`;
  root.classList.remove('hide');
  const px = Math.min(560, Math.round(Math.min(innerWidth, innerHeight) * 0.6 * (devicePixelRatio || 1)));
  const big = await qrWithBunny(url, Math.max(px, 330));
  big.style.cssText = 'width:100%;height:100%;image-rendering:pixelated;border-radius:14px';
  $('qrBox').appendChild(big);
  const done = (m) => toast(m);
  C.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { Audio.play('click'); window.open(b.dataset.open, '_blank', 'noopener'); }));
  C.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => { Audio.play('click'); location.href = b.dataset.go; }));
  const nat = C.querySelector('#shNative');
  if (nat) nat.onclick = async () => { Audio.play('click'); try { await navigator.share({ title: 'Harfimon', text, url }); } catch (e) { /* abgebrochen */ } };
  C.querySelector('#shCopy').onclick = async () => {
    Audio.play('click');
    try { await navigator.clipboard.writeText(url); done('✓ ' + L('Link copied', 'Link kopiert')); }
    catch (e) { const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* nichts */ } t.remove(); done(ok ? '✓ ' + L('Link copied', 'Link kopiert') : url); }
  };
  C.querySelector('#shSave').onclick = () => {
    Audio.play('click');
    big.toBlob(async (blob) => {
      if (!blob) return;
      const f = new File([blob], 'harfimon-qr.png', { type: 'image/png' });
      try { if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Harfimon' }); return; } } catch (e) { return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'harfimon-qr.png'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      done('✓ ' + L('Saved', 'Gespeichert'));
    }, 'image/png');
  };
  C.querySelector('#shClose').onclick = () => { Audio.play('click'); root.classList.add('hide'); };
}
