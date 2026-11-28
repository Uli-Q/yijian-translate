/* global YijianPage */
'use strict';
const P = YijianPage;
const $ = id => document.getElementById(id);
let hostname = '';
async function load() {
  try {
    const state = await P.send('GET_CONFIG'); P.theme(state.theme); $('enabled').checked = state.enabled;
    $('connection').textContent = `${state.basicAvailable ? '本机翻译已启用' : '请到设置初始化本机翻译'} · ${state.configured ? 'AI 已连接，按需使用' : 'AI 可选'}`;
    $('connection-dot').style.background = state.basicAvailable ? 'var(--green)' : 'var(--muted)';
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const url = new URL(tab?.url || 'about:blank');
    const normal = ['http:', 'https:'].includes(url.protocol); hostname = normal ? url.hostname : '';
    $('site-name').textContent = hostname || '此页面不支持划词翻译'; $('site-enabled').disabled = !normal; $('site-enabled').checked = normal && !state.pausedSites.includes(hostname);
  } catch (e) { P.status($('popup-error'), e.message, 'error'); }
}
$('enabled').addEventListener('change', async () => { try { await P.send('SET_PREFERENCES', { enabled: $('enabled').checked }); } catch (e) { await load(); P.status($('popup-error'), e.message, 'error'); } });
$('site-enabled').addEventListener('change', async () => { try { await P.send('SET_PREFERENCES', { hostname, paused: !$('site-enabled').checked }); } catch (e) { await load(); P.status($('popup-error'), e.message, 'error'); } });
$('open-settings').addEventListener('click', () => P.send('OPEN_SETTINGS').catch(e => P.status($('popup-error'), e.message, 'error')));
load();
