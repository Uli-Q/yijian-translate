(function (root) {
  'use strict';
  const icons = {
    mark: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 7.5A2.5 2.5 0 0 1 7.5 5H17v11.5a2.5 2.5 0 0 1-2.5 2.5H5V7.5Z" fill="currentColor" opacity=".16"/><path d="M7 3.5h12.5v12M4.5 8.5h10M9.5 6v5.5m-3-1 6 5m0-5-6 5m10.5 1 1.2 3.5m-2.5-1h2.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    close: '<svg viewBox="0 0 20 20" fill="none"><path d="m6 6 8 8M14 6l-8 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    copy: '<svg viewBox="0 0 20 20" fill="none"><rect x="7" y="7" width="9" height="10" rx="2" stroke="currentColor" stroke-width="1.4"/><path d="M12 4H5a2 2 0 0 0-2 2v7" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    arrow: '<svg viewBox="0 0 20 20" fill="none"><path d="m8 5 5 5-5 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    settings: '<svg viewBox="0 0 20 20" fill="none"><path d="M4 6h12M4 14h12" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="7" cy="6" r="2" fill="var(--surface)" stroke="currentColor" stroke-width="1.4"/><circle cx="13" cy="14" r="2" fill="var(--surface)" stroke="currentColor" stroke-width="1.4"/></svg>'
  };
  const css = `
    :host{all:initial;position:fixed;z-index:2147483647;display:block;inset:auto;margin:0;padding:0;border:0;max-width:calc(100vw - 24px);pointer-events:auto;color-scheme:light dark;font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-size:14px;line-height:1.6;text-align:left;direction:ltr;--surface:#fff;--panel:#f6f8fc;--ink:#233047;--muted:#8490a4;--line:#edf0f6;--accent:#5274e7;--tint:#edf2ff;--shadow:0 20px 64px -16px #172e5638,0 3px 12px #172e5610}
    :host([data-theme=dark]){--surface:#1d2432;--panel:#242e3f;--ink:#e8edf8;--muted:#97a5bc;--line:#303b50;--accent:#a0b5ff;--tint:#2a3657;--shadow:0 20px 60px #0006}
    @media(prefers-color-scheme:dark){:host([data-theme=system]){--surface:#1d2432;--panel:#242e3f;--ink:#e8edf8;--muted:#97a5bc;--line:#303b50;--accent:#a0b5ff;--tint:#2a3657;--shadow:0 20px 60px #0006}}
    *,*::before,*::after{box-sizing:border-box}button,summary{font:inherit;-webkit-tap-highlight-color:transparent}button{cursor:pointer}button:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}svg{width:18px;height:18px;display:block;flex-shrink:0}button{border:0;background:none;color:inherit}p{margin:0} .card{width:min(360px,calc(100vw - 24px));max-height:calc(100vh - 24px);overflow:auto;overscroll-behavior:contain;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:18px;box-shadow:var(--shadow);animation:arrive .16s ease-out;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
    .top{display:flex;align-items:center;justify-content:space-between;padding:15px 17px 0}.brand{display:flex;align-items:center;gap:7px;font-size:12px;font-weight:650;letter-spacing:1px;color:var(--accent)}.brand svg{width:21px;height:21px}.top-right{display:flex;align-items:center;gap:7px}.badge{font-size:10px;line-height:20px;letter-spacing:.3px;padding:0 7px;color:var(--muted);background:var(--panel);border-radius:5px}.icon-btn{width:27px;height:27px;border-radius:8px;display:grid;place-items:center;color:var(--muted);transition:background .15s,color .15s}.icon-btn:hover{background:var(--panel);color:var(--ink)}.body{padding:19px 21px 20px}.eyebrow{display:flex;gap:7px;align-items:center;font-size:10px;color:var(--muted);letter-spacing:1.4px;font-weight:600;margin-bottom:6px}.dot{width:5px;height:5px;border-radius:50%;background:var(--accent)}.word{font-family:Georgia,"Times New Roman",serif;font-size:28px;line-height:1.3;font-weight:500;letter-spacing:-.6px;overflow-wrap:anywhere;color:var(--ink);margin:0 0 17px}.meaning{font-size:19px;line-height:1.65;font-weight:600;letter-spacing:.1px;white-space:pre-wrap;overflow-wrap:anywhere}.passage{font-size:16px;line-height:1.9;font-weight:450}.note{display:flex;gap:9px;background:var(--panel);border-radius:10px;padding:11px 12px;margin-top:17px;color:var(--muted);font-size:12px;line-height:1.8}.note-line{flex-shrink:0;width:2px;background:var(--accent);opacity:.45;border-radius:1px}.note p{overflow-wrap:anywhere;white-space:pre-wrap}.alternatives{padding:11px 0 0 16px;margin:0;font-size:12px;line-height:1.8;color:var(--muted)}details{margin-top:15px}summary{display:flex;align-items:center;gap:5px;cursor:pointer;list-style:none;font-size:11px;color:var(--muted);width:fit-content}summary::-webkit-details-marker{display:none}summary svg{width:13px;height:13px;transition:transform .15s}details[open]>summary svg{transform:rotate(90deg)}.original{margin-top:9px;color:var(--muted);font-size:12px;line-height:1.8;white-space:pre-wrap;overflow-wrap:anywhere}.foot{display:flex;justify-content:space-between;align-items:center;padding:11px 16px;border-top:1px solid var(--line);gap:6px}.hint{font-size:10px;letter-spacing:.2px;color:var(--muted)}.actions{display:flex;align-items:center;gap:5px}.text-btn{display:flex;align-items:center;gap:5px;padding:4px 7px;border-radius:6px;font-size:11px;color:var(--muted)}.text-btn:hover{color:var(--accent);background:var(--tint)}.text-btn svg{width:14px;height:14px}.loading-title{font-size:15px;font-weight:550;margin:0 0 17px}.shimmer{height:9px;border-radius:5px;background:var(--panel);margin-top:11px;overflow:hidden;position:relative}.shimmer:after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,var(--line),transparent);animation:shimmer 1.4s infinite}.shimmer.short{width:68%}.waiting{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:11px;margin-top:20px}.spinner{width:12px;height:12px;border:1.5px solid var(--line);border-top-color:var(--accent);border-radius:50%;animation:spin 1s linear infinite}.state-title{font-size:18px;font-weight:650;line-height:1.5;margin-bottom:9px}.state-copy{font-size:13px;color:var(--muted);line-height:1.9}.primary{background:var(--accent);color:var(--surface);border-radius:9px;padding:9px 13px;margin-top:17px;display:flex;align-items:center;gap:6px;font-size:12px;font-weight:550}.primary:hover{filter:brightness(1.06)}.demo-tag{color:var(--accent)}
    [hidden]{display:none!important}.tabs{display:flex;gap:4px;margin:14px 20px 0;padding:3px;background:var(--panel);border-radius:9px}.tab{flex:1;padding:6px 9px;border-radius:7px;font-size:11px;color:var(--muted)}.tab[aria-pressed=true]{background:var(--surface);color:var(--accent);box-shadow:0 1px 5px #0000000a}.upgrade{padding:0 20px 17px}.ai-button{width:100%;display:flex;justify-content:center;align-items:center;gap:7px;padding:10px 12px;border-radius:10px;background:var(--tint);color:var(--accent);font-size:12px;font-weight:600;border:1px solid color-mix(in srgb,var(--accent) 16%,transparent)}.ai-button:hover{filter:brightness(.98)}.ai-caption{font-size:10px;line-height:1.6;text-align:center;color:var(--muted);margin-top:7px}button:disabled{opacity:.6;cursor:wait}
    @keyframes arrive{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}@keyframes shimmer{to{transform:translateX(100%)}}@keyframes spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){*,*::after{animation:none!important;transition:none!important}}
  `;
  function node(tag, className, text) { const el = document.createElement(tag); if (className) el.className = className; if (text != null) el.textContent = text; return el; }
  function icon(name) { const holder = node('span'); holder.innerHTML = icons[name]; return holder; } // Only bundled, constant SVG strings.
  class Card {
    constructor({ onClose = () => {}, onRetry = () => {}, onAI = () => {}, onView = () => {}, onSettings = () => {}, onCopy, demo = false } = {}) {
      this.handlers = { onClose, onRetry, onAI, onView, onSettings, onCopy }; this.demo = demo; this.visible = false;
      this.host = document.createElement('aside'); this.host.dataset.yijianHost = ''; this.host.dataset.theme = 'system';
      this.host.style.setProperty('display', 'none', 'important');
      this.shadow = this.host.attachShadow({ mode: 'open' });
      const style = node('style'); style.textContent = css; this.shadow.append(style);
      this.panel = node('section', 'card'); this.panel.setAttribute('role', 'region'); this.panel.setAttribute('aria-label', '译见翻译');
      this.top = node('header', 'top'); const brand = node('div', 'brand'); brand.append(icon('mark'), node('span', '', '译见'));
      const topRight = node('div', 'top-right'); this.badge = node('span', 'badge', demo ? '交互示例' : '语境 AI');
      const close = this.button('close', '关闭翻译（Esc）', () => this.handlers.onClose());
      topRight.append(this.badge, close); this.top.append(brand, topRight);
      this.tabs = node('div', 'tabs'); this.tabs.setAttribute('role', 'group'); this.tabs.setAttribute('aria-label', '切换译文'); this.tabs.hidden = true;
      this.tabButtons = {};
      for (const [engine, label] of [['basic', '基础译文'], ['ai', 'AI 译文']]) {
        const button = node('button', 'tab', label); button.type = 'button'; button.addEventListener('click', event => { if (event.isTrusted) this.handlers.onView(engine); }); this.tabButtons[engine] = button; this.tabs.append(button);
      }
      this.body = node('div', 'body'); this.body.setAttribute('aria-live', 'polite'); this.body.setAttribute('aria-atomic', 'true');
      this.upgrade = node('div', 'upgrade'); this.upgrade.hidden = true;
      this.aiButton = node('button', 'ai-button', '✦  AI 语境翻译'); this.aiButton.type = 'button'; this.aiButton.addEventListener('click', event => { if (event.isTrusted) this.handlers.onAI(); });
      this.aiCaption = node('p', 'ai-caption', '仅点击时使用 AI · 优先读取缓存'); this.upgrade.append(this.aiButton, this.aiCaption);
      this.foot = node('footer', 'foot'); this.hint = node('span', 'hint', demo ? '示例译文 · 不会请求 AI' : '结合上下文 · 自然理解');
      const actions = node('div', 'actions');
      this.copyButton = this.button('copy', '复制译文', () => this.copy()); this.copyButton.className = 'text-btn'; this.copyLabel = node('span', '', '复制'); this.copyButton.append(this.copyLabel);
      const settings = this.button('settings', '接口与阅读设置', () => this.handlers.onSettings());
      actions.append(this.copyButton, settings); this.foot.append(this.hint, actions);
      this.panel.append(this.top, this.tabs, this.body, this.upgrade, this.foot); this.shadow.append(this.panel);
      this.host.addEventListener('pointerdown', () => { this.interacting = true; });
      this.host.addEventListener('pointerup', () => { setTimeout(() => { this.interacting = false; }, 50); });
      this.host.addEventListener('pointercancel', () => { this.interacting = false; });
      this.shadow.addEventListener('toggle', () => this.reposition(), true);
      this.resizeObserver = new ResizeObserver(() => this.reposition()); this.resizeObserver.observe(this.panel);
    }
    button(name, label, action) { const b = node('button', 'icon-btn'); b.type = 'button'; b.title = label; b.setAttribute('aria-label', label); b.append(icon(name)); b.addEventListener('click', action); return b; }
    contains(event) { return event.composedPath().includes(this.host); }
    focused() { return this.interacting || document.activeElement === this.host; }
    setTheme(theme) { this.host.dataset.theme = ['system', 'light', 'dark'].includes(theme) ? theme : 'system'; }
    show(rect) { this.anchor = rect; if (!this.host.isConnected) document.documentElement.append(this.host); this.host.style.setProperty('display', 'block', 'important'); this.visible = true; this.reposition(); }
    hide() { this.visible = false; this.host.style.setProperty('display', 'none', 'important'); this.translation = ''; }
    reset() { this.body.replaceChildren(); this.panel.scrollTop = 0; this.translation = ''; this.copyButton.hidden = true; this.copyButton.style.display = 'none'; this.copyLabel.textContent = '复制'; }
    source(engine, cached = false) {
      this.badge.textContent = this.demo ? '交互示例' : engine === 'basic' ? '基础翻译 · 本机' : 'AI 语境翻译';
      this.hint.textContent = this.demo ? '示例译文 · 不会请求 AI' : cached ? '已缓存 · 无需再次请求' : engine === 'basic' ? '浏览器本机模型 · 免费翻译' : '结合上下文 · 自然理解';
    }
    setFlow({ engine = 'basic', basicReady = false, aiReady = false, busy = false, allowAI = false } = {}) {
      this.tabs.hidden = !(basicReady && (aiReady || engine === 'ai'));
      for (const [name, button] of Object.entries(this.tabButtons)) { button.setAttribute('aria-pressed', String(name === engine)); button.disabled = busy && name === engine; }
      this.upgrade.hidden = !allowAI || engine === 'ai';
      this.aiButton.disabled = engine === 'ai' && busy;
      this.aiButton.textContent = aiReady ? '查看 AI 译文（已缓存）' : '✦  AI 语境翻译';
      this.aiCaption.textContent = aiReady ? '当前选区已有 AI 结果 · 切换不再请求' : '仅点击时使用 AI · 优先读取缓存'; this.reposition();
    }
    loading(input, rect, engine = 'ai') {
      this.reset(); const isShort = input.selectedText.length < 55;
      this.source(engine);
      if (isShort) this.body.append(node('h2', 'word', input.selectedText));
      this.body.append(node('p', 'loading-title', engine === 'basic' ? '正在本机翻译…' : '正在结合语境理解…'), node('div', 'shimmer'), node('div', 'shimmer short'));
      const waiting = node('div', 'waiting'); waiting.append(node('i', 'spinner'), node('span', '', this.demo ? '这是界面演示，译文为预设示例' : engine === 'basic' ? '选中文字留在本机 · 不会自动调用云端 AI' : '参考附近语境，寻找更自然的表达'));
      this.body.append(waiting); this.show(rect);
    }
    result(input, result, rect, cached = false, engine = 'ai') {
      this.reset(); this.translation = result.translation;
      this.source(engine, cached);
      if (result.kind !== 'passage') {
        this.body.append(node('h2', 'word', input.selectedText));
        const eyebrow = node('div', 'eyebrow'); eyebrow.append(node('i', 'dot'), node('span', '', engine === 'basic' ? '基础释义' : '在这句话里')); this.body.append(eyebrow);
      }
      this.body.append(node('p', `meaning${result.kind === 'passage' ? ' passage' : ''}`, result.translation));
      if (result.kind !== 'passage' && result.explanation) this.body.append(this.note(result.explanation));
      if (result.alternatives.length) { const list = node('ul', 'alternatives'); for (const item of result.alternatives) list.append(node('li', '', item)); this.body.append(list); }
      if (result.kind === 'passage') this.body.append(this.disclosure('查看原文', node('p', 'original', input.selectedText)));
      if (result.kind === 'passage' && result.explanation) this.body.append(this.disclosure('翻译说明', this.note(result.explanation)));
      this.copyButton.hidden = false; this.copyButton.style.display = ''; this.show(rect);
    }
    note(text) { const wrap = node('div', 'note'); wrap.append(node('i', 'note-line'), node('p', '', text)); return wrap; }
    disclosure(label, body) { const details = node('details'); const summary = node('summary'); summary.append(icon('arrow'), node('span', '', label)); details.append(summary, body); return details; }
    error(error, rect, engine = 'ai') {
      this.reset(); this.source(engine);
      const basicPermission = ['LOCAL_SETUP', 'LOCAL_UNSUPPORTED', 'LOCAL_SERVICE'].includes(error.code);
      const config = basicPermission || ['NOT_CONFIGURED', 'AUTH', 'CONFIG', 'PERMISSION'].includes(error.code);
      this.body.append(node('h2', 'state-title', basicPermission ? '准备你的本机翻译' : engine === 'basic' ? '本机翻译暂不可用' : config ? '连接你的 AI 服务' : 'AI 翻译暂未完成'), node('p', 'state-copy', error.message));
      const noRetry = ['BASIC_TOO_LONG', 'TOO_LONG', 'UPDATE_REQUIRED', 'EXTENSION', 'INVALID_INPUT', 'EMPTY', 'NO_ENGLISH'].includes(error.code);
      if (!noRetry) {
        const button = node('button', 'primary', basicPermission ? '初始化本机翻译' : config ? '连接 AI 服务' : engine === 'basic' ? '重试本机翻译' : '重试 AI 翻译'); button.type = 'button'; button.append(icon('arrow')); button.addEventListener('click', event => { if (event.isTrusted) (config ? this.handlers.onSettings : this.handlers.onRetry)(); }); this.body.append(button);
      }
      this.show(rect);
    }
    async copy() {
      if (!this.translation) return;
      try { if (this.handlers.onCopy) await this.handlers.onCopy(this.translation); else await navigator.clipboard.writeText(this.translation); this.copyLabel.textContent = '已复制'; }
      catch { this.copyLabel.textContent = '请选中复制'; }
      clearTimeout(this.copyTimer); this.copyTimer = setTimeout(() => { this.copyLabel.textContent = '复制'; }, 1800);
    }
    reposition() {
      if (!this.visible || !this.anchor) return;
      // In a short window, scroll the card rather than cover the selected line.
      const available = Math.max(this.anchor.top - 24, innerHeight - this.anchor.bottom - 24);
      this.panel.style.maxHeight = `${Math.max(1, Math.min(innerHeight - 24, available))}px`;
      const position = root.YijianCore.position(this.anchor, { width: this.panel.offsetWidth, height: this.panel.offsetHeight }, { width: innerWidth, height: innerHeight });
      this.host.style.setProperty('left', `${position.left}px`, 'important'); this.host.style.setProperty('top', `${position.top}px`, 'important');
    }
    destroy() { clearTimeout(this.copyTimer); this.resizeObserver.disconnect(); this.host.remove(); }
  }
  root.YijianUI = { Card, icons };
})(globalThis);
