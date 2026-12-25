import test from 'node:test';
import assert from 'node:assert/strict';
import { LETTERS, CREATURES, WORDS2, PHRASES } from '../src/data.js';
import { VOCAB, wordsOf, canBuild, stageWords, picKey, baseLetters } from '../src/words.js';

test('28 Buchstaben, je ein Harfimon und ein Anlaut-Wort, die mit ihm beginnen', () => {
  assert.equal(LETTERS.length, 28); assert.equal(CREATURES.length, 28); assert.equal(WORDS2.length, 28);
  for (let i = 0; i < 28; i++) for (const w of [CREATURES[i].word, WORDS2[i].w]) assert.equal(VOCAB.find((v) => v.w === w).first, i, w);
});
test('jeder Buchstabe hat mindestens zwei Wörter', () => {
  for (let i = 0; i < 28; i++) assert.ok(wordsOf(i).length >= 2, LETTERS[i].tr);
});
test('Shadda verdoppelt den geschriebenen Buchstaben nicht', () => {
  assert.equal(baseLetters('دُبّ').length, 2);
});
test('Wort bauen: 2 bis 5 Buchstaben, Stufe 3 liefert vier Wörter', () => {
  for (const v of VOCAB.filter(canBuild)) assert.ok(v.letters.length >= 2 && v.letters.length <= 5, v.w);
  for (let i = 0; i < 28; i++) assert.ok(stageWords(i, 3).length >= 4);
});
test('Stufe 2 (auch Memory): vier Wörter mit vier verschiedenen Bildern', () => {
  for (let n = 0; n < 50; n++) for (let i = 0; i < 28; i++) {
    const ws = stageWords(i, 2);
    assert.ok(ws.length >= 4); assert.equal(new Set(ws.map(picKey)).size, ws.length, ws.map((v) => v.w).join(' '));
  }
});
test('alle Sätze haben Arabisch', () => { for (const [k, p] of Object.entries(PHRASES)) assert.ok(p.ar, k); });
