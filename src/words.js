// Wortschatz: alle Wörter mit Bild. Je Wort: w (Arabisch mit Vokalzeichen), en, de und genau ein Bild:
// c = Harfimon-Porträt, e = Emoji, col = Farbe, n = Zahl.
import { LETTERS, CREATURES, WORDS2 } from './data.js';
import { shuffle } from './util.js';

const MARK = /[ً-ْٰ]/;
// Buchstaben-Nummern eines Wortes (für „Wort bauen“); null, wenn Zeichen außerhalb der 28 Buchstaben vorkommen (ة ء ى …)
export function baseLetters(w) {
  const out = [];
  for (const ch0 of w.normalize('NFC')) {
    // Shadda (ّ ) wird wie die Vokalzeichen übersprungen: der Buchstabe steht nur einmal im Wort (دُبّ = د ب)
    if (MARK.test(ch0)) continue;
    const ch = 'أإآٱ'.includes(ch0) ? 'ا' : ch0;
    const idx = LETTERS.findIndex((L) => L.ch === ch);
    if (idx < 0) return null;
    out.push(idx);
  }
  return out;
}
// Anfangsbuchstabe (auch wenn danach ة o. ä. kommt)
export function firstLetter(w) {
  for (const ch0 of w.normalize('NFC')) {
    if (MARK.test(ch0)) continue;
    const ch = 'أإآٱ'.includes(ch0) ? 'ا' : ch0;
    return LETTERS.findIndex((L) => L.ch === ch);
  }
  return -1;
}

