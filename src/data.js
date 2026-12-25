// Inhalte: Buchstaben, Wörter, Sätze (Arabisch mit Vokalzeichen, dazu Englisch/Deutsch als Hilfssprache)

// c = connects to the following letter (has initial/medial forms)
export const LETTERS = [
  { ch: 'ا', name: 'أَلِف', def: 'الأَلِف', snd: 'أَ', sounds: ['أَ', 'إِ', 'أُ'], tr: 'Alif', c: false },
  { ch: 'ب', name: 'بَاء', def: 'البَاء', snd: 'بَ', sounds: ['بَ', 'بِ', 'بُ'], tr: 'Baa', c: true },
  { ch: 'ت', name: 'تَاء', def: 'التَّاء', snd: 'تَ', sounds: ['تَ', 'تِ', 'تُ'], tr: 'Taa', c: true },
  { ch: 'ث', name: 'ثَاء', def: 'الثَّاء', snd: 'ثَ', sounds: ['ثَ', 'ثِ', 'ثُ'], tr: 'Thaa', c: true },
  { ch: 'ج', name: 'جِيم', def: 'الجِيم', snd: 'جَ', sounds: ['جَ', 'جِ', 'جُ'], tr: 'Jiim', c: true },
  { ch: 'ح', name: 'حَاء', def: 'الحَاء', snd: 'حَ', sounds: ['حَ', 'حِ', 'حُ'], tr: 'Ḥaa', c: true },
  { ch: 'خ', name: 'خَاء', def: 'الخَاء', snd: 'خَ', sounds: ['خَ', 'خِ', 'خُ'], tr: 'Khaa', c: true },
  { ch: 'د', name: 'دَال', def: 'الدَّال', snd: 'دَ', sounds: ['دَ', 'دِ', 'دُ'], tr: 'Daal', c: false },
  { ch: 'ذ', name: 'ذَال', def: 'الذَّال', snd: 'ذَ', sounds: ['ذَ', 'ذِ', 'ذُ'], tr: 'Dhaal', c: false },
  { ch: 'ر', name: 'رَاء', def: 'الرَّاء', snd: 'رَ', sounds: ['رَ', 'رِ', 'رُ'], tr: 'Raa', c: false },
  { ch: 'ز', name: 'زَاي', def: 'الزَّاي', snd: 'زَ', sounds: ['زَ', 'زِ', 'زُ'], tr: 'Zaay', c: false },
  { ch: 'س', name: 'سِين', def: 'السِّين', snd: 'سَ', sounds: ['سَ', 'سِ', 'سُ'], tr: 'Siin', c: true },
  { ch: 'ش', name: 'شِين', def: 'الشِّين', snd: 'شَ', sounds: ['شَ', 'شِ', 'شُ'], tr: 'Shiin', c: true },
  { ch: 'ص', name: 'صَاد', def: 'الصَّاد', snd: 'صَ', sounds: ['صَ', 'صِ', 'صُ'], tr: 'Saad', c: true },
  { ch: 'ض', name: 'ضَاد', def: 'الضَّاد', snd: 'ضَ', sounds: ['ضَ', 'ضِ', 'ضُ'], tr: 'Daad', c: true },
  { ch: 'ط', name: 'طَاء', def: 'الطَّاء', snd: 'طَ', sounds: ['طَ', 'طِ', 'طُ'], tr: 'Ṭaa', c: true },
  { ch: 'ظ', name: 'ظَاء', def: 'الظَّاء', snd: 'ظَ', sounds: ['ظَ', 'ظِ', 'ظُ'], tr: 'Dhaa', c: true },
  { ch: 'ع', name: 'عَيْن', def: 'العَيْن', snd: 'عَ', sounds: ['عَ', 'عِ', 'عُ'], tr: 'Ayn', c: true },
  { ch: 'غ', name: 'غَيْن', def: 'الغَيْن', snd: 'غَ', sounds: ['غَ', 'غِ', 'غُ'], tr: 'Ghayn', c: true },
  { ch: 'ف', name: 'فَاء', def: 'الفَاء', snd: 'فَ', sounds: ['فَ', 'فِ', 'فُ'], tr: 'Faa', c: true },
  { ch: 'ق', name: 'قَاف', def: 'القَاف', snd: 'قَ', sounds: ['قَ', 'قِ', 'قُ'], tr: 'Qaaf', c: true },
  { ch: 'ك', name: 'كَاف', def: 'الكَاف', snd: 'كَ', sounds: ['كَ', 'كِ', 'كُ'], tr: 'Kaaf', c: true },
  { ch: 'ل', name: 'لَام', def: 'اللَّام', snd: 'لَ', sounds: ['لَ', 'لِ', 'لُ'], tr: 'Laam', c: true },
  { ch: 'م', name: 'مِيم', def: 'المِيم', snd: 'مَ', sounds: ['مَ', 'مِ', 'مُ'], tr: 'Miim', c: true },
  { ch: 'ن', name: 'نُون', def: 'النُّون', snd: 'نَ', sounds: ['نَ', 'نِ', 'نُ'], tr: 'Nuun', c: true },
  { ch: 'ه', name: 'هَاء', def: 'الهَاء', snd: 'هَ', sounds: ['هَ', 'هِ', 'هُ'], tr: 'Haa', c: true },
  { ch: 'و', name: 'وَاو', def: 'الوَاو', snd: 'وَ', sounds: ['وَ', 'وِ', 'وُ'], tr: 'Waaw', c: false },
  { ch: 'ي', name: 'يَاء', def: 'اليَاء', snd: 'يَ', sounds: ['يَ', 'يِ', 'يُ'], tr: 'Yaa', c: true },
];

