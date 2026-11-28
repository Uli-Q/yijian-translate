/* global YijianCore, YijianAPI, YijianLocalBridge, YijianCache */
'use strict';
importScripts('shared/core.js', 'shared/api.js', 'shared/local-bridge.js', 'shared/cache.js');
const C = YijianCore;
const pending = new Map();
const cache = new YijianCache.Cache(chrome.storage.local);
const local = new YijianLocalBridge.Bridge();
const ready = Promise.all([
  chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }),
  chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' })
]).then(async () => {
  const stored = (await chrome.storage.local.get('settings')).settings;
  await cache.configure(stored?.persistentCache !== false);
});
async function settings() { await ready; return { ...C.DEFAULTS, ...(await chrome.storage.local.get('settings')).settings }; }
let preferenceQueue = Promise.resolve();
function updateSettings(update) {
  const next = preferenceQueue.then(async () => {
    const config = await settings();
    await chrome.storage.local.set({ settings: { ...config, ...update(config) } });
  });
  preferenceQueue = next.catch(() => {}); return next;
}
function trusted(sender) { return ['ui/options.html', 'ui/popup.html'].some(file => sender.url === chrome.runtime.getURL(file)); }
function host(sender) { try { return new URL(sender.tab?.url || sender.url).hostname; } catch { return ''; } }
function slot(sender) { return `${sender.tab?.id ?? 'ui'}:${sender.frameId ?? 0}`; }
async function view(config, hostname) { return { enabled: config.enabled, paused: config.pausedSites.includes(hostname), configured: Boolean(config.verified && config.apiKey && config.endpoint && config.model), basicProvider: C.BASIC_PROVIDER, basicEnabled: config.basicEnabled, localReady: config.localReady, basicAvailable: Boolean(config.basicEnabled && config.localReady), persistentCache: config.persistentCache, theme: config.theme, model: config.model, endpoint: config.endpoint, hostname }; }
async function handle(message, sender) {
  if (sender.id !== chrome.runtime.id || !message || typeof message.type !== 'string') throw new C.AppError('FORBIDDEN', '请求来源无效。');
  const config = await settings();
  const hostname = host(sender);
  if (message.type === 'GET_STATE') return view(config, hostname);
  if (message.type === 'CANCEL') {
    const job = pending.get(slot(sender));
    if (job?.requestId === message.requestId) job.controller.abort();
    return {};
  }
  if (message.type === 'OPEN_SETTINGS') { await chrome.runtime.openOptionsPage(); return {}; }
  if (message.type === 'GET_CONFIG' && trusted(sender)) {
    const status = await local.status().then(result => result.status).catch(() => 'unsupported');
    const current = { ...config, localReady: config.localReady && status === 'available' };
    return { ...await view(current, ''), localStatus: status, pausedSites: config.pausedSites, hasKey: Boolean(config.apiKey), cache: await cache.stats() };
  }
  if (message.type === 'SET_BASIC' && trusted(sender)) {
    if (typeof message.enabled !== 'boolean') throw new C.AppError('INVALID_INPUT', '无效的基础查询设置。');
    if (message.enabled) {
      const result = await local.status();
      if (result.status !== 'available') throw new C.AppError('LOCAL_SETUP', '请先在设置页初始化英汉本机模型，等待模型下载和检查完成。');
    }
    for (const job of pending.values()) if (job.engine === 'basic') job.controller.abort();
    await updateSettings(() => ({ basicEnabled: message.enabled, ...(message.enabled ? { localReady: true } : {}) })); await notifyTabs(); return {};
  }
  if (message.type === 'CLEAR_CACHE' && trusted(sender)) {
    await cache.clear(); await notifyTabs(); return {};
  }
  if (message.type === 'SET_PREFERENCES' && trusted(sender)) {
    const update = {};
    if (typeof message.enabled === 'boolean') update.enabled = message.enabled;
    if (['system', 'light', 'dark'].includes(message.theme)) update.theme = message.theme;
    if (typeof message.persistentCache === 'boolean') update.persistentCache = message.persistentCache;
    await updateSettings(current => {
      if (typeof message.hostname === 'string' && /^[a-z\d.:-]+$/i.test(message.hostname) && typeof message.paused === 'boolean') {
        const sites = new Set(current.pausedSites);
        message.paused ? sites.add(message.hostname) : sites.delete(message.hostname);
        update.pausedSites = [...sites];
      }
      return update;
    });
    if ('persistentCache' in update) await cache.configure(update.persistentCache);
    if (update.enabled === false) pending.forEach(job => job.controller.abort());
    await notifyTabs();
    return {};
  }
  if (message.type === 'TEST_AND_SAVE' && trusted(sender)) {
    const endpoint = C.endpointUrl(message.config?.endpoint);
    const model = String(message.config?.model || '').trim();
    const suppliedKey = String(message.config?.apiKey || '').trim();
    if (!model || model.length > 150) throw new C.AppError('CONFIG', '请填写模型名称。');
    if (!suppliedKey && config.endpoint && new URL(config.endpoint).origin !== new URL(endpoint).origin) throw new C.AppError('CONFIG', '更换服务域名后，请重新填写密钥。');
    const apiKey = suppliedKey || config.apiKey;
    if (!apiKey || /[\r\n]/.test(apiKey)) throw new C.AppError('CONFIG', '请填写有效的 API 密钥。');
    if (!await chrome.permissions.contains({ origins: [`${new URL(endpoint).origin}/*`] })) throw new C.AppError('PERMISSION', '尚未获得 AI 服务的连接权限，请重新点击测试并保存。');
    await YijianAPI.translate({ endpoint, model, apiKey }, { selectedText: 'ship', contextBefore: 'We plan to ', contextAfter: ' this feature next week.' });
    // Reread so a preference change during the network call is not overwritten.
    await updateSettings(() => ({ endpoint, model, apiKey, verified: true }));
    await notifyTabs();
    return { message: 'AI 连接成功，已保存。只在主动点击 AI 语境翻译时使用。' };
  }
  if (message.type === 'CLEAR_KEY' && trusted(sender)) {
    pending.forEach(job => { if (job.engine === 'ai') job.controller.abort(); });
    await updateSettings(() => ({ apiKey: '', verified: false }));
    await notifyTabs();
    return {};
  }
  // Old content scripts remain alive until the page refreshes. Never honor their paid default route.
  if (message.type === 'TRANSLATE') throw new C.AppError('UPDATE_REQUIRED', '译见已更新为按需 AI 翻译，请刷新当前网页后继续。');
  if (message.type === 'TRANSLATE_BASIC' && message.protocolVersion !== 3) throw new C.AppError('UPDATE_REQUIRED', '基础翻译已切换为浏览器本机模型，请刷新当前网页后继续。');
  if (['TRANSLATE_BASIC', 'TRANSLATE_AI'].includes(message.type) && sender.tab && sender.frameId === 0) {
    if (!config.enabled || config.pausedSites.includes(hostname)) throw new C.AppError('PAUSED', '当前网页已暂停划词翻译。');
    if (typeof message.requestId !== 'string' || message.requestId.length > 80) throw new C.AppError('INVALID_INPUT', '无效的翻译请求。');
    const input = C.requestData(message.input);
    const engine = message.type === 'TRANSLATE_AI' ? 'ai' : 'basic';
    const key = slot(sender);
    pending.get(key)?.controller.abort();
    const job = { requestId: message.requestId, engine, controller: new AbortController() };
    pending.set(key, job);
    const epoch = cache.epoch;
    const checkCancelled = () => { if (job.controller.signal.aborted) throw new C.AppError('CANCELLED', '请求已取消。'); };
    try {
      if (engine === 'basic') {
        if (!config.basicEnabled || !config.localReady) throw new C.AppError('LOCAL_SETUP', '请先到设置中初始化本机翻译。选中文字将在当前设备处理，不会自动调用 AI。');
      } else {
        if (!config.verified || !config.apiKey || !config.endpoint || !config.model) throw new C.AppError('NOT_CONFIGURED', '连接 AI 服务后，点击此按钮即可获得语境译文。基础查询仍可独立使用。');
        if (!await chrome.permissions.contains({ origins: [`${new URL(config.endpoint).origin}/*`] })) throw new C.AppError('PERMISSION', 'AI 服务连接权限已移除，请到设置中重新授权。');
      }
      const id = await YijianCache.key(engine, input, config); checkCancelled();
      const hit = await cache.get(id, { metadata: true }).catch(() => null); checkCancelled();
      if (hit) return { ...hit.result, source: engine, cached: true, expiresAt: hit.expiresAt };
      const result = engine === 'basic' ? C.cleanResult(await local.translate(input, { signal: job.controller.signal })) : await YijianAPI.translate(config, input, { signal: job.controller.signal });
      checkCancelled();
      // Cache failures must not turn a successful paid request into a retry prompt.
      const expiresAt = await cache.put(id, engine, result, epoch).catch(() => undefined); checkCancelled();
      return { ...result, source: engine, cached: false, expiresAt: expiresAt || Date.now() + YijianCache.TTL };
    }
    finally { if (pending.get(key) === job) pending.delete(key); }
  }
  throw new C.AppError('FORBIDDEN', '不支持此操作。');
}
async function notifyTabs() {
  const tabs = await chrome.tabs.query({});
  await Promise.allSettled(tabs.map(tab => chrome.tabs.sendMessage(tab.id, { type: 'SETTINGS_CHANGED' })));
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.target === 'local-engine') return;
  handle(message, sender).then(data => respond({ ok: true, data }), error => respond({ ok: false, error: C.publicError(error) }));
  return true;
});
chrome.tabs.onRemoved.addListener(tabId => { const key = `${tabId}:0`; pending.get(key)?.controller.abort(); pending.delete(key); });
chrome.permissions.onRemoved?.addListener(() => { notifyTabs().catch(() => {}); });
