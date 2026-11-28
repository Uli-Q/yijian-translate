/* global YijianCore, YijianUI */
(function (root) {
  'use strict';
  const icons = { ...root.YijianUI.icons,
    book: '<svg viewBox="0 0 20 20" fill="none"><path d="M10 5c-2-1.5-5-2-7-1v11c2-1 5-.5 7 1 2-1.5 5-2 7-1V4c-2-1-5-.5-7 1Zm0 0v11" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    shield: '<svg viewBox="0 0 20 20" fill="none"><path d="m10 2 6 2.5v5c0 3.5-3 6.5-6 8-3-1.5-6-4.5-6-8v-5L10 2Z" stroke="currentColor" stroke-width="1.3"/><path d="m7 9.5 2 2 4-4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    eye: '<svg viewBox="0 0 20 20" fill="none"><path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5Z" stroke="currentColor" stroke-width="1.3"/><circle cx="10" cy="10" r="2.3" stroke="currentColor" stroke-width="1.3"/></svg>',
    spark: '<svg viewBox="0 0 20 20" fill="none"><path d="m10 2 2.3 5.7L18 10l-5.7 2.3L10 18l-2.3-5.7L2 10l5.7-2.3L10 2Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>'
  };
  for (const el of document.querySelectorAll('[data-icon]')) if (icons[el.dataset.icon]) el.innerHTML = icons[el.dataset.icon];
  async function send(type, data = {}) {
    if (!root.chrome?.runtime?.id) throw new YijianCore.AppError('NOT_EXTENSION', '这是界面预览。请先加载扩展，再从扩展的设置页配置接口。');
    const reply = await chrome.runtime.sendMessage({ type, ...data });
    if (!reply?.ok) throw new YijianCore.AppError(reply?.error?.code || 'NETWORK', reply?.error?.message || '扩展连接中断，请重新打开设置页。');
    return reply.data;
  }
  function status(el, message, state = '') { el.textContent = message; el.dataset.state = state; }
  function theme(value) { document.documentElement.dataset.theme = value || 'system'; }
  root.YijianPage = { send, status, theme };
})(globalThis);
