// App-Funktionen: auf dem Gerät installieren und Updates von GitHub holen
import { $, toast } from './ui.js';
import { Audio } from './audio.js';

let deferred = null, reg = null, langOf = () => 'en';
const L = (en, de) => (langOf() === 'de' ? de : en);
export const isStandalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Android/Chrome melden, dass Installieren möglich ist; der Knopf erscheint dann
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; refreshInstallBtn(); });
window.addEventListener('appinstalled', () => { deferred = null; refreshInstallBtn(); toast('✓ ' + L('Installed', 'Installiert')); });

export function canInstall() { return !isStandalone() && (!!deferred || isIOS()); }
export function refreshInstallBtn() { const b = $('bInstall'); if (!b) return; b.classList.toggle('hide', !canInstall()); b.querySelector('span').textContent = L('Install', 'Installieren'); }

function info(html) {
  const C = $('shareC');
  C.innerHTML = `<h2 style="margin:0 40px 8px">${html.title}</h2><div class="shInfo">${html.body}</div><button class="btn round white shX" id="shClose">✕</button>`;
  $('share').classList.remove('hide');
  C.querySelector('#shClose').onclick = () => { Audio.play('click'); $('share').classList.add('hide'); };
}

export async function install() {
  if (deferred) {
    deferred.prompt();
    try { await deferred.userChoice; } catch (e) { /* abgebrochen */ }
    deferred = null; refreshInstallBtn(); return;
  }
  if (isIOS()) {
    info({ title: '📲 ' + L('Install Harfimon', 'Harfimon installieren'), body: L(
      '<ol><li>Open this page in <b>Safari</b>.</li><li>Tap <b>Share</b> <span class="ic">⬆︎</span> (square with arrow).</li><li>Choose <b>Add to Home Screen</b>.</li></ol>Harfimon then starts like an app, works offline and updates itself.',
      '<ol><li>Diese Seite in <b>Safari</b> öffnen.</li><li>Auf <b>Teilen</b> <span class="ic">⬆︎</span> tippen (Quadrat mit Pfeil).</li><li><b>Zum Home-Bildschirm</b> wählen.</li></ol>Harfimon startet dann wie eine App, läuft ohne Internet und holt sich Updates selbst.') });
    return;
  }
  info({ title: '📲 ' + L('Install Harfimon', 'Harfimon installieren'), body: L(
    'Open the browser menu <b>⋮</b> and choose <b>Install app</b> or <b>Add to Home screen</b>. Harfimon then starts like an app, works offline and updates itself.',
    'Im Browser-Menü <b>⋮</b> auf <b>App installieren</b> oder <b>Zum Startbildschirm hinzufügen</b> tippen. Harfimon startet dann wie eine App, läuft ohne Internet und holt sich Updates selbst.') });
}

// Updates: beim Start, beim Zurückkehren in die App und jede halbe Stunde bei GitHub nachsehen
export function setupUpdates(getMode, lang) {
  langOf = lang;
  if (!('serviceWorker' in navigator)) return;
  let hadController = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; } // erster Start: nichts neu laden
    if (reloading) return;
    const m = getMode();
    if (m === 'title' || m === 'load') { reloading = true; location.reload(); return; }
    $('bUpdate').classList.remove('hide'); // mitten im Spiel nicht stören: Knopf zum Neuladen
  });
  $('bUpdate').addEventListener('click', () => { reloading = true; location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => {
    reg = r;
    const check = () => { if (navigator.onLine !== false) r.update().catch(() => {}); };
    setInterval(check, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }).catch(() => {});
}

export async function currentVersion() {
  try { const k = (await caches.keys()).find((n) => n.startsWith('harfimon-')); return k ? k.slice(9) : '–'; } catch (e) { return '–'; }
}

export async function checkNow() {
  if (!reg) { toast(L('Updates only work in the installed or online game', 'Updates gehen nur im installierten oder Online-Spiel')); return; }
  toast('🔄 ' + L('Checking …', 'Suche …'));
  try { await reg.update(); } catch (e) { toast('📴 ' + L('No internet', 'Kein Internet')); return; }
  if (reg.installing || reg.waiting) toast('⬇️ ' + L('New version is loading …', 'Neue Version wird geladen …'), 4000);
  else toast('✓ ' + L('Up to date', 'Aktuell') + ' (' + (await currentVersion()) + ')', 3500);
}
