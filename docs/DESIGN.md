> 当前版本 0.3.0 已采用浏览器本机翻译，见 [LOCAL_TRANSLATION.md](LOCAL_TRANSLATION.md)。以下涉及 MyMemory 的内容属于历史设计。

# 当前版本说明

当前为 0.2.0，默认基础查询与手动 AI、30 天本机缓存的最终设计见 [COST_CONTROL.md](COST_CONTROL.md)。以下保留 0.1 的历史设计，涉及自动 AI 与仅页内缓存的描述已由 0.2 方案替代。

# 译见设计说明 v0.1

状态：已实现的首版；真实在线译文质量仍需使用者配置模型后验收。

## 产品行为

面向英语阅读不熟练的个人用户，以 Chrome / Edge 网页正文为首版范围。选中英文、松开鼠标，稳定 200 ms 后显示浮窗。单词显示本句释义和一句用法说明；句段显示自然中文，折叠原文及必要的解释。AI 有歧义时可给最多 3 个候选。

浮窗采用 360 px 圆角卡片、蓝灰点缀、柔和阴影与留白；自动避开视口边缘。外观支持跟随系统、浅色、深色；遵循减少动态效果的系统偏好。关闭、复制、重试和接口设置可用键盘操作。

## 数据流

网页内容脚本 → 受控扩展消息 → 后台调用指定 AI 服务 → JSON 校验 → 原文旁的浮窗。

内容脚本提取选区及前后各最多 800 字符，只遍历相邻的可见文本，不上传整页或 URL。模型只翻译 `selectedText`，`contextBefore/contextAfter` 只用于词义与指代。页面内容作为不可信数据放入用户消息，与固定的系统翻译要求隔离。

接口遵循 HTTPS Chat Completions / Bearer 鉴权 / JSON 输出模式。连接需要固定公开英文测试成功后才保存；服务地址与模型由用户配置。默认单次请求、非流式 JSON、20 秒超时；没有后台自动重试，也没有翻译引擎降级。

## 并发与数据

每页只保留当前翻译请求，取消消息绑定原请求 ID；客户端结果还需匹配当前代次，防止旧结果复活。缓存是每页最近 100 条，键包含选中文本、上下文、服务、模型与提示词版本。关闭网页不保留缓存。

API 密钥仅保存在受信任扩展上下文可读的本机存储中。网页不能指定后台请求 URL；后台只读取已验证配置。请求不带 Cookie、不携带 referrer、不跟随重定向，输出以纯文本渲染。

## 翻译原则

结合语境辨义、自然中文表达、忠实保留否定与条件、准确保留数字单位、代码与产品名。解释和译文分开；没有依据时明确表示歧义。提示词不能保证准确率，因此交付质量需要固定样例人工核对。

## 第一版边界

不做桌面跨应用取词、PDF、OCR、画布文档、跨域嵌入文档、整页翻译、账号系统、云端历史和生词本。演示页仅使用预设样例，清楚标识并与真实 AI 接入分离。

## 参考协议

- 扩展跨域请求：https://developer.chrome.com/docs/extensions/develop/concepts/network-requests
- 扩展存储：https://developer.chrome.com/docs/extensions/reference/api/storage
- 扩展消息：https://developer.chrome.com/docs/extensions/develop/concepts/messaging
- JSON 输出示例协议：https://api-docs.deepseek.com/guides/json_mode/
