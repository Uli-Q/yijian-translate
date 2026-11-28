> 当前版本 0.3.0 已采用浏览器本机翻译，见 [LOCAL_TRANSLATION.md](LOCAL_TRANSLATION.md)。以下涉及 MyMemory 的内容属于历史设计。

# 译见 0.2 成本控制实现

版本 0.2.0，2026-11-11。AI 提示词保持 context-v3，保留既有连接配置。

## 数据流与消息

划词 → 页面临时缓存 → TRANSLATE_BASIC → 后台持久缓存 → MyMemory HTTPS GET。

主动点击 AI → 页面 AI 缓存 → TRANSLATE_AI → 后台 AI 缓存 → 原 Chat Completions 接口。绝不从基础错误自动跳转 AI；没有 AI 配置也可使用基础查询。GET_STATE 公开状态独立包含 basicAvailable 与 configured（AI）。

旧 TRANSLATE 一律返回 UPDATE_REQUIRED，防止更新后未刷新的旧内容脚本继续自动付费请求。SET_BASIC、SET_PREFERENCES、CLEAR_CACHE、连接保存／密钥操作仅允许扩展自己的设置页与弹出页发送。

基础适配器只发送选中文字、en|zh-CN 与 mt=1；500 UTF-8 字节以上在请求前拒绝。10 秒超时。AI 延续 20 秒与 5,000 字符上限。均不自动重试。校验 HTTP 状态、接口 responseStatus、quotaFinished、非空结果；远程内容只按文本展示。

## 缓存

后台 Cache 串行化读取与写入，存储在 storage.local.translationCache。条目只有 SHA-256 键、basic/ai 来源、结果、创建时间与最近访问时间，不存密钥、网址、明文原文或上下文。

固定 TTL 30 天，最多 2,000 条，序列化 UTF-8 大小约 5 MiB；读取／写入时清理过期记录，再按最近使用时间淘汰。AI 键含 context-v3、接口、模型、选区与上下文；基础键含 MyMemory 适配版本、语言和原文。

清空与禁用递增缓存代次，使清空前发起的网络请求不能在完成后重新写入磁盘。关闭持久缓存后仍允许当前页面最多 100 条临时记录。缓存写入异常不丢弃已成功的 AI 结果，避免提示用户为同一成功结果重新付费。

## 卡片与并发

明确来源、缓存状态，基础卡片提供 AI 按钮。已完成的两种译文可切换；生成中的同一通道禁止重复点击。每次新选区、引擎切换和关闭递增页面代次，后台取消绑定 tab/frame/requestId；晚到结果不能覆盖当前内容。

首次启用要求用户点击设置按钮并授权 MyMemory 精确域名，默认 basicEnabled=false，授权后启用。已有可选 HTTPS 权限声明不扩展范围。缓存默认开启；旧设置缺失字段以默认值补足，其余设置保持。

## 验证入口

npm test：模拟 HTTP、后台、持久缓存、DOM 行为；不调用真实在线服务。

extension/qa/index.html：无预设译文的真实扩展验收页。

extension/demo/index.html 与设置预览：预设交互，只证明 UI，不作为在线质量或请求次数证据。

真实 Edge 结果与尚未完成的检查单独记录在 VALIDATION.md。MyMemory 匿名额度目前为 5,000 字符／天，受服务政策与网络可用性影响，不提供无限免费保证。
