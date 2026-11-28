'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = name => fs.readFileSync(path.join(__dirname, '../extension', name), 'utf8');
async function page(html) {
  const { Window } = await import('happy-dom');
  const window = new Window({ url: 'https://docs.example.test/', width: 1000, height: 800 });
  window.document.body.innerHTML = html;
  const rect = { left: 200, top: 400, width: 55, height: 22, bottom: 422, right: 255 };
  window.Element.prototype.getClientRects = function () { return this.closest('[hidden]') ? [] : [rect]; };
  window.Range.prototype.getClientRects = () => [rect];
  for (const file of ['shared/core.js', 'content/capture.js', 'content/card.js', 'content/reader.js']) window.eval(source(file));
  return window;
}
function select(window, element, start = 0, end) {
  const node = window.document.querySelector(element).firstChild;
  const range = window.document.createRange(); range.setStart(node, start); range.setEnd(node, end ?? node.length);
  const selection = window.document.getSelection(); selection.removeAllRanges(); selection.addRange(range);
  return range;
}
const good = { kind: 'word', translation: '发布', explanation: '这里指发布功能。', alternatives: [] };
function bridge(overrides = {}) { return { state: async () => ({ enabled: true, configured: true, theme: 'system', endpoint: 'https://example.test', model: 'fixture' }), basic: async () => good, ai: async () => good, cancel: () => {}, openSettings: () => {}, ...overrides }; }
test('selection context crosses inline elements and excludes unrelated paragraphs and hidden text', async () => {
  const w = await page('<p>Unrelated navigation.</p><p>We plan to <em>ship</em><span hidden>secret hidden content</span> this feature next week.</p><p>Unrelated footer.</p>');
  try {
    select(w, 'em'); const snapshot = w.YijianCapture.capture();
    assert.equal(snapshot.input.selectedText, 'ship'); assert.equal(snapshot.input.contextBefore, 'We plan to '); assert.equal(snapshot.input.contextAfter, ' this feature next week.');
    assert.ok(!JSON.stringify(snapshot.input).includes('secret'));
    assert.ok(!JSON.stringify(snapshot.input).includes('Unrelated'));
  } finally { await w.happyDOM.abort(); }
});
test('editable and non-English selections are ignored', async () => {
  const w = await page('<div contenteditable="true"><p>Editable English</p></div><p id="zh">中文内容</p>');
  try { select(w, 'div p'); assert.equal(w.YijianCapture.capture(), null); select(w, '#zh'); assert.equal(w.YijianCapture.capture(), null); }
  finally { await w.happyDOM.abort(); }
});
test('word sense is recomputed when the context changes even for the same selected word', async () => {
  const w = await page('<p>We <em>ship</em> features.</p>');
  let calls = 0;
  const reader = new w.YijianReader.Reader(bridge({ ai: async () => { calls++; return good; } }));
  try {
    await reader.refresh(); select(w, 'em'); const first = w.YijianCapture.capture();
    await reader.run(first); assert.equal(calls, 0); await reader.choose('ai'); await reader.run(first); await reader.choose('ai'); assert.equal(calls, 1);
    const another = { ...first, input: { ...first.input, contextBefore: 'A cargo ' } };
    await reader.run(another); await reader.choose('ai'); assert.equal(calls, 2);
  } finally { reader.destroy(); await w.happyDOM.abort(); }
});
test('a slow old response cannot replace a newer translation or reopen a dismissed card', async () => {
  const w = await page('<p><em>ship</em></p>'); const jobs = [];
  const reader = new w.YijianReader.Reader(bridge({ basic: () => new Promise(resolve => jobs.push(resolve)) }));
  try {
    await reader.refresh(); select(w, 'em'); const snapshot = w.YijianCapture.capture();
    const old = reader.run(snapshot); const recent = reader.run({ ...snapshot, input: { ...snapshot.input, selectedText: 'release' } });
    jobs[1]({ ...good, translation: '最新译文' }); await recent;
    jobs[0]({ ...good, translation: '过期译文' }); await old;
    assert.equal(reader.card.translation, '最新译文');
    const dismissed = reader.run(snapshot, true); reader.dismiss(); jobs[2](good); await dismissed;
    assert.equal(reader.card.visible, false); assert.equal(reader.card.translation, '');
  } finally { reader.destroy(); await w.happyDOM.abort(); }
});
test('page and model markup is rendered as text, never executable HTML', async () => {
  const w = await page('<p>ship</p>'); const card = new w.YijianUI.Card();
  try {
    const attack = '<img src=x onerror="window.pwned=1">';
    card.result({ selectedText: attack }, { ...good, translation: attack, explanation: attack, alternatives: [attack] }, { left: 200, top: 400, bottom: 420, width: 50 });
    assert.equal(card.shadow.querySelectorAll('img').length, 0); assert.ok(card.shadow.textContent.includes(attack)); assert.equal(w.pwned, undefined);
    card.hide(); assert.equal(card.host.style.getPropertyValue('display'), 'none');
  } finally { card.destroy(); await w.happyDOM.abort(); }
});
test('settings-disabled and unconfigured states never request paid inference', async () => {
  const w = await page('<p><em>ship</em></p>'); let calls = 0;
  let basicCalls = 0;
  const reader = new w.YijianReader.Reader(bridge({ state: async () => ({ enabled: true, configured: false }), ai: async () => { calls++; return good; }, basic: async () => { basicCalls++; return good; } }));
  try {
    await reader.refresh(); select(w, 'em'); const snapshot = w.YijianCapture.capture(); await reader.run(snapshot); assert.equal(calls, 0); assert.equal(basicCalls, 1); assert.equal(reader.card.translation, good.translation);
    await reader.choose('ai'); assert.equal(calls, 0); assert.ok(reader.card.shadow.textContent.includes('连接 AI 服务'));
    reader.state.enabled = false; reader.dismiss(); await reader.run(snapshot); assert.equal(calls, 0); assert.equal(reader.card.visible, false);
  } finally { reader.destroy(); await w.happyDOM.abort(); }
});
test('webpage-dispatched synthetic pointer events cannot trigger paid inference', async () => {
  const w = await page('<p><em>ship</em></p>'); let calls = 0;
  const reader = new w.YijianReader.Reader(bridge({ basic: async () => { calls++; return good; }, ai: async () => { calls++; return good; } }));
  try {
    await reader.refresh(); select(w, 'em');
    w.document.querySelector('em').dispatchEvent(new w.PointerEvent('pointerup', { bubbles: true, button: 0 }));
    await new Promise(resolve => setTimeout(resolve, 240));
    assert.equal(calls, 0); assert.equal(reader.card.visible, false);
  } finally { reader.destroy(); await w.happyDOM.abort(); }
});

