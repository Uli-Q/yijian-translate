(function (root) {
  'use strict';
  const C = root.YijianCore || require('./core.js');
  const LANGUAGES = Object.freeze({ sourceLanguage: 'en', targetLanguage: 'zh-Hans' });
  class Engine {
    constructor({ api = root.Translator, idleMs = 120000 } = {}) { this.api = api; this.idleMs = idleMs; this.session = null; this.creating = null; this.active = 0; }
    async status() {
      if (!this.api?.availability || !this.api?.create) return 'unsupported';
      try { return await this.api.availability(LANGUAGES); }
      catch { return 'unavailable'; }
    }
    touch() { clearTimeout(this.idle); this.idle = setTimeout(() => this.destroy(), this.idleMs); }
    async prepare({ onProgress = () => {}, signal } = {}) {
      if (!this.api?.create) throw new C.AppError('LOCAL_UNSUPPORTED', '当前浏览器未提供本机翻译接口，请使用支持 Translator API 的新版 Edge。');
      if (this.session) { this.touch(); return; }
      try {
      if (!this.creating) {
        // Called directly from the settings button while user activation is still present.
        const creating = Promise.resolve(this.api.create({ ...LANGUAGES, ...(signal ? { signal } : {}), monitor: monitor => monitor.addEventListener('downloadprogress', event => {
          const progress = event.total > 0 ? event.loaded / event.total : event.loaded;
          onProgress(Math.max(0, Math.min(1, Number(progress) || 0)));
        }) })).then(session => { this.session = session; this.touch(); });
        this.creating = creating;
        creating.finally(() => { if (this.creating === creating) this.creating = null; }).catch(() => {});
      }
      await this.creating;
      }
      catch (error) {
        if (signal?.aborted) throw new C.AppError('CANCELLED', '本机模型初始化已取消。');
        throw new C.AppError('LOCAL_SETUP', '本机模型尚未准备好，请检查网络后点击“初始化本机翻译”重试。');
      }
    }
    async translate(input, { signal } = {}) {
      const { selectedText } = C.requestData(input);
      if (signal?.aborted) throw new C.AppError('CANCELLED', '请求已取消。');
      if (!this.session) {
        const status = await this.status();
        if (status === 'unsupported' || status === 'unavailable') throw new C.AppError('LOCAL_UNSUPPORTED', '当前浏览器或设备暂不支持英汉本机翻译。可检查更新，或主动使用 AI。');
        if (status !== 'available') throw new C.AppError('LOCAL_SETUP', '请先在设置中初始化英汉本机模型。划词时不会自动下载模型，也不会转用 AI。');
        await this.prepare();
      }
      if (signal?.aborted) throw new C.AppError('CANCELLED', '请求已取消。');
      clearTimeout(this.idle); this.active++;
      try {
        const text = await this.session.translate(selectedText, { signal });
        if (signal?.aborted) throw new C.AppError('CANCELLED', '请求已取消。');
        if (typeof text !== 'string' || !text.trim() || text.length > 18000) throw new C.AppError('LOCAL_RESULT', '本机模型没有返回有效译文，请重试或主动使用 AI。');
        return { kind: /^\S+$/u.test(selectedText) ? 'word' : 'passage', translation: text.trim(), explanation: '', alternatives: [] };
      } catch (error) {
        if (signal?.aborted) throw new C.AppError('CANCELLED', '请求已取消。');
        if (error instanceof C.AppError) throw error;
        throw new C.AppError('LOCAL_TRANSLATION', '本机翻译暂未完成，请重试；不会自动使用 AI。');
      } finally { if (--this.active === 0) this.touch(); }
    }
    destroy() { clearTimeout(this.idle); this.session?.destroy(); this.session = null; }
  }
  root.YijianLocal = { Engine, LANGUAGES };
  if (typeof module !== 'undefined') module.exports = { Engine, LANGUAGES };
})(globalThis);
