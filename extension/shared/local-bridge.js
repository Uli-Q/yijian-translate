(function (root) {
  'use strict';
  const C = root.YijianCore || require('./core.js');
  class Bridge {
    constructor(browser = chrome) { this.browser = browser; this.creating = null; }
    async ensure() {
      const b = this.browser;
      if (!b.offscreen?.createDocument || !b.runtime.getContexts) throw new C.AppError('LOCAL_UNSUPPORTED', '当前浏览器不支持本机翻译后台，请更新 Edge 后重试。');
      if (this.creating) return this.creating;
      const creating = (async () => {
        const contexts = await b.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'], documentUrls: [b.runtime.getURL('local/host.html')] });
        if (!contexts.length) await b.offscreen.createDocument({ url: 'local/host.html', reasons: ['IFRAME_SCRIPTING'], justification: '在扩展自有 iframe 中运行需要 Window 环境的本机 Translator API，处理本机英汉翻译。' });
      })();
      this.creating = creating;
      try { await creating; } finally { if (this.creating === creating) this.creating = null; }
    }
    async request(type, input, { signal, timeoutMs = 30000 } = {}) {
      await this.ensure();
      if (signal?.aborted) throw new C.AppError('CANCELLED', '请求已取消。');
      const requestId = crypto.randomUUID();
      return new Promise((resolve, reject) => {
        let settled = false, timer;
        const finish = (error, value) => { if (settled) return; settled = true; clearTimeout(timer); signal?.removeEventListener('abort', cancel); error ? reject(error) : resolve(value); };
        const stop = () => this.browser.runtime.sendMessage({ target: 'local-engine', type: 'LOCAL_CANCEL', requestId }).catch(() => {});
        const cancel = () => { stop(); finish(new C.AppError('CANCELLED', '请求已取消。')); };
        signal?.addEventListener('abort', cancel, { once: true });
        timer = setTimeout(() => { stop(); finish(new C.AppError('LOCAL_TIMEOUT', '本机翻译等待超时，请稍后重试；不会自动调用 AI。')); }, timeoutMs);
        this.browser.runtime.sendMessage({ target: 'local-engine', type, requestId, ...(input ? { input: { selectedText: input.selectedText } } : {}) }).then(reply => {
          if (!reply?.ok) finish(new C.AppError(reply?.error?.code || 'LOCAL_SERVICE', reply?.error?.message || '本机翻译后台未就绪，请重新打开设置初始化。'));
          else finish(null, reply.data);
        }, () => finish(new C.AppError('LOCAL_SERVICE', '本机翻译后台连接中断，请重试或重新初始化。')));
      });
    }
    status() { return this.request('LOCAL_STATUS'); }
    translate(input, options) { return this.request('LOCAL_TRANSLATE', input, options); }
  }
  root.YijianLocalBridge = { Bridge };
  if (typeof module !== 'undefined') module.exports = { Bridge };
})(globalThis);
