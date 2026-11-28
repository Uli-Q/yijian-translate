/* global YijianPage, YijianUI, YijianCore */
'use strict';
const P = YijianPage;
const $ = id => document.getElementById(id);
let saved = null;
let previewAI = false;
const localEngine = new YijianLocal.Engine();
let localController;
const preview = new YijianUI.Card({ demo: true, onClose: () => {}, onAI: () => { previewAI = true; showPreview('ai'); }, onView: engine => showPreview(engine), onSettings: () => $('endpoint').focus() });
$('card-preview').append(preview.host);
function showPreview(engine) {
  preview.result({ selectedText: 'ship' }, { kind: 'word', translation: engine === 'basic' ? '船舶' : '发布、交付', explanation: engine === 'basic' ? '' : '这里指发布这项功能，而不是“船”或“运输”。', alternatives: [] }, { left: 0, top: 0, bottom: 0, width: 0, height: 0 }, false, engine);
  preview.setFlow({ engine, basicReady: true, aiReady: previewAI, allowAI: true });
  preview.anchor = null; preview.host.style.setProperty('position', 'relative', 'important'); preview.host.style.setProperty('left', '0', 'important'); preview.host.style.setProperty('top', '0', 'important'); preview.host.style.setProperty('max-width', '100%', 'important');
}
showPreview('basic');
async function load() {
  try {
    saved = await P.send('GET_CONFIG');
    $('endpoint').value = saved.endpoint || ''; $('model').value = saved.model || '';
    $('api-key').placeholder = saved.hasKey ? '已保存密钥；留空以继续使用' : '输入你的 API 密钥';
    $('enabled').checked = saved.enabled; $('theme').value = saved.theme; setTheme(saved.theme);
    $('persistent-cache').checked = saved.persistentCache;
    $('cache-size').textContent = `已缓存 ${saved.cache.count} 条 · ${(saved.cache.bytes / 1024).toFixed(1)} KiB / 5 MiB`;
    $('enable-basic').textContent = saved.basicAvailable ? '停用本机翻译' : '初始化本机翻译';
    P.status($('basic-status'), saved.basicAvailable ? '已启用。划词先查缓存，再用浏览器本机模型；不会自动调用云端 AI。' : '请点击初始化，准备并检查英汉模型。初次下载可能需要几分钟；已有 AI 配置会保留。', saved.basicAvailable ? 'success' : '');
    $('clear-key').hidden = !saved.hasKey;
    $('paused-count').textContent = saved.pausedSites.length ? `已暂停 ${saved.pausedSites.length} 个网站。` : '可从工具栏暂停当前网站。';
    $('reset-sites').hidden = !saved.pausedSites.length;
    P.status($('config-status'), saved.configured ? '已连接。只在主动点击 AI 语境翻译时使用，缓存命中不请求。' : 'AI 为可选功能。测试会发送一条公开例句，并按服务商规则计费。', saved.configured ? 'success' : '');
  } catch (error) { P.status($('config-status'), error.message, error.code === 'NOT_EXTENSION' ? '' : 'error'); }
}
function setTheme(theme) { P.theme(theme); preview.setTheme(theme); }
$('enable-basic').addEventListener('click', async () => {
  const button = $('enable-basic'); button.disabled = true;
  let timer;
  try {
    if (!globalThis.chrome?.runtime?.id) throw new Error('请从已安装扩展的设置页初始化本机翻译。');
    const enabled = !saved?.basicAvailable;
    if (enabled) {
      localController = new AbortController(); $('cancel-local').hidden = false; $('local-progress').hidden = false; $('local-progress').value = 0;
      timer = setTimeout(() => localController?.abort(), 600000);
      P.status($('basic-status'), '正在准备英汉模型，初次下载可能需要几分钟。请保持此页打开；不会调用云端 AI。', 'busy');
      // Keep the create() call within the initiating button gesture.
      const preparing = localEngine.prepare({ signal: localController.signal, onProgress: progress => {
        $('local-progress').value = Math.round(progress * 100);
        P.status($('basic-status'), `英汉模型下载进度 ${Math.round(progress * 100)}%，请保持此页打开。`, 'busy');
      } });
      await preparing;
      await localEngine.translate({ selectedText: 'We plan to ship this feature next week.' }, { signal: localController.signal });
    }
    await P.send('SET_BASIC', { enabled }); await load();
  } catch (error) { P.status($('basic-status'), error.message, 'error'); }
  finally { clearTimeout(timer); localController = null; $('cancel-local').hidden = true; $('local-progress').hidden = true; button.disabled = false; button.textContent = saved?.basicAvailable ? '停用本机翻译' : '初始化本机翻译'; }
});
$('cancel-local').addEventListener('click', () => localController?.abort());
window.addEventListener('pagehide', () => { localController?.abort(); localEngine.destroy(); });
$('persistent-cache').addEventListener('change', async () => {
  const control = $('persistent-cache'); control.disabled = true;
  try { await P.send('SET_PREFERENCES', { persistentCache: control.checked }); await load(); P.status($('cache-status'), control.checked ? '已开启 30 天本机缓存。' : '持久缓存已关闭并清空，仅保留当前页面的临时缓存。', 'success'); }
  catch (error) { control.checked = !control.checked; P.status($('cache-status'), error.message, 'error'); }
  finally { control.disabled = false; }
});
$('clear-cache').addEventListener('click', async () => {
  const button = $('clear-cache'); button.disabled = true;
  try { await P.send('CLEAR_CACHE'); await load(); P.status($('cache-status'), '本机缓存和已打开页面的临时缓存已清空。', 'success'); }
  catch (error) { P.status($('cache-status'), error.message, 'error'); }
  finally { button.disabled = false; }
});
$('config-form').addEventListener('submit', async event => {
  event.preventDefault();
  const button = $('save-button'); button.disabled = true; $('save-label').textContent = '正在验证连接…';
  try {
    const endpoint = YijianCore.endpointUrl($('endpoint').value);
    if (!globalThis.chrome?.runtime?.id) throw new Error('请先加载扩展，再从扩展设置页配置接口。');
    // Request exact service origin while still handling a direct user gesture.
    const allowed = await chrome.permissions.request({ origins: [`${new URL(endpoint).origin}/*`] });
    if (!allowed) throw new Error('连接权限未授予。你可以稍后再次测试。');
    P.status($('config-status'), '正在测试一条固定英文示例，成功后才会保存并启用此连接。', 'busy');
    const result = await P.send('TEST_AND_SAVE', { config: { endpoint, model: $('model').value.trim(), apiKey: $('api-key').value.trim() } });
    $('api-key').value = ''; await load(); P.status($('config-status'), result.message, 'success');
  } catch (error) { P.status($('config-status'), error.message || '连接失败，请检查配置。', 'error'); }
  finally { button.disabled = false; $('save-label').textContent = '测试并保存连接'; }
});
$('reveal-key').addEventListener('click', () => { const visible = $('api-key').type === 'password'; $('api-key').type = visible ? 'text' : 'password'; $('reveal-key').setAttribute('aria-pressed', String(visible)); $('reveal-key').setAttribute('aria-label', visible ? '隐藏密钥' : '显示密钥'); });
$('clear-key').addEventListener('click', async () => { try { await P.send('CLEAR_KEY'); $('api-key').value = ''; await load(); P.status($('config-status'), '已移除密钥。配置新连接后可继续使用。'); } catch (e) { P.status($('config-status'), e.message, 'error'); } });
$('enabled').addEventListener('change', async () => { try { await P.send('SET_PREFERENCES', { enabled: $('enabled').checked }); P.status($('preferences-status'), '偏好已保存。', 'success'); } catch (e) { $('enabled').checked = !$('enabled').checked; P.status($('preferences-status'), e.message, 'error'); } });
$('theme').addEventListener('change', async () => { setTheme($('theme').value); try { await P.send('SET_PREFERENCES', { theme: $('theme').value }); P.status($('preferences-status'), '外观已保存。', 'success'); } catch (e) { P.status($('preferences-status'), e.message, 'error'); } });
$('reset-sites').addEventListener('click', async () => { try { for (const hostname of saved.pausedSites) await P.send('SET_PREFERENCES', { hostname, paused: false }); await load(); P.status($('preferences-status'), '所有网站已恢复划词翻译。', 'success'); } catch (e) { P.status($('preferences-status'), e.message, 'error'); } });
load();
