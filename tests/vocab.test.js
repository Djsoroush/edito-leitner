// Data checks for the word list. Saved progress uses the position of each word, so the order must never change.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const words = require('../vocab.json');
const find = (w, pos = 'n') => words.find(x => x[0] === w && x[2] === pos);

test('3,123 words, in the original order', () => {
  assert.equal(words.length, 3123);
  for (const [i, w] of [[0, 'américain'], [40, 'neuf'], [1100, 'loyer'], [2150, 'postuler'], [3122, 'ne pas savoir sur quel pied danser']]) assert.equal(words[i][0], w);
});
test('every word has a Persian meaning', () => {
  assert.deepEqual(words.filter(x => !/[\u0600-\u06ff]/.test(x[3]) || /[يك]/.test(x[3])).map(x => x[0]), []);
});
test('every noun has a gender, and nothing else has one', () => {
  assert.deepEqual(words.filter(x => (x[2] === 'n') !== ['m', 'f', 'e', 'pm', 'pf'].includes(x[8])).map(x => x[0]), []);
});
test('genders that were wrong before stay correct', () => {
  for (const w of ['chaussure', 'sécurité', 'invitation', 'opinion', 'organisation', 'caméra', 'carte bancaire', 'aide']) assert.equal(find(w)[8], 'f', w);
  for (const w of ['jeudi', 'canard', 'individu', 'témoin']) assert.equal(find(w)[8], 'm', w);
});
test('words ending in -tion, -sion, -té and -ette follow the usual feminine rule', () => {
  const masculine = new Set(['été', 'côté', 'comité', 'traité']);
  assert.deepEqual(words.filter(x => x[2] === 'n' && x[8] === 'm' && /^\S*(tion|sion|té|ette)$/.test(x[0]) && !masculine.has(x[0])).map(x => x[0]), []);
});
test('no invented feminine forms', () => {
  assert.deepEqual(words.filter(x => /(oe|pse)$/.test(x[10])).map(x => x[10]), []);
});
