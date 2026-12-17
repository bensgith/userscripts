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
4. 检查、修改生成的草稿，点「填入回复」。脚本会把草稿放进这条推文的回复框，并等到 X 的「回复」按钮变为可用后才算填入成功；**不会自动发送**，最终由你确认并点击 X 的回复按钮。多段草稿里的换行可能被 X 渲染成独立编辑块，脚本会忽略空白和不可见字符来判断是否已填入；一旦草稿发生变化，就不会再粘贴第二次，避免重复填入。如果回复框里有字但 X 的按钮仍不可用，面板会保留并提示手动处理。
5. 脚本菜单里的「AI 评论：设置」可修改接口、模型、评论风格、回复语言和附加要求。API Key 只保存在当前浏览器的脚本存储中，请求直接发往你填写的接口。回复语言选「自动」时会读取 X 标注的推文语言；固定选中文或英文时，则强制使用所选语言。保存设置后会清掉旧草稿缓存，当前打开的推文会立即按新设置重新生成。

### 注意

- 第一版读取推文正文、引用推文文字和图片的替代文本（alt），不会对图片或视频做视觉识别。
- X 的页面结构可能变化。如果「AI 评论」按钮或自动填入失效，仍可用面板里的「复制」手动粘贴。
- 自动填入需要正常的 X 登录状态。脚本不会代替你点击发送。

## X Following Insights

[X Following Insights](x-following-insights.user.js) 会在你自己的 X「Following」列表里直接标记账号：「未回关」用红色底和左侧红条高亮；没有蓝V的账号用黄色底和左侧黄条高亮；互关账号会在「Follows you」徽标右侧同一行用官方蓝色显示脚本首次记录你们互关的日期，以及从那之后已经记录了多久。所有状态都不显示文字标签，只用颜色区分。脚本还提供本地 JSON 和 WebDAV 备份/恢复入口。

### 安装与使用

1. 在 Tampermonkey 或 Violentmonkey 中安装 [x-following-insights.user.js](x-following-insights.user.js)。
2. 打开自己的 Following 列表：`https://x.com/following` 或 `https://x.com/<你的用户名>/following`，也可以在 X 的个人主页点「Following」进入。
3. 脚本会自动读取 X 加载这个列表时返回的数据，在互关账号的「Follows you」右侧同一行显示蓝色时间，并用颜色高亮其他状态。列表顶部的统计会按账号去重，并保存在当前浏览器的脚本存储中：滑出屏幕仍计入，刷新或重新打开后仍然保留，新看到的账号会继续累计。这个数字不是 X 返回的关注总数。不需要额外点击，也不会改动 X 的关注状态。
4. 列表顶部标题会显示版本号（例如 `v0.2.4`）。本地安装的油猴脚本不会自动跟随这个仓库的改动，更新时需要把新的脚本内容粘贴到 Tampermonkey 编辑器里保存，再刷新 X。

### 关于「关注我的开始时间」

X 的接口不提供「对方从什么时候开始关注我」这个时间。因此脚本只记录**自己第一次发现你们互关的时间**，并据此显示「首次记录 YYYY-MM-DD · 已记录 N 天」。它不等同于真实的关注开始时间：

- 安装脚本前就已经互关的账号，第一次看到时只能从当时开始记录。
- 脚本从 X 的列表提示（「关注了你 / Follows you」）或接口数据任一确认互关时就会记录，不要求两条数据都已经加载完成。
- 对方取关、接口不再把你标记为互关后，对应记录会被删除；以后再次互关会重新计时。如果你单方面取关，原记录可能保留，重新关注后会继续显示之前的时间。
- 时间只保存在当前浏览器的脚本存储里，并按当前 X 账号分别保存。

### 备份与恢复

1. 在 Following 列表顶部的汇总卡片里点「备份 / 恢复」，或从 Tampermonkey 菜单打开同名入口。
2. 本地：点「导出本地 JSON」会下载包含首次互关时间、已标记账号统计（含脚本保存过的所有 X 账号）的 JSON；「导入本地 JSON」选择文件后会把数据合并进当前浏览器。下载文件名带本地日期时间，例如 `x-following-insights-backup-2026-12-17_14-05-30.json`。导出文件不包含 WebDAV 密码或 X 登录信息。
3. WebDAV：填文件地址、用户名和密码即可上传/恢复。地址以 `/` 结尾时会自动使用 `x-following-insights-backup.json`；上传会覆盖同名远程文件。需要服务器支持用 HTTP Basic Auth 的普通 WebDAV PUT/GET；目录需先存在。
4. 导入/恢复按账号合并：首次互关时间在同一账号两边都有记录时保留更早的时间，不会用更晚的备份值覆盖；已标记账号只补充本地没有的账号，本地已有账号保留当前状态。旧版只含首次互关时间的备份仍可导入，但旧版脚本不能导入新版包含已标记账号的备份。
5. WebDAV 地址、用户名和密码保存在本机 Tampermonkey 存储里，且密码是明文，建议使用应用专用密码。远程不保存 X 登录信息。首次访问某个域名时 Tampermonkey 可能询问是否允许跨域访问。

### 注意

- 只在**自己的** Following 列表生效；查看别人的 Following 列表不会记录时间或加标记。
- 蓝V判断依据 X 数据里的 `is_blue_verified`；因此没有蓝V认证的账号（包括金标、机构认证等）都会按「无蓝V」处理。未回关、无蓝V不显示文字标签，只用行背景和左侧色条区分；账号自带的官方蓝标已经够醒目，脚本不再额外显示「蓝V」标签。
- 互关时间记录是脚本自己的估算，不会自动同步到 X 或其他浏览器；可以用上面的本地 JSON / WebDAV 备份手动迁移。
- X 的接口字段和页面结构可能变化。如果列表没有出现高亮或时间，请先刷新页面；脚本菜单里的「X Following Insights：清除首次互关时间记录」可以清空已记录的时间，当前列表里的互关账号会从此刻重新开始记录。
- 顶部统计只累计脚本在 Following 列表中实际看到并标记过的账号，不是 X 关注总数。统计按当前 X 账号保存在本机，可在脚本菜单里点「X Following Insights：清除已保存的已标记账号」清空后重新累计；这份统计也会随本地 JSON / WebDAV 备份一起导出和恢复。
- 扫描到账号行但没有生成任何标记数据、或脚本异常时，列表顶部会显示一行「诊断」信息；正常显示时它自动隐藏。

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
- x-following-insights.user.js