// Buchstabenformen: allein, am Anfang, in der Mitte, am Ende
export function letterForms(i) {
  const L = LETTERS[i], T = 'ـ';
  if (!L.c) return [L.ch, L.ch, T + L.ch, T + L.ch];
  return [L.ch, L.ch + T, T + L.ch + T, T + L.ch];
}

// Ähnlich aussehende Buchstaben (für Ablenker)
export const SIMILAR = [[1, 2, 3, 24, 27], [4, 5, 6], [7, 8], [9, 10, 26], [11, 12], [13, 14], [15, 16], [17, 18], [19, 20], [21, 22]];

// Die 28 Harfimon. move: walk | waddle | hop | fly | float | crawl
export const CREATURES = [
  { word: 'أَرْنَب', tr: 'Arnab', en: 'rabbit', de: 'Hase', move: 'hop', cry: 1.5 },
  { word: 'بَطَّة', tr: 'Batta', en: 'duck', de: 'Ente', move: 'waddle', cry: 1.6 },
  { word: 'تِمْسَاح', tr: 'Timsah', en: 'crocodile', de: 'Krokodil', move: 'waddle', cry: 0.8 },
  { word: 'ثَعْلَب', tr: "Tha'lab", en: 'fox', de: 'Fuchs', move: 'walk', cry: 1.3 },
  { word: 'جَمَل', tr: 'Jamal', en: 'camel', de: 'Kamel', move: 'walk', cry: 0.7 },
  { word: 'حِرْبَاء', tr: 'Hirbaa', en: 'chameleon', de: 'Chamäleon', move: 'walk', cry: 1.1 },
  { word: 'خُنْفُسَاء', tr: 'Khunfusaa', en: 'ladybug', de: 'Marienkäfer', move: 'crawl', cry: 1.8 },
  { word: 'دِينَاصُور', tr: 'Dinasur', en: 'dinosaur', de: 'Dinosaurier', move: 'walk', cry: 0.6 },
  { word: 'ذُرَة', tr: 'Dhura', en: 'corn', de: 'Mais', move: 'hop', cry: 1.4 },
  { word: 'رُمَّان', tr: 'Rumman', en: 'pomegranate', de: 'Granatapfel', move: 'hop', cry: 1.2 },
  { word: 'زَرَافَة', tr: 'Zarafa', en: 'giraffe', de: 'Giraffe', move: 'walk', cry: 0.9 },
  { word: 'سُلَحْفَاة', tr: 'Sulahfa', en: 'turtle', de: 'Schildkröte', move: 'crawl', cry: 0.8 },
  { word: 'شَمْس', tr: 'Shams', en: 'sun', de: 'Sonne', move: 'float', cry: 1.3 },
  { word: 'صَدَفَة', tr: 'Sadafa', en: 'seashell', de: 'Muschel', move: 'hop', cry: 1.6 },
  { word: 'ضِفْدَع', tr: "Difda'", en: 'frog', de: 'Frosch', move: 'hop', cry: 1.0 },
  { word: 'طَاوُوس', tr: 'Tawus', en: 'peacock', de: 'Pfau', move: 'walk', cry: 1.2 },
  { word: 'ظَرْف', tr: 'Dharf', en: 'envelope', de: 'Briefumschlag', move: 'float', cry: 1.5 },
  { word: 'عُصْفُور', tr: "'Usfur", en: 'sparrow', de: 'Spatz', move: 'hop', cry: 2.0 },
  { word: 'غَزَال', tr: 'Ghazal', en: 'gazelle', de: 'Gazelle', move: 'walk', cry: 1.2 },
  { word: 'فِيل', tr: 'Fil', en: 'elephant', de: 'Elefant', move: 'walk', cry: 0.55 },
  { word: 'قِرْد', tr: 'Qird', en: 'monkey', de: 'Affe', move: 'hop', cry: 1.4 },
  { word: 'كَنْغَر', tr: 'Kangar', en: 'kangaroo', de: 'Känguru', move: 'hop', cry: 1.0 },
  { word: 'لَيْمُون', tr: 'Laymun', en: 'lemon', de: 'Zitrone', move: 'hop', cry: 1.7 },
  { word: 'مَوْز', tr: 'Mawz', en: 'banana', de: 'Banane', move: 'walk', cry: 1.3 },
  { word: 'نَجْمَة', tr: 'Najma', en: 'star', de: 'Stern', move: 'float', cry: 1.9 },
  { word: 'هِلَال', tr: 'Hilal', en: 'crescent moon', de: 'Mondsichel', move: 'float', cry: 0.9 },
  { word: 'وَطْوَاط', tr: 'Watwat', en: 'bat', de: 'Fledermaus', move: 'fly', cry: 1.8 },
  { word: 'يَرَاعَة', tr: "Yara'a", en: 'firefly', de: 'Glühwürmchen', move: 'fly', cry: 2.1 },
];

