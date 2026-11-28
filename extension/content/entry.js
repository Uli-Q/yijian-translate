(function () {
  'use strict';
  if (globalThis.__yijianReader || !globalThis.chrome?.runtime?.id) return;
  async function send(message) {
    try {
      const reply = await chrome.runtime.sendMessage(message);
      if (!reply?.ok) throw new YijianCore.AppError(reply?.error?.code || 'NETWORK', reply?.error?.message || '扩展连接已中断，请刷新网页后重试。');
      return reply.data;
    } catch (error) { if (error instanceof YijianCore.AppError) throw error; throw new YijianCore.AppError('EXTENSION', '扩展刚刚更新或连接已中断，请刷新网页后重试。'); }
  }
  const reader = new YijianReader.Reader({
    state: () => send({ type: 'GET_STATE' }),
    basic: (input, requestId) => send({ type: 'TRANSLATE_BASIC', protocolVersion: 3, input, requestId }),
    ai: (input, requestId) => send({ type: 'TRANSLATE_AI', input, requestId }),
    cancel: requestId => send({ type: 'CANCEL', requestId }).catch(() => {}),
    openSettings: () => send({ type: 'OPEN_SETTINGS' }).catch(() => {})
  });
  globalThis.__yijianReader = reader;
  chrome.runtime.onMessage.addListener(message => { if (message.type === 'SETTINGS_CHANGED') { reader.dismiss(); reader.refresh(); } });
})();
