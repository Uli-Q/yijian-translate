(function (root) {
  'use strict';
  const C = root.YijianCore || require('./core.js');
  async function translate(config, input, { signal, fetchImpl = fetch, timeoutMs = 20000 } = {}) {
    const data = C.requestData(input);
    const controller = new AbortController();
    let timedOut = false;
    const cancel = () => controller.abort();
    if (signal?.aborted) controller.abort();
    signal?.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, timeoutMs);
    try {
      const response = await fetchImpl(C.endpointUrl(config.endpoint), {
        method: 'POST', credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer', cache: 'no-store', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
        body: JSON.stringify({ model: config.model, messages: [{ role: 'system', content: C.PROMPT }, { role: 'user', content: JSON.stringify({ ...data, contextText: `${data.contextBefore}【选中开始】${data.selectedText}【选中结束】${data.contextAfter}` }) }], stream: false, response_format: { type: 'json_object' }, max_tokens: 4096, ...(new URL(config.endpoint).hostname === 'api.deepseek.com' ? { thinking: { type: 'disabled' } } : {}) })
      });
      if (!response.ok) throw C.errorForStatus(response.status);
      const payload = await response.json();
      const choice = payload?.choices?.[0];
      if (!choice || choice.finish_reason !== 'stop' || typeof choice.message?.content !== 'string') throw new C.AppError('INVALID_RESULT', 'AI 未返回完整译文，请缩小选区或更换模型后重试。');
      return C.cleanResult(choice.message.content);
    } catch (error) {
      if (timedOut) throw new C.AppError('TIMEOUT', '这次理解花的时间有点久，请稍后重试。');
      if (signal?.aborted) throw new C.AppError('CANCELLED', '请求已取消。');
      if (error instanceof C.AppError) throw error;
      throw new C.AppError('NETWORK', '暂时连接不上 AI 服务，请检查网络、服务地址和接口权限。');
    } finally { clearTimeout(timer); signal?.removeEventListener('abort', cancel); }
  }
  root.YijianAPI = { translate };
  if (typeof module !== 'undefined') module.exports = { translate };
})(globalThis);
