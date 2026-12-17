# My User Scripts

Just a collection of user scripts for myself.

Thanks for reading.

---

## X AI Reply

[X AI Reply](x-ai-reply.user.js) 会在 X / Twitter 每条推文自己的操作栏里加一个「AI 评论」按钮。点击后，它会读取这条推文，调用你配置的 AI 接口生成一条可直接发送的评论。

### 安装与使用

1. 在 Tampermonkey 或 Violentmonkey 中安装 [x-ai-reply.user.js](x-ai-reply.user.js)。
2. 打开 [x.com](https://x.com/) 或 [twitter.com](https://twitter.com/)，点任意推文下方的「AI 评论」。
3. 第一次使用时填写 API Key。默认配置为 DeepSeek 的 `https://api.deepseek.com/chat/completions` 和 `deepseek-chat`；也可以使用其他 OpenAI Chat Completions 兼容接口。接口地址可填到 `/v1`，也可填完整的 `/chat/completions` 地址。
4. 检查、修改生成的草稿，点「填入回复」。脚本会把草稿放进这条推文的回复框，**不会自动发送**，最终由你确认并点击 X 的回复按钮。
5. 脚本菜单里的「AI 评论：设置」可修改接口、模型、评论风格、回复语言和附加要求。API Key 只保存在当前浏览器的脚本存储中，请求直接发往你填写的接口。回复语言选「自动」时会读取 X 标注的推文语言；固定选中文或英文时，则强制使用所选语言。保存设置后会清掉旧草稿缓存，当前打开的推文会立即按新设置重新生成。

### 注意

- 第一版读取推文正文、引用推文文字和图片的替代文本（alt），不会对图片或视频做视觉识别。
- X 的页面结构可能变化。如果「AI 评论」按钮或自动填入失效，仍可用面板里的「复制」手动粘贴。
- 自动填入需要正常的 X 登录状态。脚本不会代替你点击发送。

---

### File List

- README.md
- clean-blog-articles.user.js
- search-engine-enhancement.user.js
- simplified-youdao.user.js
- the-black-zhihu.user.js
- vocabulary.user.js
- vscode/
- weread-portrait.user.js
- wide-black-wechat.user.js
- x-ai-reply.user.js