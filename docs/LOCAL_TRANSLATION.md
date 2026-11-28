# 译见 0.3：浏览器本机翻译

版本 0.3.0，2026-11-11。用户选定 Edge 本机翻译作为默认基础引擎。DeepSeek 与 context-v3 提示词保持，仍只响应主动 AI 操作。

## 数据流

划词 → 页内缓存 → TRANSLATE_BASIC(protocolVersion=3) → 后台持久缓存 → 扩展内部的浏览器 Translator API。

后台 service worker 没有 Window。新增 offscreen 权限和自有文档 local/host.html，以 IFRAME_SCRIPTING 原因承载同源 frame.html；模型在该框架的 Window 中运行。无需向网页注入主世界脚本，也不借用网页的权限策略。普通网页不直接访问本机引擎后台。

本机后台只接受本扩展无 tab 的内部请求，拒绝网页内容脚本直接发起的模型任务。消息 target=local-engine 不由主后台重复响应。任务 ID 绑定取消与超时；多请求只创建一个 offscreen 文档。只把选中文字传到模型窗口。

## 初始化与运行

用户从扩展设置页点击“初始化本机翻译”，在用户手势中调用 Translator.create(en → zh-Hans)，显示模型下载进度和取消按钮；用固定公开例句检查成功后，后台确认模型 availability=available 才保存 localReady。

普通划词时，如果模型未就绪，只提示初始化；不自动触发模型下载，不转 MyMemory，也不自动用 AI。模型不可用和下载失败都保持手动 AI 入口。设置页会重新探测模型状态，避免模型被浏览器清理后仍错误显示已就绪。

本机翻译每次最多 5,000 字符，原样传入、不截断、不拆分。本机任务 30 秒超时，下载初始化最多 10 分钟；均不自动重试。模型会话空闲 2 分钟后释放，后续在已下载状态重建。

## 缓存与升级

持久缓存维持 30 天、2,000 条、约 5 MiB，与页内缓存的有效期一致。基础键更换为 browser-local-v1 / en|zh-Hans；旧 MyMemory 缓存不会复用成本机结果，AI 缓存与现有密钥、模型、地址保留。

旧 TRANSLATE 和没有 protocolVersion=3 的旧基础请求要求刷新网页，避免更新后来源标记错误。所有云端 AI 入口继续要求真实用户点击，基础错误无付费回退。

## 已知边界

生产最低浏览器版本为 148，优先在用户的 Edge 157 验证。官方网页中已下载并试用英汉模型：ship 例句及数字／条件句通过。用户重载并初始化后，扩展 offscreen 通道和六项实际检查也已通过，记录见 VALIDATION.md 与 artifacts/v3-edge-browser-results.json。

模型下载与设备支持受浏览器和系统策略影响。没有每日云端字符额度不代表模型没有性能、长度或译文质量限制。全浏览器离线／重启与 Chrome 独立实装只在执行后计为通过。

来源：https://learn.microsoft.com/en-us/microsoft-edge/web-platform/translator-api
