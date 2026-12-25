// Sternenladen: für gesammelte ⭐ Hüte für die Spielfigur freischalten und aufsetzen
import { $, el, tr, toast, confetti, portrait, wire } from './ui.js';
import { Audio, Speech } from './audio.js';
import { HATS } from './hats.js';

// kaufen oder auf-/absetzen; gibt 'poor', 'bought', 'on' oder 'off' zurück und ändert den Spielstand
export function chooseHat(state, id) {
  const h = HATS.find((x) => x.id === id); if (!h) return 'off';
  if (!state.hats.includes(id)) {
    if (state.stars < h.price) return 'poor';
    state.stars -= h.price; state.hats.push(id); state.hat = id; return 'bought';
  }
  state.hat = state.hat === id ? '' : id;
  return state.hat ? 'on' : 'off';
}

export function openShop(state, onChange) {
  const de = state.lang === 'de';
  const C = $('shareC'), root = $('share'), kid = Math.max(0, state.avatar);
  const render = () => {
    C.innerHTML = `<h2 style="margin:0 56px 4px">🎩 ${tr('shop')}</h2>
      <div class="shopTop"><img alt="" src="${portrait(kid, 'a', state.hat)}"><div class="bal">⭐ ${state.stars}</div></div>
      <div class="shopGrid"></div><button class="btn round white shX" id="shClose">✕</button>`;
    const grid = C.querySelector('.shopGrid');
    for (const h of HATS) {
      const own = state.hats.includes(h.id), on = state.hat === h.id;
      const b = el('button', 'item' + (on ? ' on' : own ? ' own' : state.stars < h.price ? ' poor' : ''),
        `<span class="hi">${h.icon}</span><span class="n">${de ? h.de : h.en}</span><span class="p">${on ? '✅' : own ? '👕' : '⭐ ' + h.price}</span>`);
      wire(b, () => {
        const r = chooseHat(state, h.id);
        if (r === 'poor') { Audio.play('wrong'); toast(`⭐ ${state.stars} / ${h.price}`); return; }
        if (r === 'bought') { Audio.play('fanfare'); confetti(innerWidth / 2, innerHeight * 0.3, 70, { stars: 0.8 }); Speech.stop(); Speech.say('رَائِع!', 'ar'); }
        else Audio.play('sparkle');
        onChange(); render();
      }, { silent: true });
      grid.appendChild(b);
    }
    C.querySelector('#shClose').onclick = () => { Audio.play('click'); root.classList.add('hide'); };
  };
  render();
  root.classList.remove('hide');
}
