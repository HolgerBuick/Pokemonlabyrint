// Hilfe zur arabischen Stimme: zeigt, ob eine Stimme da ist, und führt Schritt für Schritt zur Installation
import { $ } from './ui.js';
import { Speech, Audio } from './audio.js';

const ua = navigator.userAgent;
const OS = /Android/i.test(ua) ? 'android' : (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) ? 'ios' : /Mac/.test(ua) ? 'mac' : /Windows/.test(ua) ? 'win' : 'other';
const TTS_APP = 'https://play.google.com/store/apps/details?id=com.google.android.tts';

// fehlt die arabische Stimme? (nur sicher, wenn das Gerät überhaupt Stimmen meldet)
export function arabicMissing() { return 'speechSynthesis' in window && Speech.list.length > 0 && !Speech.hasAr(); }
export const isAndroid = OS === 'android';

function steps(L) {
  if (OS === 'android') return L(
    `<li>Tap the blue button <b>Google Speech Services</b> and install or update it.</li>
     <li>Open the phone's <b>Settings</b> and search for <b>Text-to-speech</b>. (Samsung: General management › Text-to-speech.)</li>
     <li>Under <b>Preferred engine</b> choose <b>Google Speech Services</b> (important!), tap its gear <b>⚙</b> › <b>Install voice data</b> › <b>Arabic</b> and download it.</li>
     <li>Close the browser completely (swipe it away in the app overview), open the game again and tap <b>Check again</b>.</li>`,
    `<li>Auf den blauen Knopf <b>Sprachdienste von Google</b> tippen und installieren oder aktualisieren.</li>
     <li>Die <b>Einstellungen</b> des Handys öffnen und nach <b>Text-in-Sprache</b> suchen. (Samsung: Allgemeine Verwaltung › Text-zu-Sprache.)</li>
     <li>Unter <b>Bevorzugtes Modul</b> <b>Sprachdienste von Google</b> wählen (wichtig!), dann auf das Zahnrad <b>⚙</b> › <b>Sprachdaten installieren</b> › <b>Arabisch</b> tippen und laden.</li>
     <li>Den Browser ganz schließen (in der App-Übersicht wegwischen), das Spiel neu öffnen und <b>Erneut prüfen</b> tippen.</li>`);
  if (OS === 'ios') return L(
    `<li>Open <b>Settings</b> › <b>Accessibility</b> › <b>Spoken Content</b> › <b>Voices</b>.</li>
     <li>Choose <b>Arabic</b> and download a voice, e.g. <b>Majed (Enhanced)</b>.</li>
     <li>Close Safari or the game app completely, open the game again and tap <b>Check again</b>.</li>`,
    `<li><b>Einstellungen</b> › <b>Bedienungshilfen</b> › <b>Gesprochene Inhalte</b> › <b>Stimmen</b> öffnen.</li>
     <li><b>Arabisch</b> wählen und eine Stimme laden, z. B. <b>Majed (Verbessert)</b>.</li>
     <li>Safari bzw. die Spiel-App ganz schließen, das Spiel neu öffnen und <b>Erneut prüfen</b> tippen.</li>`);
  if (OS === 'win') return L(
    `<li>Open <b>Settings</b> › <b>Time &amp; language</b> › <b>Speech</b> › <b>Add voices</b>.</li><li>Add <b>Arabic</b>, then restart the browser and tap <b>Check again</b>.</li>`,
    `<li><b>Einstellungen</b> › <b>Zeit und Sprache</b> › <b>Spracherkennung/Sprache</b> › <b>Stimmen hinzufügen</b>.</li><li><b>Arabisch</b> hinzufügen, den Browser neu starten und <b>Erneut prüfen</b> tippen.</li>`);
  if (OS === 'mac') return L(
    `<li><b>System Settings</b> › <b>Accessibility</b> › <b>Spoken Content</b> › <b>System voice</b> › <b>Manage voices</b>.</li><li>Download an <b>Arabic</b> voice, restart the browser and tap <b>Check again</b>.</li>`,
    `<li><b>Systemeinstellungen</b> › <b>Bedienungshilfen</b> › <b>Gesprochene Inhalte</b> › <b>Systemstimme</b> › <b>Stimmen verwalten</b>.</li><li>Eine <b>arabische</b> Stimme laden, den Browser neu starten und <b>Erneut prüfen</b> tippen.</li>`);
  return L('<li>Install an Arabic text-to-speech voice in your system settings, then restart the browser.</li>', '<li>In den Systemeinstellungen eine arabische Sprachausgabe-Stimme installieren und den Browser neu starten.</li>');
}

