// ==UserScript==
// @name         Clean ZhiHu
// @namespace    https://github.com/bensgith/userscripts
// @version      0.3.57
// @description  Remove annoying side bars, ads, etc. and apply dark theme on ZhiHu.
// @author       Benjamin L.
// @match        https://www.zhihu.com/*
// @match        https://zhuanlan.zhihu.com/*
// @icon         https://static.zhihu.com/heifetz/favicon.ico
// @grant        GM_addStyle
// @run-at       document-start
// @noframes
// ==/UserScript==

(function() {
    'use strict';

    // DSH 暗色 token，值取自 dsh-client-ui-theme 的 dark 主题（design-platform.css）。
    // 先于完整主题写入，保证 document-start 阶段也能立即铺底色，避免白闪。
    GM_addStyle(`
        :root {
            --dsh-bg-base: #151517;
            --dsh-bg-layer-1: #232324;
            --dsh-bg-layer-2: #2c2c2e;
            --dsh-border-l1: rgba(255, 255, 255, 0.06);
            --dsh-border-l2: rgba(255, 255, 255, 0.12);
            --dsh-label-primary: #f9fafb;
            --dsh-label-secondary: #cfd3d6;
            --dsh-link: #7aaaff;
            --dsh-link-hover: #b7c8fe;
            --dsh-accent: #7aaaff; /* DSH button-info-fill，与 alias-link 同为 deepseek-400 */
            --dsh-code-bg: #1b1b1c;
            --dsh-code-inline-bg: #292929;
        }
        html,
        body {
            background-color: var(--dsh-bg-base) !important;
        }
    `);

    // 等知乎自己的样式进入文档后再加主题样式：同权重时后追加的规则才会胜出。
    function applyTheme() {
        GM_addStyle(`
            html {
                --MapLink: var(--flag-light, var(--dsh-link)) var(--flag-dark, var(--dsh-link)); /* 展开全文、展开阅读全文 */
                --MapInfo: var(--flag-light, var(--dsh-accent)) var(--flag-dark, var(--dsh-accent)); /* 赞同 */
            }

            /* HIDDEN ELEMENTS */
            .css-1qyytj7, /* right side column */
            .css-18888ld, /* right sidebar: creator center / trending (current feed layout) */
            .css-gqm99x, /* feed composer ("分享此刻的想法...") */
            .css-gqm99x + div, /* feed composer quick actions: 提问题 / 写回答 / 写文章 / 发视频 */
            .Pc-Business-Card-PcTopFeedBanner, /* banner ad. */
            .AppHeader-userInfo,
            .Pc-feedAd-container,
            .Pc-word-new, /* timeline ad. */
            .Pc-feedAd-new, /* timeline ad. */
            .pc-article-answer, /* timeline ad. */
            .Topstory-mainColumn .TopstoryItem--advertCard,
            .TopstoryMain .TopstoryItem--advertCard {
                display: none;
            }

            /* 右下角带 Hi 徽标的悬浮按钮：按徽标路径识别，隐藏整个按钮而非内部图标。 */
            button:has(> div > span[aria-hidden="true"] > svg[width="24"][height="18"] > path[d^="M13.623 13.038"]) {
                display: none !important;
            }

            /* 信息流里的「想法」（Pin）帖子：整卡隐藏，连来源行和底部工具条一起消失。 */
            .Feed:has(.PinItem) {
                display: none !important;
            }

            /* AVATAR BUTTON (the creator button is rewritten by JS) */
            button[data-clean-zhihu-avatar] {
                background-color: var(--dsh-bg-layer-2) !important;
                background-image: var(--clean-zhihu-avatar) !important;
                background-position: center !important;
                background-size: cover !important;
                border-color: var(--dsh-border-l2) !important;
            }
            button[data-clean-zhihu-avatar] svg {
                display: none !important;
            }

            /* ANSWER PREVIEW */
            [data-clean-zhihu-answer-hidden] {
                display: none !important;
            }
            .clean-zhihu-answer-preview {
                display: block;
            }
            .clean-zhihu-answer-more {
                margin-left: 4px;
                padding: 0;
                border: 0;
                background: none;
                color: var(--dsh-link);
                font: inherit;
                cursor: pointer;
            }
            .clean-zhihu-answer-more:hover {
                color: var(--dsh-link-hover);
            }

            /* FEED ANSWER IMAGES：图片最多占正文容器宽度的 30%，不强制放大原图；缩略图靠左（站点用 auto 外边距居中）
               v0.3.35：排除播放器框内 img——视频封面被这条 30% 误伤才是「封面缩成小图」的真根因
               （探针：105.104px=盒宽 350.35 的 30% 整）。本规则特异性 (0,4,1) 压过封面规则
               (0,2,2)，双方都 !important 时 width/height 被这里的 auto+30% 劫走。 */
            .Card.TopstoryItem .RichText.ztext img:not(.ztext-gif):not(div[data-clean-zhihu-player] img),
            .Card.TopstoryItem .clean-zhihu-answer-preview img:not(.ztext-gif):not(div[data-clean-zhihu-player] img) {
                width: auto !important;
                max-width: 30% !important;
                height: auto !important;
                margin-left: 0 !important;
            }

            /* FEED ARTICLE COVER：隐藏专栏帖子的整幅头图，连同下两层占位容器（外层靠 padding 撑高度） */
            .Card.TopstoryItem div:has(> img.css-1phd9a0[width="100%"][height="100%"]),
            .Card.TopstoryItem div:has(> div > img.css-1phd9a0[width="100%"][height="100%"]),
            .Card.TopstoryItem img.css-1phd9a0[width="100%"][height="100%"] {
                display: none !important;
            }

            /* MAIN PAGE */
            /* 只改普通链接；保留 Button 类链接（例如“关注”）的原有配色 */
            a:not([class*="Button"]):not([class*="button"]):not([role="button"]) {
                color: var(--dsh-link) !important;
            }
            a:not([class*="Button"]):not([class*="button"]):not([role="button"]):hover {
                color: var(--dsh-link-hover) !important;
            }
            /* TOPBAR SEARCH（v0.3.46 重写，UI 批注系列）：
               关键实测：用户浏览器不支持 :has()——控制台 querySelector 直接抛
               SyntaxError，v0.3.36~45 的全部 :has 结构规则在旧引擎里被整条丢弃，
               这才是间隙迟迟不响应的根因（之前几版的「贴左」生效，全靠不带 :has
               的语义类规则）。方案改为：语义类锚点直接吃（SearchBar-tool /
               TopNavigationSearchBar / AppHeader-profileAvatar，站方多年稳定）；
               壳/行/父级这些只有哈希类的结构层，由 JS 运行时从搜索框向上走
               DOM 打 data-clean-zhihu-nav-* 标记，CSS 用属性选择器吃——旧引擎
               兼容、不吃哈希类名。终态：顶栏全部元素连排，组间 8px。 */
            form.SearchBar-tool {
                width: auto !important;
                max-width: none !important;
                flex: 0 1 auto !important;
                justify-content: flex-start !important;
                text-align: left !important;
            }
            form.SearchBar-tool > div {
                width: auto !important;
                margin-left: 0 !important;
                margin-right: 0 !important;
            }
            div.SearchBar.TopNavigationSearchBar {
                flex: 0 1 auto !important;
                justify-content: flex-start !important;
                margin-right: 0 !important;
            }
            div.SearchBar.TopNavigationSearchBar > * {
                flex-grow: 0 !important;
                margin-left: 0 !important;
            }
            [data-clean-zhihu-nav-shell] {
                flex: 0 1 auto !important;
                width: auto !important;
                justify-content: flex-start !important;
                margin-right: 0 !important;
            }
            [data-clean-zhihu-nav-row] {
                width: auto !important;
                max-width: none !important;
                flex-grow: 0 !important;
                flex-basis: auto !important;
                justify-content: flex-start !important;
                gap: 8px !important;
            }
            [data-clean-zhihu-nav-row] > * {
                flex-grow: 0 !important;
                margin-left: 0 !important;
                margin-right: 0 !important;
            }
            [data-clean-zhihu-nav-group] {
                justify-content: flex-start !important;
                gap: 8px !important;
            }
            [data-clean-zhihu-nav-group] > * {
                flex-grow: 0 !important;
                margin-left: 0 !important;
            }
            [data-clean-zhihu-nav-notify] {
                /* v0.3.54 打标 + v0.3.55 改口（批注：按钮底色改为 layer-1）：
               0.3.54 用透明底，但按钮内层 css-1ql2hru 等子块仍带站点浅底，
               视觉上还是白片。按批注明示改 layer-1，并把直接子层清透，
               红点徽标（更内层）不受牵连。 */
                background-color: var(--dsh-bg-layer-1) !important;
                color: var(--dsh-label-primary) !important;
            }
            [data-clean-zhihu-nav-notify] > div {
                background-color: transparent !important;
            }
            [data-clean-zhihu-actionbtn] {
                /* v0.3.57（批注：分享/⋯ 按钮底色设为 layer-1）：无稳定类名，
               JS 按「分享」文案、More/Ellipsis 图标或「更多」aria 打标（见
               tagActionRowButtons）。 */
                background-color: var(--dsh-bg-layer-1) !important;
            }
            [data-clean-zhihu-nav-notify]:hover,
            [data-clean-zhihu-nav-notify]:focus {
                background-color: var(--dsh-bg-layer-2) !important;
                color: var(--dsh-label-primary) !important;
            }
            [data-clean-zhihu-nav-avatar] {
                /* v0.3.50（批注：头像隐藏后残留空热区）：img 藏掉后外层链接
                   容器还在并可悬停。旧引擎无父选择器，由 JS 找到头像最近的
                   a 祖先（或父级）打此标记，连壳一起藏。 */
                display: none !important;
            }
            header img.AppHeader-profileAvatar,
            header a.AppHeader-profileAvatar {
                /* v0.3.48（批注：把头像隐藏掉）：头像整颗不显示；a 变体是
                   资料卡形态一并隐藏（v0.3.50 起外层壳由属性标记规则负责）。 */
                display: none !important;
            }
            /* v0.3.52（批注：卡片头部作者简介不换行、溢出容器）：站方给
               AuthorInfo-badgeText 写了 white-space:nowrap + 省略号，但它在 flex
               行里——nowrap 让 flex 项的 min-width:auto 等于整行文本宽，永不收缩，
               于是省略号没生效直接撑爆卡片。改回 normal 后中文可任意断行，
               min-content 变小，flex 链自然收敛，容器宽度自己回归正常。 */
            .AuthorInfo-badgeText {
                white-space: normal !important;
                overflow: visible !important;
                text-overflow: clip !important;
            }
            body {
                background-color: var(--dsh-bg-base);
            }
            /* v0.3.51（反馈：顶部栏背景变白）：.AppHeader 类规则仍在，但站方
               新版头栏的可见底色画在 header 根及其直接容器上，类名走哈希轮转，
               单靠 .AppHeader 已盖不住。用 tag 选择器重铺一层，优先级 !important。 */
            header,
            header > div {
                background-color: var(--dsh-bg-layer-1) !important;
            }
            .AppHeader,
            .Card,
            .ContentItem-actions {
                background-color: var(--dsh-bg-layer-1);
            }
            /* 悬浮/吸底的工具栏（PinToolbar、回答页底部 Sticky 操作条）；站点自带的浅色背景优先级更高 */
            .ContentItem-actions.PinToolbar-actions,
            .ContentItem-actions.RichContent-actions.is-fixed {
                background-color: var(--dsh-bg-layer-1) !important;
            }
            .Card {
                color: var(--dsh-label-secondary);
            }
            .Topstory-tabs {
                border-bottom: 1px solid var(--dsh-border-l2);
            }
            .Topstory-mainColumnCard .Card:not(.Topstory-tabCard) {
                border-bottom: 1px solid var(--dsh-border-l1);
            }

            /* QUESTION PAGE */
            .QuestionHeader,
            .QuestionHeader .QuestionHeader-title,
            .NumberBoard-itemValue,
            .css-r4op92 /* comment section title */ {
                color: var(--dsh-label-secondary);
            }
            .QuestionHeader,
            .QuestionHeader .QuestionHeader-footer {
                background-color: var(--dsh-bg-layer-1);
            }
            .QuestionMainAction {
                border-radius: 10px;
                background-color: var(--dsh-bg-layer-2);
            }
            .AuthorInfo {
                max-width: unset;
            }
            .List-header {
                border-bottom: 1px solid var(--dsh-border-l2);
            }
            .List-item+.List-item:after {
                border-bottom: 1px solid var(--dsh-border-l1);
            }
            .css-1yl6ec1 code {
                background-color: var(--dsh-code-inline-bg);
            }
            /* subscription card in post */
            .css-34mzkj {
                background-color: var(--dsh-bg-layer-2);
            }
            .css-573q3,
            .css-oir6xv {
                color: var(--dsh-label-primary);
            }

            /* PROFILE PAGE */
            .ProfileHeader-wrapper {
                background-color: var(--dsh-bg-layer-1);
            }
            .ProfileHeader-detail {
                color: var(--dsh-label-primary);
            }
            /* search */
            .css-3f82om {
                background-image: none;
            }
            .css-zduc1z {
                background-color: var(--dsh-bg-layer-1);
            }

            /* SEARCH PAGE */
            .SearchTabs {
                background-color: var(--dsh-bg-layer-1) !important;
            }
            .css-5ug749 {
                background-color: var(--dsh-bg-layer-2);
            }

            /* ALL PAGES */
            /* comment area */
            .css-14zbeoe,
            .css-u76jt1 {
                border: 1px solid var(--dsh-border-l1);
            }
            /* 评论面板、卡片底部操作条内的文字：站点新版组件把文字写死成近黑
               （rgb(55,58,64)），暗色底上几乎看不清——不止正文 <p>/div.CommentContent，
               还有「19 条评论」面板头、排序页签、计数等零散哈希类元素，逐个追哈希太脆弱。
               这里对容器内所有 p/div/span 一次性拉到次级文字色（与回答正文同层级）：
               - :not(a *) 保留链接自身的蓝色（用户名等由 a 规则负责）；
               - <button> 不在选择范围，「发送」等按钮文字不受牵连；
               - .css-1k10w8f 是当前版本面板头的哈希类，仅作即时兜底，不作长期契约。
               输入框 [contenteditable] 是 div，已被上式覆盖。 */
            .css-14zbeoe :is(p, div, span):not(a *),
            .css-u76jt1 :is(p, div, span):not(a *),
            .ContentItem-actions :is(p, div, span):not(a *),
            .CommentContent,
            .css-1k10w8f {
                color: var(--dsh-label-secondary) !important;
            }
            .FeeConsultCard,
            .css-1yl6ec1 .LinkCard.new,
            .css-1yl6ec1 .LinkCard.new:hover,
            .GoodsRecommendCard {
                background-color: var(--dsh-bg-layer-2);
            }
            .FeeConsultCard>div:first-of-type>div:first-child,
            .css-1yl6ec1 .LinkCard.new .LinkCard-title,
            .GoodsRecommendCard .CPSCommonCard-title {
                color: var(--dsh-label-primary);
            }
            /* reply box */
            .css-1e7fksk,
            .css-70t8h2,
            .css-kt4t4n {
                background-color: var(--dsh-bg-layer-2);
            }

            /* HOVER CARD / POPOVER（答主悬停信息卡、下拉弹层）：站点这些浮层背景写死白色，
               暗色页面上是一块刺眼的白斑。知乎语义类在改版中大量保留（UserLink/Popover 族），
               用 [class*=] 兼容 css-hash + 语义类并存的写法。注意：只换背景会把原深灰字
               压成黑底黑字，所以文字必须同批处理——内部 p/div/span 拉次级色，
               标题区给 primary，链接仍由 a 规则保持蓝色，button 不牵连。
               v0.3.19 实测：上族只命中卡片「中央内容块」，头像+名称所在的卡片根
               在其父/祖一层仍是白的——再用 :has(> …) 向上并到一、二两层同批刷色。
               v0.3.20：DevTools 取证卡片根当前哈希类为 .css-127i0sx（仅当版兜底，
               哈希会随知乎发版变化，长期靠上面的族选择器与 :has 向上匹配）。
               误伤评估：页面内联 .Popover 触发器的父容器也会被刷成 layer-1，
               但卡片/顶栏底色本就是 layer-1，同值无感。 */
            .HoverCard,
            .Popover,
            [class*="HoverCard"],
            [class*="Popover"],
            .css-127i0sx {
                background-color: var(--dsh-bg-layer-2) !important;
                color: var(--dsh-label-secondary);
            }
            /* :not(body > div)：防把 body 直属的全屏 portal 层刷成不透明底色盖住整页；
               卡片根总在该层之下，不受此排除影响。 */
            div:not(body > div):has(> :is(.HoverCard, .Popover, [class*="HoverCard"], [class*="Popover"])),
            div:not(body > div):has(> div:has(> :is(.HoverCard, .Popover, [class*="HoverCard"], [class*="Popover"]))) {
                background-color: var(--dsh-bg-layer-2) !important;
                color: var(--dsh-label-secondary);
            }
            /* v0.3.21：layer-2 与帖子 layer-1 底色仍不够分——按 DSH 浮层惯例补
               L2 边框 + 深色投影，靠边缘和阴影拉开悬浮层级（只加在卡片根一类
               的外缘容器上，不给 .Popover 内容块套边，避免双层边框）。 */
            .css-127i0sx,
            .HoverCard,
            div:not(body > div):has(> :is(.HoverCard, .Popover, [class*="HoverCard"], [class*="Popover"])),
            div:not(body > div):has(> div:has(> :is(.HoverCard, .Popover, [class*="HoverCard"], [class*="Popover"]))) {
                border: 1px solid var(--dsh-border-l2);
                box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45) !important;
            }
            .HoverCard :is(p, div, span):not(a *),
            .Popover :is(p, div, span):not(a *),
            [class*="HoverCard"] :is(p, div, span):not(a *),
            [class*="Popover"] :is(p, div, span):not(a *),
            .css-127i0sx :is(p, div, span):not(a *),
            div:has(> :is(.HoverCard, .Popover, [class*="HoverCard"], [class*="Popover"])) :is(p, div, span):not(a *),
            div:has(> div:has(> :is(.HoverCard, .Popover, [class*="HoverCard"], [class*="Popover"]))) :is(p, div, span):not(a *) {
                color: var(--dsh-label-secondary) !important;
            }
            .HoverCard :is(strong, b, h1, h2, h3, h4),
            .Popover :is(strong, b, h1, h2, h3, h4),
            [class*="HoverCard"] :is(strong, b, h1, h2, h3, h4),
            [class*="Popover"] :is(strong, b, h1, h2, h3, h4),
            .css-127i0sx :is(strong, b, h1, h2, h3, h4),
            div:has(> :is(.HoverCard, .Popover, [class*="HoverCard"], [class*="Popover"])) :is(strong, b, h1, h2, h3, h4),
            div:has(> div:has(> :is(.HoverCard, .Popover, [class*="HoverCard"], [class*="Popover"]))) :is(strong, b, h1, h2, h3, h4) {
                color: var(--dsh-label-primary) !important;
            }

            /* FEED VIDEO PLAYER：信息流视频播放器此前不受图片 30% 规则约束，横插一大块。
               历次教训（v0.3.22–26 全部落空的根因，用户 Console 层级账本实测）：
               1) 播放器不在 .RichText 里——首页视频卡挂在正文克隆层
                  .clean-zhihu-answer-preview / .RichContent-inner 下（DevTools 手抄那条
                  RichText 链是另一张卡），锚 RichText 的 v0.3.26 规则整段没命中；
               2) 播放器内部是「video 撑高、十余层 wrapper 与绝对定位封面/播放层平铺」，
                  CSS Module 哈希（_1sxyvns/_zynl7m9/_1smmk5k…）一张卡里就有两套皮肤，
                  单点夹任意一层都顾不到其他层；zoom 对流体链无效（会按列宽重新铺满）。
               v0.3.27 换打法：JS 从 <video> 上溯，用「尺寸与 video 相当（±48px）」
               的判据找到播放器整框（实测链里是 css-bp306l 外一层那个 1028×606 的盒），
               打 data-clean-zhihu-player 标记；CSS 只认这个标记夹 30%——标记盒是流体
               祖先，夹住它整棵子树（video、绝对封面层、72px 播放按钮）一起等比收，
               不会复合夹（% 嵌套 30%×30% 是坑，所以子层一律不加规则）。
               点播放后 JS 给同一标记盒加 clean-zhihu-video-live 解除。标记缺失
               （JS 未跑/改版换结构）时视频维持原样，不出坏帧。 */
            div[data-clean-zhihu-player] {
                max-width: 30% !important;
            }
            div[data-clean-zhihu-player].clean-zhihu-video-live {
                max-width: none !important;
            }
            /* v0.3.30–34 封面铺满播放器框（object-fit:cover 居中裁切，_1sezuny 类名
               与 data-clean-zhihu-cover 尺寸判定并列，横竖版皮肤互备）。
               v0.3.35 盖章：此前一直只有 object-fit 生效、宽高不听的根因是上面
               「信息流图片 30%」规则的特异性压制，并非站方定层；30% 规则已 :not
               排除，这里再补 max-width:none 兜底。 */
            div[data-clean-zhihu-player] img._1sezuny,
            div[data-clean-zhihu-player] img[data-clean-zhihu-cover] {
                width: 100% !important;
                max-width: none !important;
                height: 100% !important;
                object-fit: cover !important;
            }
            /* v0.3.34 沿封面上溯给 positioned 祖先层垫高（当时误判为站方定层；探针链
               显示这些层本就与盒同尺寸，实际防御性保留，无害）。 */
            div[data-clean-zhihu-player] div[data-clean-zhihu-coverwrap] {
                width: 100% !important;
                height: 100% !important;
                max-width: none !important;
                max-height: none !important;
            }

            /* ZHUANLAN */
            .ColumnPageHeader {
                background-color: var(--dsh-bg-layer-1);
            }
            .Post-Row-Content .Post-Row-Content-left {
                width: 100%;
                background-color: var(--dsh-bg-layer-1);
                color: var(--dsh-label-primary);
            }
            /* code block */
            body code,
            .css-1mev9j9 pre,
            .css-16ztsy4 pre,
            .css-l1ylws pre {
                background: var(--dsh-code-bg) !important;
                color: var(--dsh-label-primary);
            }
            /* sticky title */
            .css-pztcyw {
                color: var(--dsh-label-primary);
            }
            /* article background */
            .css-yq5nsh {
                background-color: var(--dsh-bg-layer-2);
                color: var(--dsh-label-primary);
            }

            /* WIDTH */
            .Topstory-container,
            .Topstory-container .Topstory-mainColumn,
            .Question-main,
            .Question-main .Question-mainColumn,
            .Profile-main,
            .Profile-mainColumn {
                padding: 0;
                width: 100%;
            }

            @media (min-width: 1400px) {
                .Topstory-container,
                .Topstory-container .Topstory-mainColumn,
                .Question-main,
                .Question-main .Question-mainColumn,
                .Profile-main,
                .Profile-mainColumn {
                    width: 1200px;
                }
            }

            /* 问题页回答列表：站点沿祖先链把列宽锁在 694px，只放开列表和
               直接父级不够，从列表一路放开到 main 下的包装层（:has 反查，
               不依赖顺序类名），并让处于 flex 布局的各级自动伸展。 */
            div[data-zop-questionanswerlist="true"],
            div:has(> div[data-zop-questionanswerlist="true"]),
            div:has(> div > div[data-zop-questionanswerlist="true"]),
            div:has(> div > div > div[data-zop-questionanswerlist="true"]),
            div:has(> div > div > div > div[data-zop-questionanswerlist="true"]),
            div:has(> div > div > div > div > div[data-zop-questionanswerlist="true"]),
            div:has(> div > div > div > div > div > div[data-zop-questionanswerlist="true"]) {
                width: auto !important;
                max-width: none !important;
                flex: 1 1 auto !important;
            }

            /* 「查看全部 N 个回答」进入的经典答案列表（#QuestionAnswers-answers）
               是另一套 DOM，上面那条链盖不住；用稳定 id 同样放开列表本身、
               其内部包装和往上三层祖先（:has 反查，不依赖哈希类名）。 */
            #QuestionAnswers-answers,
            #QuestionAnswers-answers > div,
            #QuestionAnswers-answers > div > div,
            #QuestionAnswers-answers .List,
            div:has(> #QuestionAnswers-answers),
            div:has(> div > #QuestionAnswers-answers),
            div:has(> div > div > #QuestionAnswers-answers) {
                width: auto !important;
                max-width: none !important;
                flex: 1 1 auto !important;
            }

            /* 宽屏仍按整站约定封顶 1200px。 */
            @media (min-width: 1400px) {
                div:has(> #QuestionAnswers-answers),
                div:has(> div > #QuestionAnswers-answers),
                div:has(> div > div > #QuestionAnswers-answers) {
                    width: 1200px !important;
                }
            }

            /* 问题页答案正文里的图片：等比缩到容器宽度的 30%（小图不会被放大，
               靠 max-width 而非固定 width）；左对齐，不吃站点自动居中的边距。
               只作用于问题页两套答案列表；信息流那 30% 规则本就独立存在。
               v0.3.35 同样排除播放器框内图（问题页视频封面防误伤）。 */
            #QuestionAnswers-answers .AnswerItem .RichText img:not(.ztext-gif):not(div[data-clean-zhihu-player] img),
            div[data-zop-questionanswerlist] .AnswerItem .RichText img:not(.ztext-gif):not(div[data-clean-zhihu-player] img) {
                width: auto !important;
                max-width: 30% !important;
                height: auto !important;
                margin-left: 0 !important;
            }

            /* GIF 缩略图连容器一起缩：站点把 .GifPlayer 这条链写死在原始宽度
               （如 639px），只缩里面的封面图会留下空壳。30% 上限只放在 figure 上，
               中间包装层与播放器盒子用 width:auto 压掉写死值、max-width:100% 跟随
               figure（百分比只乘一层，不会逐层相乘），封面图随容器 100%。 */
            figure:has(img.ztext-gif) {
                width: auto !important;
                max-width: 30% !important;
                margin-left: 0 !important;
            }
            figure:has(img.ztext-gif) > div,
            figure:has(img.ztext-gif) > div > div {
                width: auto !important;
                max-width: 100% !important;
                margin-left: 0 !important;
                margin-right: 0 !important;
            }
            figure:has(img.ztext-gif) img.ztext-gif {
                width: auto !important;
                max-width: 100% !important;
                height: auto !important;
            }
        `);
    }

    // 首屏时头像链接的 href 可能还是 /people/undefined，随后才会被补成真实用户名。
    // 所以跳转地址在点击时读取，并跳过还没补全的占位链接。
    function getProfileHref() {
        const links = document.querySelectorAll('a.AppHeader-profileAvatar[href*="/people/"]');
        for (const link of links) {
            const href = link.href;
            const slug = (href.match(/\/people\/([^/?#]+)/) || [])[1];
            if (slug && slug !== 'undefined' && slug !== 'null') return href;
        }
        return '';
    }

    // 把标题栏的“创作”加号按钮换成当前用户头像，点击直接打开其个人主页。
    function upgradeCreatorButton() {
        // React 可能把 aria-label 或 class 改回原值，所以我们的标记单独放 data 属性里。
        const buttons = document.querySelectorAll('button[aria-label="创作"], button[data-clean-zhihu-avatar]');
        if (!buttons.length) return false;
        const avatarLinks = document.querySelectorAll('a.AppHeader-profileAvatar[href*="/people/"]');
        let avatarImage = null;
        for (const link of avatarLinks) {
            const image = link.querySelector('img');
            if (image && image.src) {
                avatarImage = image;
                break;
            }
        }
        if (!avatarImage) return false;

        // 头像地址放在根元素上；即使按钮被重新渲染，变量也不会跟着 inner style 丢失。
        const avatarUrl = `url("${avatarImage.src}")`;
        if (document.documentElement.style.getPropertyValue('--clean-zhihu-avatar') !== avatarUrl) {
            document.documentElement.style.setProperty('--clean-zhihu-avatar', avatarUrl);
        }

        for (const button of buttons) {
            button.setAttribute('data-clean-zhihu-avatar', '');
            button.setAttribute('aria-label', '个人主页');
            button.setAttribute('title', '个人主页');
            button.removeAttribute('aria-haspopup');
            button.removeAttribute('aria-expanded');

            if (!button.hasAttribute('data-clean-zhihu-avatar-bound')) {
                button.setAttribute('data-clean-zhihu-avatar-bound', '');
                // 阻止“创作”弹出菜单；沿用原头像链接的新标签页行为。
                button.addEventListener('click', (event) => {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                    const profileHref = getProfileHref();
                    if (!profileHref) return;
                    window.open(profileHref, '_blank', 'noopener,noreferrer');
                }, true);
            }
        }

        return true;
    }

    function initAvatarShortcut() {
        upgradeCreatorButton();

        // 知乎是 React SPA：首屏渲染完还会重绘、替换节点或切换路由，不能成功一次就停。
        const observer = new MutationObserver(upgradeCreatorButton);
        observer.observe(document.documentElement, { childList: true, subtree: true });
        setInterval(upgradeCreatorButton, 1000);
    }

    // 首页信息流里的回答默认只给一小段摘要。先点开原生“阅读全文”拿到整篇内容，
    // 再用独立预览层显示前 500 个非空白字符；原内容留在 DOM 中，点“阅读全文”时直接恢复。
    const ANSWER_PREVIEW_LIMIT = 500;
    const answerStates = new WeakMap();

    function countAnswerChars(text) {
        return Array.from(text.replace(/\s/g, '')).length;
    }

    function findAnswerCut(root, limit) {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let count = 0;
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            const text = node.nodeValue || '';
            let offset = 0;
            for (const char of text) {
                offset += char.length;
                if (/\s/.test(char)) continue;
                count++;
                if (count === limit) return { node, offset };
            }
        }
        return null;
    }

    function showAnswerPreview(card, rich, text) {
        const cut = findAnswerCut(rich, ANSWER_PREVIEW_LIMIT);
        if (!cut) return;

        const range = document.createRange();
        range.setStart(rich, 0);
        range.setEnd(cut.node, cut.offset);

        const preview = document.createElement('div');
        preview.className = 'clean-zhihu-answer-preview';
        preview.appendChild(range.cloneContents());

        const more = document.createElement('button');
        more.type = 'button';
        more.className = 'clean-zhihu-answer-more';
        more.textContent = '阅读全文';
        more.addEventListener('click', (event) => {
            event.preventDefault();
            event.stopPropagation();
            preview.remove();
            rich.removeAttribute('data-clean-zhihu-answer-hidden');
            rich.setAttribute('data-clean-zhihu-answer-expanded', '');
            answerStates.set(card, { phase: 'expanded', rich, text });
        });
        preview.appendChild(more);

        const oldPreview = rich.previousElementSibling;
        if (oldPreview && oldPreview.classList.contains('clean-zhihu-answer-preview')) oldPreview.remove();
        rich.parentNode.insertBefore(preview, rich);
        rich.setAttribute('data-clean-zhihu-answer-hidden', '');
        answerStates.set(card, { phase: 'preview', rich, text, preview });
    }

    function processAnswerCard(card) {
        const rich = card.querySelector('.RichText.ztext');
        if (!rich) return;

        const text = rich.textContent || '';
        const state = answerStates.get(card);
        // 两种展开控件（普通回答的 .ContentItem-more、带目录回答的 .ContentItem-expandButton）
        // 在展开后都可能继续留在 DOM 里，只是文案变成“收起”。所以只看文本、不看节点是否存在。
        const moreButton = card.querySelector('.ContentItem-more');
        const expandButton = card.querySelector('.ContentItem-expandButton');
        const isOpenButton = (button) => Boolean(button && (button.textContent || '').includes('收起'));
        const collapsed = Boolean(rich.closest('.RichContent.is-collapsed'))
            || Boolean(moreButton && !isOpenButton(moreButton))
            || Boolean(expandButton && !isOpenButton(expandButton));
        if (collapsed) {
            const expander = (moreButton && !isOpenButton(moreButton) && moreButton)
                || (expandButton && !isOpenButton(expandButton) && expandButton);
            if (!expander) return;
            if (state && state.expandingAt && Date.now() - state.expandingAt < 2000) return;
            answerStates.set(card, { ...(state || {}), rich, expandingAt: Date.now() });
            expander.click();
            return;
        }

        if (state && state.rich === rich) {
            if (state.phase === 'expanded') return;
            if (state.phase === 'preview' && state.text === text && state.preview && state.preview.isConnected) return;
            if (state.phase === 'short' && state.text === text) return;
        }

        if (countAnswerChars(text) <= ANSWER_PREVIEW_LIMIT) {
            if (state && state.phase === 'preview' && state.preview) state.preview.remove();
            const oldPreview = rich.previousElementSibling;
            if (oldPreview && oldPreview.classList.contains('clean-zhihu-answer-preview')) oldPreview.remove();
            rich.removeAttribute('data-clean-zhihu-answer-hidden');
            answerStates.set(card, { phase: 'short', rich, text });
            return;
        }

        showAnswerPreview(card, rich, text);
    }

    // v0.3.56（用户选方案 C）：推荐流「黑名单 + 自动反馈」。卡片文案命中下方
    // 词表 → 整卡立刻隐藏，并尽力替用户点一次知乎自己的「不感兴趣」入口，
    // 把负反馈喂给推荐算法。词表直接改数组即可；误伤时删词刷新。
    const CZ_FILTER_KEYWORDS = [
        '广告', '推广', '营销', '抽奖', '免费送', '优惠券', '折扣', '返利',
        '团购', '带货', '加盟', '招代理', '引流', '加微信', '关注公众号',
        '问卷', '磕CP', 'CP文', '拉郎', '同人文', '水贴', '互关', '互赞',
        '书法',
    ];
    const czFilterStats = { hidden: 0, disliked: 0 };
    ((typeof unsafeWindow !== 'undefined') ? unsafeWindow : window).__czFilterStats = czFilterStats;

    function czClickDislike(card) {
        // 尽力而为：先找显式「不喜欢/不感兴趣」按钮（svg 类名或文案/aria 锚定），
        // 点开后再在浮层里选一条负反馈理由。任何一步失败都不影响本地隐藏。
        try {
            let btn = null;
            for (const svg of card.querySelectorAll('svg.ZDI')) {
                const cls = svg.getAttribute('class') || '';
                if (cls.indexOf('Dislike') >= 0 || cls.indexOf('ThumbDown') >= 0) {
                    btn = svg.closest('button');
                    break;
                }
            }
            if (!btn) {
                for (const b of card.querySelectorAll('button, [role="button"]')) {
                    const t = (b.textContent || '').replace(/\s+/g, '');
                    const aria = b.getAttribute('aria-label') || '';
                    if (t.indexOf('不喜欢') >= 0 || t.indexOf('不感兴趣') >= 0 || aria.indexOf('不感兴趣') >= 0) {
                        btn = b;
                        break;
                    }
                }
            }
            if (!btn) return;
            btn.click();
            setTimeout(() => {
                try {
                    const reasonRe = /质量差|刷屏|广告|不看|减少|不感兴趣|已经看过|拦截|屏蔽/;
                    for (const b of document.querySelectorAll('.Popover button, [class*="Popover"] button')) {
                        if (card.contains(b)) continue;
                        if (reasonRe.test(b.textContent || '')) {
                            b.click();
                            czFilterStats.disliked += 1;
                            return;
                        }
                    }
                } catch (e) { /* 理由层失败忽略 */ }
            }, 400);
        } catch (e) { /* 入口变化时忽略 */ }
    }

    function tagActionRowButtons(card) {
        // v0.3.57：给卡片动作区的「分享」与「⋯」按钮打标，底色交给 CSS。
        for (const b of card.querySelectorAll('button')) {
            if (b.hasAttribute('data-clean-zhihu-actionbtn')) continue;
            const t = (b.textContent || '').replace(/\s+/g, '');
            let hit = t.indexOf('分享') >= 0;
            if (!hit) {
                for (const svg of b.querySelectorAll('svg.ZDI')) {
                    const cls = svg.getAttribute('class') || '';
                    if (cls.indexOf('More') >= 0 || cls.indexOf('Ellipsis') >= 0) { hit = true; break; }
                }
            }
            if (!hit) hit = (b.getAttribute('aria-label') || '').indexOf('更多') >= 0;
            if (hit) b.setAttribute('data-clean-zhihu-actionbtn', '');
        }
    }

    function filterFeedCard(card) {
        if (card.hasAttribute('data-clean-zhihu-filtered')) return true;
        const title = card.querySelector('.ContentItem-title');
        let hay = (title ? title.textContent : '') + ' ' + (card.textContent || '').slice(0, 500);
        for (const topic of card.querySelectorAll('a[href*="/topic/"]')) {
            hay += ' ' + (topic.textContent || '');
        }
        for (const kw of CZ_FILTER_KEYWORDS) {
            if (hay.indexOf(kw) >= 0) {
                card.setAttribute('data-clean-zhihu-filtered', kw);
                czFilterStats.hidden += 1;
                czClickDislike(card);
                card.style.setProperty('display', 'none', 'important');
                return true;
            }
        }
        return false;
    }

    function initAnswerPreview() {
        const scan = () => {
            for (const card of document.querySelectorAll('.Card.TopstoryItem')) {
                if (filterFeedCard(card)) continue;
                processAnswerCard(card);
                tagActionRowButtons(card);
            }
            fixStuckLazyImages();
        };
        let scheduled = false;
        const schedule = () => {
            if (scheduled) return;
            scheduled = true;
            setTimeout(() => {
                scheduled = false;
                scan();
            }, 120);
        };

        new MutationObserver(schedule).observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
        });
        setInterval(scan, 1000);
        scan();
    }

    // 预览层是 cloneContents 出来的节点，知乎的懒加载观察器只盯原始节点，克隆里的 img
    // 会一直停在 data:image/svg 占位 src 上（占位 SVG 自带宽高，空间还在但图不显示）。
    // 这里对视口附近仍是占位的图片，直接把 data-actualsrc 填进 src。
    function fixStuckLazyImages() {
        for (const img of document.querySelectorAll('.Card.TopstoryItem img.lazy[data-actualsrc]')) {
            const src = img.getAttribute('src') || '';
            if (!src.startsWith('data:image/svg')) continue;
            const rect = img.getBoundingClientRect();
            if (rect.bottom < -200 || rect.top > window.innerHeight + 200) continue;
            const real = img.getAttribute('data-actualsrc') || img.getAttribute('data-original');
            if (real) img.src = real;
        }
    }

    // 视频播放器（见 FEED VIDEO PLAYER 段注释）：JS 给「播放器整框」打
    // data-clean-zhihu-player 标记，由 CSS 夹 30%；play 捕获事件给同一框加
    // clean-zhihu-video-live 解除。判据不依赖任何 CSS Module 哈希：从 <video>
    // 逐级上溯，只要该祖先宽 ≥300 且高度不超过已见链高+48（容忍底部小工具条），
    // 就记为候选并继续上溯，遇到整段正文（高度暴涨）即停——实测停在包裹
    // css-bp306l 的外层流体盒上，夹它整棵子树等比收。
    // v0.3.28 修时机问题：
    // a) 卡片刚插入时 <video> 常未布局（宽 0/高 0），旧判据 vrect.width<100 直接
    //    跳过，而 MutationObserver 只看 childList——元数据随后到达、尺寸就绪时并不
    //    再触发扫描，于是永远 0 标记。现改为：上溯高度基准用链上最大值递增（不再
    //    拿 video 的 0 高比祖先），并加 loadedmetadata 捕获监听 + 2s 定时补查兜底。
    // b) 未布局的 video 本轮 best 取不到就不打标，交给下轮，天然幂等重试。
    // v0.3.29 再修一个真凶：scope + ' video' 拼出来是
    // ".RichContent-inner, .clean-zhihu-answer-preview video"——后代组合符只作用于
    // 最后一个逗号分支，等于只扫克隆预览里的视频；正文没超 500 字、不走克隆的卡
    // 一张都扫不到（用户实测 0.3.28 标记仍=0 的原因）。选择器改为逐分支写全。
    // 另加 window.__czVideoDebug() 现场探针与逐卡 try/catch，再有 0 标记可直接定位。
    // v0.3.33（探针实测横版卡 chain 暴露）：+48 高度容差会被视频下 ≤45px 的一行
    // 文案骗过，上溯一路吞到 RichContent-inner，把「整个回答」都夹 30%。播放器盒
    // 全是 DIV，文案层是 SPAN.RichText——加 tagName!=='DIV' 即断，标记停在真正
    // 的播放器壳上。探针同时输出盒尺寸/CSS 命中数/首图计算样式，定位 _1sezuny
    // 「规则在文件里、页面上 75x134」的矛盾。
    function tagVideoPlayers() {
        const scope = '.RichContent-inner, .clean-zhihu-answer-preview';
        document.querySelectorAll('.RichContent-inner video, .clean-zhihu-answer-preview video').forEach((video) => {
            try {
                if (video.closest('div[data-clean-zhihu-player]')) return;
                const rich = video.closest(scope);
                if (!rich) return;
                const vrect = video.getBoundingClientRect();
                let best = null;
                let h = vrect.height;
                let el = video.parentElement;
                while (el && el !== rich.parentElement) {
                    const r = el.getBoundingClientRect();
                    if (el.tagName !== 'DIV') break;
                    if (r.width < 300 || r.height > h + 48) break;
                    h = Math.max(h, r.height);
                    best = el;
                    el = el.parentElement;
                }
                if (best) best.setAttribute('data-clean-zhihu-player', '');
            } catch (err) {
                console.warn('[clean-zhihu] tag player failed', err);
            }
        });
        // v0.3.31 封面图通用识别：铺进打过标记的播放器框（皮肤类名两版不同，按
        // 尺寸判定；已打 cover 的小图不再复测）。
        document.querySelectorAll('div[data-clean-zhihu-player]').forEach((box) => {
            const fr = box.getBoundingClientRect();
            if (fr.width < 50) return;
            box.querySelectorAll('img').forEach((img) => {
                if (img.hasAttribute('data-clean-zhihu-cover')) return;
                const r = img.getBoundingClientRect();
                if ((r.width >= fr.width * 0.5 && r.height >= fr.height * 0.5) || img.classList.contains('_1sezuny')) {
                    img.setAttribute('data-clean-zhihu-cover', '');
                }
            });
            // v0.3.34 封面上溯：给封面 img 到盒之间所有定位祖先层打 coverwrap
            // （站方把尺寸放在这层，不撑开它 100%/100% 到不了盒尺寸）。
            box.querySelectorAll('img[data-clean-zhihu-cover]').forEach((img) => {
                let el = img.parentElement;
                while (el && el !== box) {
                    if (getComputedStyle(el).position !== 'static') {
                        el.setAttribute('data-clean-zhihu-coverwrap', '');
                    }
                    el = el.parentElement;
                }
            });
        });
    }

    // v0.3.46：实测该浏览器不支持 :has()（querySelector 抛 SyntaxError，CSS 里
    // 含 :has 的规则会被旧引擎整条丢弃）。壳/行/父级这些结构层没有语义类可用、
    // 又没有父选择器，改为运行时从搜索框向上走 DOM 打 data-clean-zhihu-nav-* 标记，
    // CSS 吃属性选择器。标记逻辑幂等（setAttribute 重复调用无副作用）；顶栏在 SPA
    // 路由切换时通常不重建，但保留 2s 补查兜底，防 React 重建头把标记抹掉。
    // 探针 __czHeaderDebug 同步重写：不再使用 :has 选择器。
    function initHeaderNavTags() {
        const pageWindow = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
        const fmt = (el) => {
            const r = el.getBoundingClientRect();
            const c = getComputedStyle(el);
            return el.tagName + '.' + (el.className + '').slice(0, 36) +
                ' x=' + Math.round(r.x) + ' w=' + Math.round(r.width) +
                ' grow=' + c.flexGrow + ' mL=' + c.marginLeft + ' mR=' + c.marginRight;
        };
        pageWindow.__czHeaderDebug = () => {
            const row = document.querySelector('[data-clean-zhihu-nav-row]');
            const group = document.querySelector('[data-clean-zhihu-nav-group]');
            const av = document.querySelector('header img.AppHeader-profileAvatar, header a.AppHeader-profileAvatar');
            const chain = [];
            for (let e = av, k = 0; e && k < 6; e = e.parentElement, k++) chain.push(fmt(e));
            return {
                version: (typeof GM_info !== 'undefined' && GM_info.script.version) || '?',
                row: row ? fmt(row) : 'UNTAGGED',
                rowKids: row ? [...row.children].map(fmt) : [],
                group: group ? fmt(group) : 'UNTAGGED',
                groupKids: group ? [...group.children].map(fmt) : [],
                avatarChain: chain
            };
        };
        const tag = () => {
            const bar = document.querySelector('div.SearchBar.TopNavigationSearchBar');
            if (!bar) return;
            const shell = bar.parentElement;
            if (!shell || shell.tagName !== 'DIV') return;
            shell.setAttribute('data-clean-zhihu-nav-shell', '');
            const row = shell.parentElement;
            if (!row || row.tagName !== 'DIV') return;
            if ([...row.children].some((c) => c.tagName === 'NAV')) {
                row.setAttribute('data-clean-zhihu-nav-row', '');
            }
            const group = row.parentElement;
            if (group) group.setAttribute('data-clean-zhihu-nav-group', '');
            document.querySelectorAll('header button').forEach((b) => {
                const t = (b.textContent || '').replace(/\s+/g, '');
                if (t.indexOf('消息') >= 0 || t.indexOf('私信') >= 0) {
                    b.setAttribute('data-clean-zhihu-nav-notify', '');
                }
            });
            const av = document.querySelector('header img.AppHeader-profileAvatar');
            if (av) {
                const wrap = (typeof av.closest === 'function' && av.closest('a')) || av.parentElement;
                if (wrap) wrap.setAttribute('data-clean-zhihu-nav-avatar', '');
            }
        };
        tag();
        setInterval(tag, 2000);
    }

    function initVideoPlayer() {
        tagVideoPlayers();
        // 现场探针 v2：首版取的是 DOM 序第一个 in-scope 视频——往往是懒加载未布局
        // 的 0x0 幽灵卡，看不到现场。改取「尺寸最大的可见视频」，附盒内 img 清单、
        // 0 尺寸计数，一次定位横版卡 covers=0 的原因。
        // 注意挂到 unsafeWindow（页面主世界），否则用户控制台看不见。
        const pageWindow = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
        pageWindow.__czVideoDebug = () => {
            const vids = [...document.querySelectorAll('video')];
            const inScope = vids.filter((v) => v.closest('.RichContent-inner, .clean-zhihu-answer-preview'));
            const sized = inScope.map((el) => ({ el, r: el.getBoundingClientRect() }));
            sized.sort((a, b) => (b.r.width * b.r.height) - (a.r.width * a.r.height));
            const top = sized[0];
            const chain = [];
            let el = top ? top.el : null;
            for (let i = 0; top && i < 14 && el; i++, el = el.parentElement) {
                const r = el.getBoundingClientRect();
                chain.push(`${el.tagName}.${(el.className + '').slice(0, 40)} ${Math.round(r.width)}x${Math.round(r.height)}${el.hasAttribute('data-clean-zhihu-player') ? ' <<TAGGED' : ''}`);
            }
            const box = top ? top.el.closest('div[data-clean-zhihu-player]') : null;
            const imgRoot = box || (top && top.el.parentElement ? top.el.parentElement.parentElement : null);
            const imgs = imgRoot ? [...imgRoot.querySelectorAll('img')].slice(0, 12).map((im) => {
                const r = im.getBoundingClientRect();
                return `${(im.className + '').slice(0, 30)} ${Math.round(r.width)}x${Math.round(r.height)}${im.hasAttribute('data-clean-zhihu-cover') ? ' <<COVER' : ''}`;
            }) : [];
            const laidOut = sized.filter((x) => x.r.width > 50).length;
            return {
                version: (typeof GM_info !== 'undefined' && GM_info.script.version) || '?',
                videos: vids.length,
                inScope: inScope.length,
                laidOut,
                ghost: sized.length - laidOut,
                tagged: document.querySelectorAll('[data-clean-zhihu-player]').length,
                covers: document.querySelectorAll('[data-clean-zhihu-cover]').length,
                big: top ? `${Math.round(top.r.width)}x${Math.round(top.r.height)}` : 'none',
                boxFound: !!box,
                boxRect: box ? `${Math.round(box.getBoundingClientRect().width)}x${Math.round(box.getBoundingClientRect().height)}` : 'none',
                coverMatch: document.querySelectorAll('div[data-clean-zhihu-player] img._1sezuny, div[data-clean-zhihu-player] img[data-clean-zhihu-cover]').length,
                imgCss: (() => {
                    const im = imgRoot ? imgRoot.querySelector('img._1sezuny, img[data-clean-zhihu-cover]') : null;
                    if (!im) return null;
                    const cs = getComputedStyle(im);
                    return { cls: (im.className + '').slice(0, 30), w: cs.width, h: cs.height, of: cs.objectFit, pos: cs.position, inline: (im.getAttribute('style') + '').slice(0, 160) };
                })(),
                chain,
                imgs
            };
        };
        let tagTimer = 0;
        const scheduleTag = () => {
            clearTimeout(tagTimer);
            tagTimer = setTimeout(tagVideoPlayers, 300);
        };
        const observer = new MutationObserver(scheduleTag);
        observer.observe(document.body, { childList: true, subtree: true });
        // 元数据到达=尺寸就绪，立刻补扫一次；另加 2s 定时兜底（防观察器漏拍）。
        document.addEventListener('loadedmetadata', scheduleTag, true);
        setInterval(tagVideoPlayers, 2000);
        document.addEventListener('play', (event) => {
            const video = event.target;
            if (!video || video.tagName !== 'VIDEO') return;
            const box = video.closest('div[data-clean-zhihu-player]');
            if (box) box.classList.add('clean-zhihu-video-live');
        }, true);
    }

    // v0.3.53（需求：浏览器标签页标题去掉私信数/消息数前缀）：知乎会把
    // "(99+ 封私信 / 1 条消息) " 前缀写进 document.title。这里剥掉以「封私信/
    // 条消息」计数的圆括号前缀；title 一变就重跑（MutationObserver 监听 head），
    // 另加 1s 兜底。写回前比较新旧值，自己写的那次变更不会造成循环。
    function initTitleClean() {
        const strip = () => {
            const t = document.title;
            const c = t.replace(/^\((?:\d+\+? 封私信(?: \/ \d+\+? 条消息)?|\d+\+? 条消息(?: \/ \d+\+? 封私信)?)\)\s*/, '');
            if (c !== t) document.title = c;
        };
        const attach = () => {
            if (document.head && !attach.done) {
                attach.done = true;
                new MutationObserver(strip).observe(document.head, {
                    childList: true, subtree: true, characterData: true
                });
            }
        };
        strip();
        attach();
        setInterval(() => { strip(); attach(); }, 1000);
    }

    initTitleClean();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            applyTheme();
            initAvatarShortcut();
            initAnswerPreview();
            initVideoPlayer();
            initHeaderNavTags();
        }, { once: true });
    } else {
        applyTheme();
        initAvatarShortcut();
        initAnswerPreview();
        initVideoPlayer();
        initHeaderNavTags();
    }
})();