// [Wort, Bild, Englisch, Deutsch] – Bild: Emoji, '#farbe' oder Zahl
const EXTRA = [
  // Familie
  ['أُمّ', '👩', 'mother', 'Mama'], ['أَب', '👨', 'father', 'Papa'], ['وَلَد', '👦', 'boy', 'Junge'], ['بِنْت', '👧', 'girl', 'Mädchen'],
  ['جَدّ', '👴', 'grandpa', 'Opa'], ['جَدَّة', '👵', 'grandma', 'Oma'], ['طِفْل', '👶', 'baby', 'Baby'],
  // Körper
  ['عَيْن', '👁️', 'eye', 'Auge'], ['أُذُن', '👂', 'ear', 'Ohr'], ['أَنْف', '👃', 'nose', 'Nase'], ['فَم', '👄', 'mouth', 'Mund'],
  ['رِجْل', '🦶', 'foot', 'Fuß'], ['قَلْب', '❤️', 'heart', 'Herz'],
  // Farben
  ['أَحْمَر', '#ee3b3b', 'red', 'rot'], ['أَزْرَق', '#2f7bea', 'blue', 'blau'], ['أَخْضَر', '#33b85a', 'green', 'grün'], ['أَصْفَر', '#ffd21f', 'yellow', 'gelb'],
  ['أَبْيَض', '#ffffff', 'white', 'weiß'], ['أَسْوَد', '#2a2a33', 'black', 'schwarz'], ['بُرْتُقَالِيّ', '#ff8c1a', 'orange (color)', 'orange'],
  ['بَنَفْسَجِيّ', '#8f4fd8', 'purple', 'lila'], ['بُنِّيّ', '#8a5a2b', 'brown', 'braun'],
  // Zahlen
  ['وَاحِد', 1, 'one', 'eins'], ['اِثْنَان', 2, 'two', 'zwei'], ['ثَلَاثَة', 3, 'three', 'drei'], ['أَرْبَعَة', 4, 'four', 'vier'], ['خَمْسَة', 5, 'five', 'fünf'],
  ['سِتَّة', 6, 'six', 'sechs'], ['سَبْعَة', 7, 'seven', 'sieben'], ['ثَمَانِيَة', 8, 'eight', 'acht'], ['تِسْعَة', 9, 'nine', 'neun'], ['عَشَرَة', 10, 'ten', 'zehn'],
  // Natur
  ['قَمَر', '🌙', 'moon', 'Mond'], ['بَحْر', '🌊', 'sea', 'Meer'], ['جَبَل', '⛰️', 'mountain', 'Berg'], ['نَار', '🔥', 'fire', 'Feuer'],
  ['مَطَر', '🌧️', 'rain', 'Regen'], ['مَاء', '💧', 'water', 'Wasser'], ['نَخْلَة', '🌴', 'palm tree', 'Palme'], ['قَوْسُ قُزَح', '🌈', 'rainbow', 'Regenbogen'],
  // Dinge
  ['كِتَاب', '📖', 'book', 'Buch'], ['قَلَم', '✏️', 'pencil', 'Stift'], ['بَاب', '🚪', 'door', 'Tür'], ['كُرَة', '⚽', 'ball', 'Ball'],
  ['سَاعَة', '⏰', 'clock', 'Uhr'], ['مِظَلَّة', '☂️', 'umbrella', 'Regenschirm'], ['قُبَّعَة', '🎩', 'hat', 'Hut'], ['حِذَاء', '👟', 'shoe', 'Schuh'],
  ['نَظَّارَة', '👓', 'glasses', 'Brille'], ['هَاتِف', '📱', 'phone', 'Handy'], ['مَدْرَسَة', '🏫', 'school', 'Schule'], ['مَسْجِد', '🕌', 'mosque', 'Moschee'],
  ['سَيَّارَة', '🚗', 'car', 'Auto'], ['قِطَار', '🚂', 'train', 'Zug'], ['سَفِينَة', '🚢', 'ship', 'Schiff'], ['دَرَّاجَة', '🚲', 'bicycle', 'Fahrrad'],
  ['حَافِلَة', '🚌', 'bus', 'Bus'], ['بَالُون', '🎈', 'balloon', 'Luftballon'], ['طَبْل', '🥁', 'drum', 'Trommel'], ['جَرَس', '🔔', 'bell', 'Glocke'],
  ['خَيْمَة', '⛺', 'tent', 'Zelt'], ['تَاج', '👑', 'crown', 'Krone'], ['مِصْبَاح', '💡', 'lamp', 'Lampe'], ['حَقِيبَة', '🎒', 'bag', 'Tasche'],
  ['سَرِير', '🛏️', 'bed', 'Bett'], ['مِعْطَف', '🧥', 'coat', 'Mantel'], ['كَأْس', '🏆', 'trophy', 'Pokal'],
  // Essen
  ['حَلِيب', '🥛', 'milk', 'Milch'], ['بَيْضَة', '🥚', 'egg', 'Ei'], ['جُبْن', '🧀', 'cheese', 'Käse'], ['عَسَل', '🍯', 'honey', 'Honig'],
  ['بُرْتُقَال', '🍊', 'orange', 'Orange'], ['فَرَاوْلَة', '🍓', 'strawberry', 'Erdbeere'], ['بِطِّيخ', '🍉', 'watermelon', 'Wassermelone'],
  ['بَطَاطِس', '🥔', 'potato', 'Kartoffel'], ['طَمَاطِم', '🍅', 'tomato', 'Tomate'], ['كَعْكَة', '🍰', 'cake', 'Kuchen'], ['أَرُزّ', '🍚', 'rice', 'Reis'],
  // Tiere
  ['بَقَرَة', '🐄', 'cow', 'Kuh'], ['خَرُوف', '🐑', 'sheep', 'Schaf'], ['دَجَاجَة', '🐔', 'chicken', 'Huhn'], ['حُوت', '🐋', 'whale', 'Wal'],
  ['ثُعْبَان', '🐍', 'snake', 'Schlange'], ['عَنْكَبُوت', '🕷️', 'spider', 'Spinne'], ['نَمِر', '🐅', 'tiger', 'Tiger'], ['بَبَّغَاء', '🦜', 'parrot', 'Papagei'],
  ['حَمَامَة', '🕊️', 'dove', 'Taube'], ['فَأْر', '🐭', 'mouse', 'Maus'], ['نَمْلَة', '🐜', 'ant', 'Ameise'], ['دُلْفِين', '🐬', 'dolphin', 'Delfin'],
  // mehr Wörter
  ['شَمْس', '☀️', 'sun', 'Sonne'], ['نَجْمَة', '⭐', 'star', 'Stern'], ['زَهْرَة', '🌸', 'flower', 'Blume'], ['شَجَرَة', '🌳', 'tree', 'Baum'], ['وَرْدَة', '🌹', 'rose', 'Rose'],
  ['ثَلْج', '❄️', 'snow', 'Schnee'], ['رِيح', '💨', 'wind', 'Wind'], ['سَحَابَة', '☁️', 'cloud', 'Wolke'],
  ['سَمَكَة', '🐟', 'fish', 'Fisch'], ['دُبّ', '🐻', 'bear', 'Bär'], ['ذِئْب', '🐺', 'wolf', 'Wolf'], ['حِصَان', '🐴', 'horse', 'Pferd'], ['ضِفْدَع', '🐸', 'frog', 'Frosch'],
  ['نَحْلَة', '🐝', 'bee', 'Biene'], ['فَرَاشَة', '🦋', 'butterfly', 'Schmetterling'], ['سُلَحْفَاة', '🐢', 'turtle', 'Schildkröte'], ['تِمْسَاح', '🐊', 'crocodile', 'Krokodil'],
  ['تُفَّاحَة', '🍎', 'apple', 'Apfel'], ['مَوْزَة', '🍌', 'banana', 'Banane'], ['عِنَب', '🍇', 'grapes', 'Trauben'], ['خُبْز', '🍞', 'bread', 'Brot'], ['جَزَر', '🥕', 'carrot', 'Karotte'],
  ['لَيْمُون', '🍋', 'lemon', 'Zitrone'], ['ذُرَة', '🌽', 'corn', 'Mais'], ['شَاي', '🍵', 'tea', 'Tee'], ['قَهْوَة', '☕', 'coffee', 'Kaffee'], ['بِيتْزَا', '🍕', 'pizza', 'Pizza'],
  ['بَيْت', '🏠', 'house', 'Haus'], ['كُرْسِيّ', '🪑', 'chair', 'Stuhl'], ['مِفْتَاح', '🔑', 'key', 'Schlüssel'], ['مِقَصّ', '✂️', 'scissors', 'Schere'], ['هَدِيَّة', '🎁', 'gift', 'Geschenk'],
  ['قَارِب', '⛵', 'boat', 'Boot'], ['طَائِرَة', '✈️', 'airplane', 'Flugzeug'], ['صَارُوخ', '🚀', 'rocket', 'Rakete'], ['ثَوْب', '👗', 'dress', 'Kleid'],
  ['يَد', '✋', 'hand', 'Hand'], ['سِنّ', '🦷', 'tooth', 'Zahn'], ['طَبِيب', '🧑‍⚕️', 'doctor', 'Arzt'], ['صَدِيق', '🤝', 'friend', 'Freund'], ['نَوْم', '😴', 'sleep', 'Schlaf'],
  ['أُخْطُبُوط', '🐙', 'octopus', 'Krake'], ['قِرْش', '🦈', 'shark', 'Hai'], ['سَلَطْعُون', '🦀', 'crab', 'Krebs'], ['بُومَة', '🦉', 'owl', 'Eule'], ['نَسْر', '🦅', 'eagle', 'Adler'],
];

