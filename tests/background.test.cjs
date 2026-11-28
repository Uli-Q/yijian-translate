'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function setup({ configured = true, basic = true, fetchImpl, database, permission = true, failCacheWrite = false, localStatus = 'available', localImpl } = {}) {
  const initial = { enabled: true, theme: 'system', pausedSites: [], endpoint: 'https://api.example.test/v1/chat/completions', apiKey: 'test-key-not-a-secret', model: 'fixture', verified: configured, basicEnabled: basic, localReady: basic };
  const db = database || { settings: structuredClone(initial) };
  let listener, removed, offscreen = false; const access = [], calls = [], localCalls = [];
  const chrome = {
    runtime: { id: 'fixture', getURL: p => `chrome-extension://fixture/${p}`, getContexts: async () => offscreen ? [{}] : [], sendMessage: async message => {
      if (message.type === 'LOCAL_STATUS') return { ok: true, data: { status: localStatus } };
      if (message.type === 'LOCAL_CANCEL') return { ok: true, data: {} };
      localCalls.push(message); return localImpl ? await localImpl(message) : { ok: true, data: { kind: 'word', translation: '船舶', explanation: '', alternatives: [] } };
    }, openOptionsPage: async () => {}, onMessage: { addListener: fn => { listener = fn; } } },
    offscreen: { createDocument: async () => { offscreen = true; } },
    storage: { local: { setAccessLevel: async x => { access.push(x.accessLevel); }, get: async key => ({ [key]: structuredClone(db[key]) }), set: async data => { if (failCacheWrite && 'translationCache' in data) throw new Error('storage quota'); Object.assign(db, structuredClone(data)); } }, session: { setAccessLevel: async x => { access.push(x.accessLevel); } } },
    tabs: { query: async () => [], sendMessage: async () => {}, onRemoved: { addListener: fn => { removed = fn; } } }, permissions: { contains: async () => permission, onRemoved: { addListener: () => {} } }
  };
  const result = { kind: 'word', translation: '发布', explanation: '', alternatives: [] };
  const context = vm.createContext({ chrome, URL, URLSearchParams, TextEncoder, structuredClone, crypto: require('node:crypto').webcrypto, AbortController, setTimeout, clearTimeout, fetch: async (url, init) => {
    calls.push({ url, method: init.method });
    if (fetchImpl) return fetchImpl(url, init);
    return { ok: true, status: 200, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(result) } }] }) };
  } });
  context.importScripts = (...files) => { for (const file of files) vm.runInContext(fs.readFileSync(path.join(__dirname, '../extension', file), 'utf8'), context); };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../extension/background.js'), 'utf8'), context);
  const ui = { id: 'fixture', url: 'chrome-extension://fixture/ui/options.html' }, page = { id: 'fixture', frameId: 0, tab: { id: 7, url: 'https://docs.example.test/a' } };
  return { send: (message, sender = page) => new Promise(resolve => listener(message, sender, resolve)), ui, page, saved: () => db.settings, database: db, access, calls, localCalls, removed: id => removed(id) };
}
test('content scripts receive only public settings and cannot read credentials or change connection', async () => {
  const app = setup(); const state = await app.send({ type: 'GET_STATE' });
  assert.equal(state.ok, true); assert.equal(state.data.configured, true); assert.ok(!JSON.stringify(state).includes('test-key'));
  assert.deepEqual(app.access, ['TRUSTED_CONTEXTS', 'TRUSTED_CONTEXTS']);
  for (const type of ['GET_CONFIG', 'TEST_AND_SAVE', 'CLEAR_KEY', 'SET_PREFERENCES', 'SET_BASIC', 'CLEAR_CACHE']) {
    const reply = await app.send({ type, config: {} }); assert.equal(reply.ok, false); assert.equal(reply.error.code, 'FORBIDDEN');
  }
});
test('foreign extension requests are rejected', async () => {
  const app = setup(); const reply = await app.send({ type: 'GET_STATE' }, { id: 'other' }); assert.equal(reply.error.code, 'FORBIDDEN');
});
test('options page remains trusted when the browser includes its tab metadata', async () => {
  const app = setup(); const reply = await app.send({ type: 'GET_CONFIG' }, { ...app.ui, tab: { id: 12, url: app.ui.url } });
  assert.equal(reply.ok, true); assert.equal(reply.data.hasKey, true);
});
test('failed connection test keeps the prior working config intact and hides secret response data', async () => {
  const app = setup({ fetchImpl: async () => ({ ok: false, status: 401 }) }); const before = app.saved();
  const reply = await app.send({ type: 'TEST_AND_SAVE', config: { endpoint: 'https://api.example.test', model: 'bad', apiKey: 'bad-key' } }, app.ui);
  assert.equal(reply.error.code, 'AUTH'); assert.deepEqual(app.saved(), before);
});
test('moving to another endpoint origin requires a new key', async () => {
  const app = setup(); const reply = await app.send({ type: 'TEST_AND_SAVE', config: { endpoint: 'https://other.example.test', model: 'fixture', apiKey: '' } }, app.ui);
  assert.equal(reply.error.code, 'CONFIG'); assert.equal(app.saved().endpoint, 'https://api.example.test/v1/chat/completions');
});
test('successful test saves a verified config without exposing the key to UI reads', async () => {
  const app = setup({ configured: false });
  const reply = await app.send({ type: 'TEST_AND_SAVE', config: { endpoint: 'https://api.example.test/v1', model: 'new-model', apiKey: '' } }, app.ui);
  assert.equal(reply.ok, true); assert.equal(app.saved().verified, true); assert.equal(app.saved().model, 'new-model');
  const read = await app.send({ type: 'GET_CONFIG' }, app.ui); assert.equal(read.data.hasKey, true); assert.ok(!JSON.stringify(read).includes('test-key'));
});
test('paused websites and unconfigured connections cannot call the model', async () => {
  let calls = 0; const app = setup({ configured: false, fetchImpl: async () => { calls++; } });
  const request = { type: 'TRANSLATE_AI', requestId: 'one', input: { selectedText: 'ship' } };
  assert.equal((await app.send(request)).error.code, 'NOT_CONFIGURED');
  await app.send({ type: 'SET_PREFERENCES', hostname: 'docs.example.test', paused: true }, app.ui);
  assert.equal((await app.send(request)).error.code, 'PAUSED'); assert.equal(calls, 0);
});
test('cancel messages are bound to the original request, and removing a key stops active inference', async () => {
  let active;
  const app = setup({ fetchImpl: async (_, init) => new Promise((resolve, reject) => { active = init.signal; init.signal.addEventListener('abort', () => reject(new Error('aborted'))); }) });
  const request = app.send({ type: 'TRANSLATE_AI', requestId: 'new', input: { selectedText: 'ship' } });
  while (!active) await new Promise(resolve => setTimeout(resolve, 1));
  await app.send({ type: 'CANCEL', requestId: 'old' }); assert.equal(active.aborted, false);
  await app.send({ type: 'CLEAR_KEY' }, app.ui); assert.equal((await request).error.code, 'CANCELLED'); assert.equal(app.saved().apiKey, ''); assert.equal(app.saved().verified, false);
});