// Zweites Wort je Buchstabe, mit Bild (Emoji) – für das Anlaut-Spiel
export const WORDS2 = [
  { w: 'أَسَد', e: '🦁', en: 'lion', de: 'Löwe' },
  { w: 'بَيْت', e: '🏠', en: 'house', de: 'Haus' },
  { w: 'تُفَّاحَة', e: '🍎', en: 'apple', de: 'Apfel' },
  { w: 'ثَلْج', e: '❄️', en: 'snow', de: 'Schnee' },
  { w: 'جَزَر', e: '🥕', en: 'carrot', de: 'Karotte' },
  { w: 'حِصَان', e: '🐴', en: 'horse', de: 'Pferd' },
  { w: 'خُبْز', e: '🍞', en: 'bread', de: 'Brot' },
  { w: 'دُبّ', e: '🐻', en: 'bear', de: 'Bär' },
  { w: 'ذِئْب', e: '🐺', en: 'wolf', de: 'Wolf' },
  { w: 'رِيشَة', e: '🪶', en: 'feather', de: 'Feder' },
  { w: 'زَهْرَة', e: '🌸', en: 'flower', de: 'Blume' },
  { w: 'سَمَكَة', e: '🐟', en: 'fish', de: 'Fisch' },
  { w: 'شَجَرَة', e: '🌳', en: 'tree', de: 'Baum' },
  { w: 'صَارُوخ', e: '🚀', en: 'rocket', de: 'Rakete' },
  { w: 'ضِرْس', e: '🦷', en: 'tooth', de: 'Zahn' },
  { w: 'طَائِرَة', e: '✈️', en: 'airplane', de: 'Flugzeug' },
  { w: 'ظَبْي', e: '🦌', en: 'deer', de: 'Reh' },
  { w: 'عِنَب', e: '🍇', en: 'grapes', de: 'Trauben' },
  { w: 'غَيْمَة', e: '☁️', en: 'cloud', de: 'Wolke' },
  { w: 'فَرَاشَة', e: '🦋', en: 'butterfly', de: 'Schmetterling' },
  { w: 'قِطَّة', e: '🐱', en: 'cat', de: 'Katze' },
  { w: 'كَلْب', e: '🐶', en: 'dog', de: 'Hund' },
  { w: 'لِسَان', e: '👅', en: 'tongue', de: 'Zunge' },
  { w: 'مِفْتَاح', e: '🔑', en: 'key', de: 'Schlüssel' },
  { w: 'نَحْلَة', e: '🐝', en: 'bee', de: 'Biene' },
  { w: 'هَدِيَّة', e: '🎁', en: 'gift', de: 'Geschenk' },
  { w: 'وَرْدَة', e: '🌹', en: 'rose', de: 'Rose' },
  { w: 'يَد', e: '✋', en: 'hand', de: 'Hand' },
];

