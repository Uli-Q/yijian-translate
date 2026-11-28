'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const K = require('../extension/shared/cache.js');
const good = { kind: 'word', translation: '船', explanation: '', alternatives: [] };
function fixture() {
  const db = {};
  return { db, storage: { get: async key => ({ [key]: structuredClone(db[key]) }), set: async data => Object.assign(db, structuredClone(data)) } };
}
test('persistent cache survives reload, expires exactly after 30 days, and uses a fixed creation time', async () => {
  const f = fixture(); let now = 1000;
  const cache = new K.Cache(f.storage, { now: () => now }); await cache.put('one', 'basic', good);
  now += K.TTL - 1; assert.deepEqual(await cache.get('one'), good);
  assert.equal((await cache.get('one', { metadata: true })).expiresAt, 1000 + K.TTL);
  const restarted = new K.Cache(f.storage, { now: () => now }); assert.deepEqual(await restarted.get('one'), good);
  now++; assert.equal(await restarted.get('one'), null); assert.equal(f.db.translationCache.length, 0);
});
test('cache evicts least recently used entries under both count and byte limits', async () => {
  const f = fixture(); let now = 1;
  const cache = new K.Cache(f.storage, { now: () => now++, maxEntries: 2 });
  await cache.put('a', 'basic', good); await cache.put('b', 'basic', good); await cache.get('a'); await cache.put('c', 'basic', good);
  assert.equal(await cache.get('b'), null); assert.deepEqual(await cache.get('a'), good);
  const small = new K.Cache(fixture().storage, { maxBytes: 500 });
  await small.put('large', 'ai', { ...good, translation: '中'.repeat(500) }); assert.equal((await small.stats()).count, 0); assert.ok((await small.stats()).bytes <= 500);
});
test('serialized writes retain concurrent entries and clear invalidates old writers', async () => {
  const cache = new K.Cache(fixture().storage);
  await Promise.all(Array.from({ length: 30 }, (_, i) => cache.put(String(i), 'basic', good)));
  assert.equal((await cache.stats()).count, 30);
  const old = cache.epoch; await cache.clear(); await cache.put('late', 'ai', good, old); assert.equal((await cache.stats()).count, 0);
  await cache.configure(false); await cache.put('off', 'ai', good); assert.equal(await cache.get('off'), null);
});
test('cache keys separate providers and context without storing raw text or endpoint', async () => {
  const input = { selectedText: 'ship', contextBefore: 'We ', contextAfter: ' features.' }, config = { endpoint: 'https://api.example.test', model: 'one' };
  assert.equal(await K.key('basic', input, config), await K.key('basic', { ...input, contextBefore: 'cargo ' }, config));
  assert.notEqual(await K.key('ai', input, config), await K.key('ai', { ...input, contextBefore: 'cargo ' }, config));
  assert.notEqual(await K.key('ai', input, config), await K.key('ai', input, { ...config, model: 'two' }));
  assert.ok(!String(await K.key('ai', input, config)).includes('ship'));
});