const basicRequest = { type: 'TRANSLATE_BASIC', protocolVersion: 3, requestId: 'basic-one', input: { selectedText: 'ship', contextBefore: 'private context', contextAfter: 'private context' } };
test('basic translation works without AI configuration, sends only selection, and persists across worker restarts', async () => {
  const app = setup({ configured: false });
  const first = await app.send(basicRequest); assert.equal(first.ok, true); assert.equal(first.data.source, 'basic'); assert.equal(first.data.cached, false);
  assert.equal(app.calls.length, 0); assert.equal(app.localCalls.length, 1); assert.deepEqual(structuredClone(app.localCalls[0].input), { selectedText: 'ship' });
  const anotherPage = { ...app.page, tab: { id: 8, url: 'https://another.test' } };
  assert.equal((await app.send(basicRequest, anotherPage)).data.cached, true); assert.equal(app.localCalls.length, 1);
  const restarted = setup({ database: app.database });
  assert.equal((await restarted.send(basicRequest)).data.cached, true); assert.equal(restarted.localCalls.length, 0);
  await restarted.send({ type: 'CLEAR_CACHE' }, restarted.ui);
  assert.equal((await restarted.send(basicRequest)).data.cached, false); assert.equal(restarted.localCalls.length, 1); assert.equal(restarted.calls.length, 0);
});
test('legacy automatic paid messages are rejected, with old settings preserved on upgrade', async () => {
  const app = setup(); delete app.database.settings.basicEnabled; delete app.database.settings.localReady;
  const before = structuredClone(app.saved());
  assert.equal((await app.send({ type: 'TRANSLATE', requestId: 'old', input: { selectedText: 'ship' } })).error.code, 'UPDATE_REQUIRED');
  assert.equal((await app.send(basicRequest)).error.code, 'LOCAL_SETUP');
  assert.equal((await app.send({ ...basicRequest, protocolVersion: undefined })).error.code, 'UPDATE_REQUIRED');
  assert.equal(app.calls.length, 0);
  await app.send({ type: 'SET_BASIC', enabled: true }, app.ui);
  assert.equal(app.saved().apiKey, before.apiKey); assert.equal(app.saved().endpoint, before.endpoint); assert.equal(app.saved().model, before.model); assert.equal(app.saved().persistentCache, true);
});
test('unavailable models, local errors and over-limit selections never fall back to AI', async () => {
  for (const code of ['LOCAL_SETUP', 'LOCAL_UNSUPPORTED', 'LOCAL_TRANSLATION']) {
    const app = setup({ localImpl: async () => ({ ok: false, error: { code, message: 'local failure' } }) });
    const reply = await app.send(basicRequest); assert.equal(reply.error.code, code); assert.equal(app.calls.length, 0); assert.equal(app.localCalls.length, 1);
  }
  const app = setup();
  assert.equal((await app.send({ ...basicRequest, input: { selectedText: 'a'.repeat(5000) } })).ok, true);
  assert.equal((await app.send({ ...basicRequest, input: { selectedText: 'a'.repeat(5001) } })).error.code, 'TOO_LONG'); assert.equal(app.calls.length, 0);
});
test('local translation is independent of cloud permissions, and setup checks actual model readiness', async () => {
  const app = setup({ permission: false });
  assert.equal((await app.send(basicRequest)).ok, true);
  assert.equal((await app.send({ ...basicRequest, type: 'TRANSLATE_AI' })).error.code, 'PERMISSION');
  assert.equal((await app.send({ type: 'SET_BASIC', enabled: true }, app.ui)).ok, true); assert.equal(app.calls.length, 0);
  const missing = setup({ localStatus: 'downloadable', basic: false });
  assert.equal((await missing.send({ type: 'SET_BASIC', enabled: true }, missing.ui)).error.code, 'LOCAL_SETUP'); assert.equal(missing.saved().localReady, false);
});
test('AI is explicit and cached separately by context, model and prompt version', async () => {
  const app = setup();
  const request = { ...basicRequest, type: 'TRANSLATE_AI' };
  assert.equal((await app.send(request)).data.cached, false); assert.equal((await app.send(request)).data.cached, true); assert.equal(app.calls.length, 1);
  await app.send({ ...request, input: { ...request.input, contextBefore: 'A cargo ' } }); assert.equal(app.calls.length, 2);
  app.database.settings.model = 'other-model'; await app.send(request); assert.equal(app.calls.length, 3);
  const disk = JSON.stringify(app.database.translationCache);
  assert.ok(!disk.includes('test-key')); assert.ok(!disk.includes('private context')); assert.ok(!disk.includes('https://'));
});
test('disabling persistent cache clears it and avoids disk writes until reenabled', async () => {
  const app = setup(); await app.send(basicRequest);
  await app.send({ type: 'SET_PREFERENCES', persistentCache: false }, app.ui);
  assert.equal(app.database.translationCache.length, 0);
  await app.send(basicRequest); await app.send(basicRequest); assert.equal(app.localCalls.length, 3); assert.equal(app.calls.length, 0); assert.equal(app.database.translationCache.length, 0);
});
test('cache storage failure does not lose an already paid successful result', async () => {
  const app = setup({ failCacheWrite: true });
  const reply = await app.send({ ...basicRequest, type: 'TRANSLATE_AI' }); assert.equal(reply.ok, true); assert.equal(app.calls.length, 1); assert.equal(reply.data.translation, '发布');
});
test('clearing cache during a request prevents that request repopulating the cache', async () => {
  let finish;
  const app = setup({ localImpl: async () => new Promise(resolve => { finish = () => resolve({ ok: true, data: { kind: 'word', translation: '船', explanation: '', alternatives: [] } }); }) });
  const pending = app.send(basicRequest); while (!finish) await new Promise(resolve => setTimeout(resolve, 1));
  await app.send({ type: 'CLEAR_CACHE' }, app.ui); finish(); assert.equal((await pending).ok, true); assert.equal(app.database.translationCache.length, 0);
});