export const VOCAB = [];
CREATURES.forEach((c, i) => VOCAB.push({ w: c.word, c: i, en: c.en, de: c.de, tr: c.tr }));
WORDS2.forEach((x) => VOCAB.push({ w: x.w, e: x.e, en: x.en, de: x.de }));
EXTRA.forEach(([w, p, en, de]) => {
  if (VOCAB.some((x) => x.w === w)) return; // schon vorhanden
  const v = { w, en, de };
  if (typeof p === 'number') v.n = p; else if (p[0] === '#') v.col = p; else v.e = p;
  VOCAB.push(v);
});
VOCAB.forEach((v) => { v.first = firstLetter(v.w); v.letters = baseLetters(v.w); v.kind = v.c != null ? 'c' : v.col ? 'col' : v.n != null ? 'n' : 'e'; });

// gleiches Bild = im Rätsel nicht unterscheidbar (z. B. ضِرْس und سِنّ sind beide 🦷)
export const picKey = (v) => (v.c != null ? 'c' + v.c : v.col ?? (v.n != null ? 'n' + v.n : v.e));
export const uniquePics = (list, taken = []) => {
  const seen = new Set(taken.map(picKey));
  return list.filter((v) => !seen.has(picKey(v)) && seen.add(picKey(v)));
};
export const wordsOf = (i) => VOCAB.filter((v) => v.first === i);
export const canBuild = (v) => !!v.letters && v.letters.length >= 2 && v.letters.length <= 5;
export const wordName = (v, lang) => (lang === 'de' ? v.de : v.en);

// Bild eines Wortes als HTML (Porträt wird nur bei Bedarf erzeugt)
export function picHTML(v, portrait) {
  if (v.c != null) return `<img src="${portrait(v.c)}" alt="">`;
  if (v.col) return `<i class="swatch" style="background:${v.col}"></i>`;
  if (v.n != null) return `<span class="num">${v.n}</span>`;
  return `<span>${v.e}</span>`;
}

// Wörter für eine Stufe eines Freundes (mindestens n verschiedene, möglichst mit seinem Buchstaben)
export function stageWords(i, stage, n = 4) {
  const own = wordsOf(i);
  if (stage === 2) {
    // erst Wörter mit Bild von Dingen (das Tier selbst steht ja schon auf der Bühne), sein eigenes Wort nur wenn nötig
    const out = uniquePics(shuffle(own.filter((v) => v.kind !== 'c')));
    if (out.length < 2) out.push(...own.filter((v) => v.kind === 'c'));
    const rest = VOCAB.filter((v) => !out.includes(v) && v.kind !== 'c' && v.first !== i);
    out.push(...uniquePics(shuffle(rest), out).slice(0, Math.max(0, n - out.length)));
    return out;
  }
  // Stufe 3: baubare Wörter, kurz zuerst
  const b = VOCAB.filter(canBuild);
  const out = b.filter((v) => v.first === i);
  const withL = b.filter((v) => !out.includes(v) && v.letters.includes(i));
  const easy = b.filter((v) => !out.includes(v) && !withL.includes(v) && v.letters.length <= 3);
  [withL, easy].forEach((pool) => { const p = shuffle(pool); while (out.length < n && p.length) out.push(p.pop()); });
  return out.sort((a, b2) => a.letters.length - b2.letters.length);
}
