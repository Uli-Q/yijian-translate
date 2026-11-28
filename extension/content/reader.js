(function (root) {
  'use strict';
  const C = root.YijianCore;
  class Reader {
    constructor(bridge) {
      this.bridge = bridge; this.cache = new Map(); this.generation = 0; this.pressed = false;
      this.card = new root.YijianUI.Card({ onClose: () => this.dismiss(), onRetry: () => this.request(this.engine), onAI: () => this.choose('ai'), onView: engine => this.choose(engine), onSettings: () => bridge.openSettings(), demo: Boolean(bridge.demo) });
      this.listen = new AbortController(); const opts = { signal: this.listen.signal, capture: true };
      document.addEventListener('pointerdown', event => {
        if (!event.isTrusted) return;
        if (this.card.contains(event)) return;
        this.pressed = true; this.dismiss();
      }, opts);
      document.addEventListener('pointerup', event => {
        if (!event.isTrusted) return;
        this.pressed = false;
        if (!this.card.contains(event) && event.button === 0) this.schedule();
      }, opts);
      document.addEventListener('pointercancel', () => { this.pressed = false; }, opts);
      document.addEventListener('keyup', event => { if (event.isTrusted && !this.card.contains(event) && (event.key.startsWith('Arrow') || event.key === 'Shift')) this.schedule(); }, opts);
      document.addEventListener('keydown', event => { if (event.key === 'Escape') this.dismiss(); }, opts);
      document.addEventListener('selectionchange', () => {
        if (this.pressed || this.card.focused()) return;
        if (document.getSelection()?.isCollapsed) { if (!this.card.interacting) this.dismiss(); }
      }, opts);
      window.addEventListener('scroll', event => { if (!this.card.contains(event)) this.updateAnchor(); }, { ...opts, passive: true });
      window.addEventListener('resize', () => this.updateAnchor(), opts);
      window.addEventListener('pagehide', () => this.destroy(), opts);
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.dismiss(); }, opts);
      this.refresh();
    }
    async refresh() {
      try { this.state = await this.bridge.state(); this.card.setTheme(this.state.theme); this.cache.clear(); if (!this.state.enabled || this.state.paused) this.dismiss(); }
      catch { this.state = { enabled: false }; this.dismiss(); }
    }
    schedule() { clearTimeout(this.timer); this.timer = setTimeout(() => { const snapshot = root.YijianCapture.capture(); if (snapshot) this.run(snapshot); }, 200); }
    async run(snapshot) {
      if (!this.state?.enabled || this.state.paused) return;
      this.cancel(); ++this.generation; this.current = snapshot; this.outputs = {}; this.engine = 'basic';
      try { this.input = C.requestData(snapshot.input); }
      catch (error) { this.card.error(C.publicError(error), snapshot.rect, 'basic'); this.card.setFlow({ engine: 'basic', allowAI: false }); return; }
      return this.request('basic');
    }
    memoryKey(engine) { return engine === 'basic' ? JSON.stringify(['basic', this.input.selectedText]) : C.cacheKey(this.input, this.state); }
    async choose(engine) {
      if (!this.current || !['basic', 'ai'].includes(engine)) return;
      if (this.engine === engine && this.outputs?.[engine]?.pending) return;
      this.cancel(); ++this.generation; this.engine = engine;
      if (this.outputs?.[engine]?.result || this.outputs?.[engine]?.error) { if (this.outputs[engine].result) this.outputs[engine].cached = true; this.render(); return; }
      return this.request(engine);
    }
    async request(engine) {
      if (!this.current || !this.input || !this.state?.enabled || this.state.paused) return;
      if (this.outputs?.[engine]?.pending) return;
      this.cancel(); const generation = ++this.generation; this.engine = engine;
      if (engine === 'ai' && !this.state.configured) {
        this.outputs.ai = { error: { code: 'NOT_CONFIGURED', message: '连接 AI 服务后即可按需使用。选中文字及附近语境只在主动点击 AI 时发送。' } }; this.render(); return;
      }
      const key = this.memoryKey(engine), remembered = this.cache.get(key);
      if (remembered && Date.now() < remembered.expiresAt) {
        this.cache.delete(key); this.cache.set(key, remembered);
        this.outputs[engine] = { result: remembered.result, cached: true }; this.render(); return;
      }
      this.cache.delete(key);
      const requestId = crypto.randomUUID(); this.requestId = requestId;
      this.outputs[engine] = { pending: true }; this.render();
      try {
        const reply = await (engine === 'basic' ? this.bridge.basic(this.input, requestId) : this.bridge.ai(this.input, requestId));
        const result = C.cleanResult(reply);
        if (this.generation !== generation) return;
        this.cache.set(key, { result, expiresAt: Number.isFinite(reply.expiresAt) ? reply.expiresAt : Date.now() + 30 * 86400000 }); if (this.cache.size > 100) this.cache.delete(this.cache.keys().next().value);
        this.outputs[engine] = { result, cached: Boolean(reply.cached) }; this.render();
      } catch (error) {
        if (this.generation === generation && error.code !== 'CANCELLED') { this.outputs[engine] = { error: C.publicError(error) }; this.render(); }
      }
      finally { if (this.requestId === requestId) this.requestId = null; }
    }
    render() {
      if (!this.current) return;
      const output = this.outputs[this.engine];
      if (output.pending) this.card.loading(this.input, this.current.rect, this.engine);
      else if (output.result) this.card.result(this.input, output.result, this.current.rect, output.cached, this.engine);
      else this.card.error(output.error, this.current.rect, this.engine);
      this.card.setFlow({ engine: this.engine, basicReady: Boolean(this.outputs.basic?.result || this.outputs.basic?.error), aiReady: Boolean(this.outputs.ai?.result), busy: Boolean(output.pending), allowAI: true });
    }
    cancel() {
      if (this.requestId) { this.bridge.cancel(this.requestId); this.requestId = null; }
      if (this.outputs) for (const output of Object.values(this.outputs)) output.pending = false;
    }
    dismiss() { clearTimeout(this.timer); this.generation++; this.cancel(); this.current = null; this.card.hide(); }
    updateAnchor() {
      if (!this.current || !this.card.visible) return;
      const range = this.current.range;
      if (!range.startContainer.isConnected || !range.endContainer.isConnected) return this.dismiss();
      const rect = [...range.getClientRects()].find(r => r.width && r.height && r.bottom > 0 && r.top < innerHeight);
      if (!rect) return this.dismiss();
      this.current.rect = { left: rect.left, top: rect.top, bottom: rect.bottom, width: rect.width, height: rect.height }; this.card.anchor = this.current.rect; this.card.reposition();
    }
    destroy() { this.dismiss(); this.cache.clear(); this.listen.abort(); this.card.destroy(); }
  }
  root.YijianReader = { Reader };
})(globalThis);