export function openVoiceHelp(state, o = {}) {
  const de = state.lang === 'de', L = (en, d) => (de ? d : en);
  const C = $('shareC'), root = $('share');
  const render = () => {
    const ar = Speech.voices.ar, hl = state.lang === 'ar' ? null : Speech.voices[state.lang];
    const none = !('speechSynthesis' in window);
    const row = (ok, txt) => `<div class="vRow ${ok ? 'ok' : 'bad'}">${ok ? '✅' : '⚠️'} ${txt}</div>`;
    C.innerHTML = `<h2 style="margin:0 40px 8px">🔊 ${L('Voice help', 'Hilfe zur Stimme')}</h2>
      ${o.first ? `<div class="vIntro">${L('Harfimon speaks every Arabic letter aloud. For this the device needs an <b>Arabic voice</b>.', 'Harfimon spricht jeden arabischen Buchstaben vor. Dafür braucht das Gerät eine <b>arabische Stimme</b>.')}</div>` : ''}
      ${none ? row(false, L('This browser cannot speak. Please use Chrome (Android) or Safari (iPad).', 'Dieser Browser kann nicht sprechen. Bitte Chrome (Android) oder Safari (iPad) nutzen.')) : row(!!ar || Speech.arOk, ar ? L('Arabic voice: ', 'Arabische Stimme: ') + ar.name : Speech.arOk ? L('Arabic voice: works through the phone\'s speech app', 'Arabische Stimme: funktioniert über die Sprach-App des Handys') : L('No Arabic voice found – the letters stay silent.', 'Keine arabische Stimme gefunden – die Buchstaben bleiben stumm.'))}
      ${none || state.lang === 'ar' ? '' : row(!!hl, hl ? L('Helper voice: ', 'Hilfsstimme: ') + hl.name : L('No voice for the helper language.', 'Keine Stimme für die Hilfssprache.'))}
      ${!ar && !Speech.arOk && OS === 'android' && !none ? `<div class="vIntro">${L('<b>Arabic is installed in Google voices, but still missing here?</b> The browser only sees the voices of the <b>preferred engine</b>. On many phones (e.g. Samsung) another engine is preferred. Set <b>Google Speech Services</b> as preferred engine (step 3), then close the browser completely and open the game again. Until then the game tries Arabic anyway – press <b>Test Arabic</b>.', '<b>Arabisch ist in Google installiert, fehlt hier aber trotzdem?</b> Der Browser sieht nur die Stimmen des <b>bevorzugten Moduls</b>. Auf vielen Handys (z. B. Samsung) ist ein anderes Modul eingestellt. <b>Sprachdienste von Google</b> als bevorzugtes Modul wählen (Schritt 3), dann den Browser ganz schließen und das Spiel neu öffnen. Bis dahin versucht das Spiel Arabisch trotzdem – <b>Arabisch testen</b> drücken.')}</div>` : ''}
      <div class="vActs">
        <button class="sb" id="vTest">🔊 ${L('Test Arabic', 'Arabisch testen')}</button>${state.lang === 'ar' ? '' : `<button class="sb" id="vTestH">🔊 ${L('Test helper voice', 'Hilfsstimme testen')}</button>`}
        <button class="sb" id="vAgain">🔄 ${L('Check again', 'Erneut prüfen')}</button>
        ${OS === 'android' ? `<button class="sb blue" id="vStore">⬇️ ${L('Google Speech Services', 'Sprachdienste von Google')}</button>` : ''}
      </div>
      <details class="vList"><summary>${L('Voices found on this device', 'Gefundene Stimmen auf diesem Gerät')} (${Speech.list.length})</summary>${Speech.list.map((v) => `<div>${(v.name || '').replace(/</g, '&lt;')} · ${(v.lang || '?').replace(/</g, '&lt;')}</div>`).join('') || '–'}</details>
      <div class="shInfo"><b>${ar || Speech.arOk ? L('Voice sounds bad? Install a better one:', 'Klingt die Stimme schlecht? Bessere installieren:') : L('How to install the Arabic voice:', 'So installierst du die arabische Stimme:')}</b><ol>${steps(L)}</ol>
      <div class="vNote">${L('A web page is not allowed to open the system settings by itself – these steps take about two minutes.', 'Eine Webseite darf die Systemeinstellungen nicht selbst öffnen – die Schritte dauern etwa zwei Minuten.')}</div></div>
      ${o.first ? `<div style="text-align:center;margin-top:10px"><button class="btn green" id="vLater">${L('Play now', 'Jetzt spielen')} ▶</button></div>` : ''}
      <button class="btn round white shX" id="shClose">✕</button>`;
    const close = () => { Audio.play('click'); root.classList.add('hide'); if (o.onClose) o.onClose(); };
    C.querySelector('#shClose').onclick = close;
    const later = C.querySelector('#vLater'); if (later) later.onclick = close;
    C.querySelector('#vTest').onclick = () => { Audio.play('click'); Speech.stop(); const was = Speech.arOk; Speech.say('أَهْلًا! أَنَا أَرْنَب. أَلِف، بَاء، تَاء.', 'ar').then(() => { if (Speech.arOk !== was) render(); }); };
    const th = C.querySelector('#vTestH'); if (th) th.onclick = () => { Audio.play('click'); Speech.stop(); Speech.say(L('Hello! This is the helper voice.', 'Hallo! Das ist die Hilfsstimme.'), state.lang); };
    C.querySelector('#vAgain').onclick = () => { Audio.play('click'); Speech.init(); setTimeout(render, 700); };
    const st = C.querySelector('#vStore'); if (st) st.onclick = () => { Audio.play('click'); window.open(TTS_APP, '_blank', 'noopener'); };
  };
  render();
  root.classList.remove('hide');
}