test('upgrade ignores old MyMemory results but preserves valid AI cache and credentials', async () => {
  const app = setup(); const hash = text => require('node:crypto').createHash('sha256').update(text).digest('hex');
  const C = require('../extension/shared/core.js'), now = Date.now();
  const oldBasic = 'basic:' + hash(JSON.stringify(['mymemory-v1', 'en|zh-CN', 'ship']));
  const ai = 'ai:' + hash(C.cacheKey(C.requestData(basicRequest.input), app.saved()));
  const entry = (key, engine, translation) => ({ key, engine, result: { kind: 'word', translation, explanation: '', alternatives: [] }, created: now, used: now });
  app.database.translationCache = [entry(oldBasic, 'basic', '旧 MyMemory 结果'), entry(ai, 'ai', '原 AI 缓存')];
  assert.equal((await app.send(basicRequest)).data.translation, '船舶'); assert.equal(app.localCalls.length, 1);
  const reply = await app.send({ ...basicRequest, type: 'TRANSLATE_AI' }); assert.equal(reply.data.translation, '原 AI 缓存'); assert.equal(reply.data.cached, true); assert.equal(app.calls.length, 0);
  assert.equal(app.saved().apiKey, 'test-key-not-a-secret');
});
test('settings detect a removed model without overwriting stored AI settings', async () => {
  const app = setup({ localStatus: 'downloadable' });
  const reply = await app.send({ type: 'GET_CONFIG' }, app.ui); assert.equal(reply.data.basicAvailable, false); assert.equal(reply.data.localStatus, 'downloadable'); assert.equal(reply.data.configured, true);
});
