import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitize, note, mastery, hasSticker, weakest, dailyOpen, dayKey, exportCode, importCode } from '../src/progress.js';

test('kaputter oder leerer Spielstand wird gültig', () => {
  for (const raw of [null, 'x', { v: 2 }, { v: 1, caught: 'ja', lvl: null, stars: 'viele', stats: 7, hats: {} }]) {
    const s = sanitize(raw, 'de');
    assert.deepEqual(s.caught, []); assert.equal(s.lvl.length, 28); assert.equal(s.stars, 0); assert.deepEqual(s.stats, {});
  }
});
test('alter Spielstand (ohne neue Felder) bleibt erhalten', () => {
  const s = sanitize({ v: 1, caught: [0, 1, 1, 99], stars: 12, follower: 1, lvl: [2] }, 'de');
  assert.deepEqual(s.caught, [0, 1]); assert.equal(s.stars, 12); assert.equal(s.lvl[0], 2); assert.equal(s.lvl[1], 1); assert.equal(s.follower, 1);
});
test('Lernstand: wackelt, lernt, sitzt; Wackelkandidaten zuerst', () => {
  const s = sanitize({ v: 1, caught: [0, 1, 2] }, 'de');
  assert.equal(mastery(s, 0), 0);
  note(s, 0, true); note(s, 0, true); note(s, 0, true);
  note(s, 1, false);
  note(s, 2, true);
  assert.deepEqual([0, 1, 2].map((i) => mastery(s, i)), [3, 1, 2]);
  assert.deepEqual(weakest(s, 2), [1, 2]);
});
test('Tagesaufgabe: ab drei Freunden, einmal am Tag', () => {
  const s = sanitize({ v: 1, caught: [0, 1] }, 'de');
  assert.equal(dailyOpen(s), false);
  s.caught.push(2); assert.equal(dailyOpen(s), true);
  s.daily = dayKey(); assert.equal(dailyOpen(s), false);
});
test('Sicherungscode hin und zurück, Unsinn wird abgelehnt', () => {
  const s = sanitize({ v: 1, caught: [3], stars: 42, hats: ['crown'], hat: 'crown' }, 'de');
  assert.deepEqual(importCode(' ' + exportCode(s) + '\n', 'de'), s);
  for (const bad of ['', 'HARFI1.@@@', 'HARFI1.' + btoa('{"v":9}'), 'hallo']) assert.equal(importCode(bad), null);
});
test('Insel-Sticker erst, wenn alle vier Buchstaben sitzen', () => {
  const s = sanitize({ v: 1 }, 'de');
  for (let i = 0; i < 3; i++) for (let n = 0; n < 3; n++) note(s, i, true);
  assert.equal(hasSticker(s, 0), false);
  for (let n = 0; n < 3; n++) note(s, 3, true);
  assert.equal(hasSticker(s, 0), true);
});
