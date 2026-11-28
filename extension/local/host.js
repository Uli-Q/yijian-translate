/* global YijianCore */
'use strict';
const jobs = new Map();
let engine;
async function getEngine() {
  const frame = document.getElementById('engine');
  if (!frame.contentWindow.YijianLocal) await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { frame.removeEventListener('load', loaded); reject(new YijianCore.AppError('LOCAL_SERVICE', '本机模型窗口加载超时。')); }, 10000);
    function loaded() { clearTimeout(timer); resolve(); }
    frame.addEventListener('load', loaded, { once: true });
  });
  if (!engine) engine = new frame.contentWindow.YijianLocal.Engine();
  return engine;
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.target !== 'local-engine') return;
  if (sender.id !== chrome.runtime.id || sender.tab) { respond({ ok: false, error: { code: 'FORBIDDEN', message: '请求来源无效。' } }); return; }
  if (message.type === 'LOCAL_CANCEL') { jobs.get(message.requestId)?.abort(); respond({ ok: true, data: {} }); return; }
  if (!['LOCAL_STATUS', 'LOCAL_TRANSLATE'].includes(message.type) || typeof message.requestId !== 'string' || message.requestId.length > 80) { respond({ ok: false, error: { code: 'FORBIDDEN', message: '不支持此操作。' } }); return; }
  const controller = new AbortController(); jobs.set(message.requestId, controller);
  (async () => {
    const local = await getEngine();
    if (controller.signal.aborted) throw new YijianCore.AppError('CANCELLED', '请求已取消。');
    return message.type === 'LOCAL_STATUS' ? { status: await local.status() } : await local.translate(message.input, { signal: controller.signal });
  })().then(data => respond({ ok: true, data }), error => respond({ ok: false, error: { code: error.code || 'LOCAL_SERVICE', message: error.code ? error.message : '本机翻译暂不可用，请重新初始化。' } })).finally(() => jobs.delete(message.requestId));
  return true;
});