test('only explicit AI action calls inference; duplicate clicks and switching reuse results', async () => {
  const w = await page('<p><em>ship</em></p>'); let basicCalls = 0, aiCalls = 0, finish;
  const reader = new w.YijianReader.Reader(bridge({ basic: async () => { basicCalls++; return { ...good, translation: '船', cached: true }; }, ai: () => { aiCalls++; return new Promise(resolve => { finish = resolve; }); } }));
  try {
    await reader.refresh(); select(w, 'em'); const snapshot = w.YijianCapture.capture(); await reader.run(snapshot);
    assert.equal(basicCalls, 1); assert.equal(aiCalls, 0); assert.ok(reader.card.badge.textContent.includes('本机')); assert.ok(reader.card.hint.textContent.includes('已缓存')); assert.equal(reader.card.upgrade.hidden, false);
    const request = reader.choose('ai'); await reader.choose('ai'); assert.equal(aiCalls, 1); assert.equal(reader.card.upgrade.hidden, true);
    finish(good); await request;
    await reader.choose('basic'); assert.equal(reader.card.translation, '船'); assert.ok(reader.card.aiButton.textContent.includes('已缓存'));
    await reader.choose('ai'); assert.equal(reader.card.translation, '发布'); assert.equal(aiCalls, 1); assert.equal(basicCalls, 1);
    await reader.run(snapshot); assert.equal(reader.card.translation, '船'); assert.equal(aiCalls, 1);
  } finally { reader.destroy(); await w.happyDOM.abort(); }
});
test('late basic response cannot overwrite chosen AI and basic failure never escalates', async () => {
  const w = await page('<p><em>ship</em></p>'); let finishBasic, aiCalls = 0;
  const reader = new w.YijianReader.Reader(bridge({ basic: () => new Promise(resolve => { finishBasic = resolve; }), ai: async () => { aiCalls++; return good; } }));
  try {
    await reader.refresh(); select(w, 'em'); const snapshot = w.YijianCapture.capture(); const basic = reader.run(snapshot);
    await reader.choose('ai'); finishBasic({ ...good, translation: '旧基础结果' }); await basic;
    assert.equal(reader.card.translation, '发布'); assert.equal(aiCalls, 1);
    reader.bridge.basic = async () => { throw new w.YijianCore.AppError('LOCAL_TRANSLATION', '本机模型暂不可用'); };
    await reader.run({ ...snapshot, input: { selectedText: 'different' } });
    assert.equal(aiCalls, 1); assert.equal(reader.card.upgrade.hidden, false); assert.ok(reader.card.body.textContent.includes('本机模型暂不可用'));
  } finally { reader.destroy(); await w.happyDOM.abort(); }
});

test('page memory does not extend the persistent cache original expiry', async () => {
  const w = await page('<p><em>ship</em></p>'); let calls = 0;
  const reader = new w.YijianReader.Reader(bridge({ basic: async () => { calls++; return { ...good, cached: true, expiresAt: Date.now() - 1 }; } }));
  try {
    await reader.refresh(); select(w, 'em'); const snapshot = w.YijianCapture.capture();
    await reader.run(snapshot); await reader.run(snapshot); assert.equal(calls, 2);
  } finally { reader.destroy(); await w.happyDOM.abort(); }
});

test('webpage synthetic clicks on exposed shadow buttons cannot cause AI requests', async () => {
  const w = await page('<p><em>ship</em></p>'); let aiCalls = 0;
  const reader = new w.YijianReader.Reader(bridge({ ai: async () => { aiCalls++; throw new w.YijianCore.AppError('RATE_LIMIT', 'slow down'); } }));
  try {
    await reader.refresh(); select(w, 'em'); await reader.run(w.YijianCapture.capture());
    reader.card.aiButton.click(); reader.card.tabButtons.ai.click(); await Promise.resolve(); assert.equal(aiCalls, 0);
    await reader.choose('ai'); assert.equal(aiCalls, 1);
    reader.card.body.querySelector('button').click(); await Promise.resolve(); assert.equal(aiCalls, 1);
  } finally { reader.destroy(); await w.happyDOM.abort(); }
});