export const ZONES = [
  { key: 'meadow', ar: 'المَرْج', en: 'Flower Meadow', de: 'Blumenwiese' },
  { key: 'desert', ar: 'الصَّحْرَاء', en: 'Desert Oasis', de: 'Wüstenoase' },
  { key: 'orchard', ar: 'البُسْتَان', en: 'Fruit Orchard', de: 'Obstgarten' },
  { key: 'beach', ar: 'الشَّاطِئ', en: 'Sunny Beach', de: 'Sonnenstrand' },
  { key: 'savanna', ar: 'السَّافَانَا', en: 'Savanna', de: 'Savanne' },
  { key: 'jungle', ar: 'الغَابَة', en: 'Jungle', de: 'Dschungel' },
  { key: 'night', ar: 'تَلُّ النُّجُوم', en: 'Star Hill', de: 'Sternenhügel' },
];
export const zoneOf = (i) => Math.floor(i / 4);

// Sätze. {name} {def} {snd} {word} {tr} werden ersetzt.
export const PHRASES = {
  welcome: { ar: 'أَهْلًا وَسَهْلًا فِي جَزِيرَةِ الحُرُوف!', en: 'Welcome to Letter Island! Tap a Harfimon to play.', de: 'Willkommen auf der Buchstaben-Insel! Tipp ein Harfimon an.' },
  hello: { ar: 'مَرْحَبًا! أَنَا {word}!', en: 'Hi! I am {tr}!', de: 'Hallo! Ich bin {tr}!' },
  myLetter: { ar: 'هَذَا حَرْفُ {def}. {snd}، {snd}، {word}!', en: 'This is the letter {L}.', de: 'Das ist der Buchstabe {L}.' },
  letsPlay: { ar: 'هَيَّا نَلْعَبْ!', en: "Let's play! Win three hearts.", de: 'Lass uns spielen! Sammle drei Herzen.' },
  find: { ar: 'أَيْنَ حَرْفُ {def}؟', en: 'Where is the letter {L}?', de: 'Wo ist der Buchstabe {L}?' },
  soundQ: { ar: 'أَيُّ صُورَةٍ تَبْدَأُ بِـ {snd}؟', en: 'Which one starts with {snd2}?', de: 'Was fängt mit {snd2} an?' },
  trace: { ar: 'اُرْسُمْ حَرْفَ {def} بِإِصْبَعِكَ.', en: 'Trace the letter {L} with your finger!', de: 'Fahr den Buchstaben {L} mit dem Finger nach!' },
  pop: { ar: 'فَرْقِعِ الفُقَاعَاتِ بِحَرْفِ {def}!', en: 'Pop the bubbles with {L}!', de: 'Lass die Blasen mit {L} platzen!' },
  tryAgain: { ar: 'حَاوِلْ مَرَّةً أُخْرَى.', en: 'Try again!', de: 'Versuch es nochmal!' },
  almost: { ar: 'تَقْرِيبًا! هَيَّا!', en: 'Almost! Keep going!', de: 'Fast! Weiter so!' },
  throwBall: { ar: 'اِرْمِ كُرَةَ الصَّدَاقَة!', en: 'Throw the friend ball!', de: 'Wirf den Freundschaftsball!' },
  newFriend: { ar: 'صَدِيقٌ جَدِيد! {word}!', en: 'A new friend!', de: 'Ein neuer Freund!' },
  friendAgain: { ar: 'أَنَا {word}! {snd}، {snd}، {word}!', en: '', de: '' },
  zoneDone: { ar: 'رَائِع! الجِسْرُ جَاهِز!', en: 'Hooray! You found all friends here. The bridge is ready!', de: 'Hurra! Du hast alle Freunde hier gefunden. Die Brücke ist fertig!' },
  locked: { ar: 'العَبْ مَعَ الأَصْدِقَاءِ هُنَا أَوَّلًا.', en: 'First make friends with all Harfimon on this island!', de: 'Freunde dich zuerst mit allen Harfimon auf dieser Insel an!' },
  champion: { ar: 'مَبْرُوك! أَنْتَ بَطَلُ الحُرُوف!', en: 'Congratulations! You know all 28 letters. You are the Letter Champion!', de: 'Glückwunsch! Du kennst alle 28 Buchstaben. Du bist Buchstaben-Champion!' },
  bookIntro: { ar: 'كِتَابُ الحُرُوف', en: 'Your letter book', de: 'Dein Buchstabenbuch' },
  starts: { ar: '{w}', en: '', de: '' },
  harakat: { ar: 'اِسْمَعْ جَيِّدًا! أَيُّ صَوْتٍ هَذَا؟', en: 'Listen closely! Which sound is it?', de: 'Hör genau hin! Welcher Laut ist das?' },
  formStart: { ar: 'كَيْفَ يَبْدُو هَذَا الحَرْفُ فِي أَوَّلِ الكَلِمَة؟', en: 'Which one is this letter at the start of a word?', de: 'Wie sieht dieser Buchstabe am Wortanfang aus?' },
  formMiddle: { ar: 'كَيْفَ يَبْدُو هَذَا الحَرْفُ فِي وَسَطِ الكَلِمَة؟', en: 'Which one is this letter in the middle of a word?', de: 'Wie sieht dieser Buchstabe in der Wortmitte aus?' },
  formEnd: { ar: 'كَيْفَ يَبْدُو هَذَا الحَرْفُ فِي آخِرِ الكَلِمَة؟', en: 'Which one is this letter at the end of a word?', de: 'Wie sieht dieser Buchstabe am Wortende aus?' },
  dIntro: { ar: 'تَحَدِّي اليَوْم! هَيَّا نُرَاجِعُ الحُرُوف.', en: 'Challenge of the day! Let us practise some letters.', de: 'Aufgabe des Tages! Wir wiederholen ein paar Buchstaben.' },
  rest: { ar: 'حَانَ وَقْتُ الرَّاحَة!', en: 'Time for a break!', de: 'Zeit für eine Pause!' },
  wIntro: { ar: 'هَيَّا نَلْعَبْ بِالكَلِمَات!', en: "Let's play with words!", de: 'Lass uns mit Wörtern spielen!' },
  mIntro: { ar: 'هَيَّا نَلْعَبْ لُعْبَةَ الذَّاكِرَة!', en: "Let's play memory!", de: 'Lass uns Memory spielen!' },
  bIntro: { ar: 'هَيَّا نُرَكِّبِ الكَلِمَات!', en: "Let's build words!", de: 'Lass uns Wörter bauen!' },
  wPic: { ar: 'أَيْنَ صُورَةُ {w}؟', en: 'Which picture fits this word?', de: 'Welches Bild passt zu diesem Wort?' },
  wHear: { ar: 'اِسْمَعْ: {w}. أَيْنَ الصُّورَة؟', en: 'Listen! Which picture is it?', de: 'Hör zu! Welches Bild ist es?' },
  wFirst: { ar: 'بِأَيِّ حَرْفٍ تَبْدَأُ {w}؟', en: 'Which letter does this word start with?', de: 'Mit welchem Buchstaben fängt das Wort an?' },
  wBuild: { ar: 'رَكِّبْ كَلِمَةَ {w} بِالحُرُوف.', en: 'Build the word with the letters!', de: 'Baue das Wort mit den Buchstaben!' },
  levelUp: { ar: 'مُسْتَوًى جَدِيد! أَحْسَنْتَ!', en: 'Level up! Great job!', de: 'Level geschafft! Super gemacht!' },
  championW: { ar: 'مَبْرُوك! أَنْتَ بَطَلُ الكَلِمَات!', en: 'Congratulations! You know the words of all your friends. You are the Word Champion!', de: 'Glückwunsch! Du kennst die Wörter aller Freunde. Du bist Wörter-Champion!' },
  championM: { ar: 'مَبْرُوك! أَنْتَ نَجْمُ الكَلِمَات!', en: 'Wow! You can build words with all your friends. You are the Word Star!', de: 'Wow! Du kannst mit allen Freunden Wörter bauen. Du bist Wort-Star!' },
};
export const PRAISE = {
  ar: ['أَحْسَنْتَ!', 'رَائِع!', 'مُمْتَاز!', 'شَاطِر!', 'بَرَافُو!', 'جَمِيل!'],
  en: ['Great job!', 'Wonderful!', 'Super!', 'Well done!', 'Yes!'],
  de: ['Super gemacht!', 'Toll!', 'Prima!', 'Klasse!', 'Genau!'],
};
