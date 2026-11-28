'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { Engine } = require('../extension/shared/local.js');
const { Bridge } = require('../extension/shared/local-bridge.js');

test('ordinary selection never starts model download, regardless of unavailable state', async () => {
  for (const status of ['downloadable', 'downloading', 'unavailable']) {
    let creates = 0; const engine = new Engine({ api: { availability: async () => status, create: async () => { creates++; } } });
    await assert.rejects(engine.translate({ selectedText: 'ship' }), e => ['LOCAL_SETUP', 'LOCAL_UNSUPPORTED'].includes(e.code)); assert.equal(creates, 0);
  }
  await assert.rejects(new Engine({ api: null }).translate({ selectedText: 'ship' }), e => e.code === 'LOCAL_UNSUPPORTED');
});
test('explicit preparation starts create synchronously, reports download progress and reuses the model', async () => {
  let creates = 0, sent, progress;
  const engine = new Engine({ api: { availability: async () => 'downloadable', create: options => {
    creates++; options.monitor({ addEventListener: (_, fn) => fn({ loaded: 1, total: 2 }) });
    assert.equal(options.sourceLanguage, 'en'); assert.equal(options.targetLanguage, 'zh-Hans');
    return Promise.resolve({ translate: async text => { sent = text; return '本机译文'; }, destroy: () => {} });
  } } });
  try {
    const preparing = engine.prepare({ onProgress: value => { progress = value; } }); assert.equal(creates, 1); await preparing; assert.equal(progress, .5);
    const result = await engine.translate({ selectedText: 'a'.repeat(700), contextBefore: 'private context' }); assert.equal(sent.length, 700); assert.equal(result.translation, '本机译文'); assert.equal(creates, 1);
  } finally { engine.destroy(); }
});
test('downloaded local model supports complete 5000-character selections without truncation', async () => {
  let sent;
  const engine = new Engine({ api: { availability: async () => 'available', create: async () => ({ translate: async text => { sent = text; return '完整译文'; }, destroy: () => {} }) } });
  try {
    await engine.translate({ selectedText: 'a'.repeat(5000) }); assert.equal(sent.length, 5000);
    await assert.rejects(engine.translate({ selectedText: 'a'.repeat(5001) }), e => e.code === 'TOO_LONG');
  } finally { engine.destroy(); }
});
test('cancellation and bad local output cannot be mistaken for valid translations', async () => {
  let active;
  const engine = new Engine({ api: { availability: async () => 'available', create: async () => ({ translate: async (_, { signal }) => new Promise((resolve, reject) => { active = true; signal.addEventListener('abort', () => reject(new Error())); }), destroy: () => {} }) } });
  try {
    const controller = new AbortController(); const pending = engine.translate({ selectedText: 'ship' }, { signal: controller.signal });
    while (!active) await new Promise(resolve => setTimeout(resolve, 1)); controller.abort(); await assert.rejects(pending, e => e.code === 'CANCELLED');
  } finally { engine.destroy(); }
  for (const output of ['', ' ', null, '中'.repeat(18001)]) {
    const bad = new Engine({ api: { availability: async () => 'available', create: async () => ({ translate: async () => output, destroy: () => {} }) } });
    try { await assert.rejects(bad.translate({ selectedText: 'ship' }), e => e.code === 'LOCAL_RESULT'); } finally { bad.destroy(); }
  }
});
test('model download failure is a setup error and does not leave a stuck creation promise', async () => {
  let creates = 0;
  const engine = new Engine({ api: { create: async () => { creates++; throw new Error('download blocked'); } } });
  await assert.rejects(engine.prepare(), e => e.code === 'LOCAL_SETUP');
  await assert.rejects(engine.prepare(), e => e.code === 'LOCAL_SETUP'); assert.equal(creates, 2);
  const sync = new Engine({ api: { create: () => { throw new Error('blocked'); } } });
  await assert.rejects(sync.prepare(), e => e.code === 'LOCAL_SETUP');
});

test('offscreen host refuses webpage senders and only accepts internal local jobs', async () => {
  const vm = require('node:vm'), fs = require('node:fs'); let listener, translated = 0;
  const C = require('../extension/shared/core.js');
  const frame = { contentWindow: { YijianLocal: { Engine: class { async status() { return 'available'; } async translate() { translated++; return { kind: 'word', translation: '本机', explanation: '', alternatives: [] }; } } } } };
  const context = vm.createContext({ YijianCore: C, document: { getElementById: () => frame }, chrome: { runtime: { id: 'fixture', onMessage: { addListener: fn => { listener = fn; } } } }, AbortController, setTimeout, clearTimeout });
  vm.runInContext(fs.readFileSync(require('node:path').join(__dirname, '../extension/local/host.js'), 'utf8'), context);
  const request = { target: 'local-engine', type: 'LOCAL_TRANSLATE', requestId: 'one', input: { selectedText: 'ship' } };
  const send = sender => new Promise(resolve => listener(request, sender, resolve));
  assert.equal((await send({ id: 'fixture', tab: { id: 1 } })).error.code, 'FORBIDDEN'); assert.equal((await send({ id: 'other' })).error.code, 'FORBIDDEN'); assert.equal(translated, 0);
  assert.equal((await send({ id: 'fixture' })).ok, true); assert.equal(translated, 1);
});
function browser(send) {
  let created = 0, exists = false; const messages = [];
  return { messages, created: () => created, api: { runtime: { getURL: path => 'chrome-extension://fixture/' + path, getContexts: async () => exists ? [{}] : [], sendMessage: async message => { messages.push(message); return send ? send(message) : { ok: true, data: { status: 'available' } }; } }, offscreen: { createDocument: async options => { created++; assert.deepEqual(options.reasons, ['IFRAME_SCRIPTING']); await new Promise(resolve => setTimeout(resolve, 1)); exists = true; } } } };
}
test('concurrent local requests share one offscreen document and transmit no context to its frame', async () => {
  const f = browser(), bridge = new Bridge(f.api);
  await Promise.all([bridge.status(), bridge.translate({ selectedText: 'ship', contextBefore: 'private', contextAfter: 'private' })]);
  assert.equal(f.created(), 1); assert.deepEqual(f.messages.find(x => x.type === 'LOCAL_TRANSLATE').input, { selectedText: 'ship' });
});
test('local request cancellation and timeout stop the corresponding frame job without retry', async () => {
  const f = browser(message => message.type === 'LOCAL_CANCEL' ? { ok: true, data: {} } : new Promise(() => {})), bridge = new Bridge(f.api);
  await assert.rejects(bridge.request('LOCAL_TRANSLATE', { selectedText: 'ship' }, { timeoutMs: 5 }), e => e.code === 'LOCAL_TIMEOUT');
  const controller = new AbortController(); const pending = bridge.translate({ selectedText: 'ship' }, { signal: controller.signal });
  while (f.messages.filter(x => x.type === 'LOCAL_TRANSLATE').length < 2) await new Promise(resolve => setTimeout(resolve, 1));
  controller.abort(); await assert.rejects(pending, e => e.code === 'CANCELLED');
  assert.equal(f.messages.filter(x => x.type === 'LOCAL_CANCEL').length, 2); assert.equal(f.messages.filter(x => x.type === 'LOCAL_TRANSLATE').length, 2);
});
