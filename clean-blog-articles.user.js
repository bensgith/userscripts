// ==UserScript==
// @name         Clean Blog Articles
// @namespace    https://github.com/bensgith/userscripts
// @version      0.4.0
// @description  Remove annoying side bars, comment blocks, ads, etc.
// @author       Benjamin L.
// @match        https://blog.csdn.net/*
// @match        https://www.cnblogs.com/*
// @match        https://www.reddit.com/*
// @match        https://juejin.cn/*
// @match        https://www.baeldung.com/*
// @match        https://*.medium.com/*
// @match        https://stackoverflow.com/*
// @icon         https://g.csdnimg.cn/static/logo/favicon32.ico
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';
    // csdn.net
    if (location.host === "blog.csdn.net") {
        GM_addStyle(`
            .passport-login-container,
            .passport-login-tip-container,
            .more-toolbar,
            .recommend-box,
            .csdn-side-toolbar,
            .blog_container_aside,
            #csdn-toolbar .toolbar-menus,
            #csdn-toolbar .toolbar-container .toolbar-container-right,
            #rightAside {
                display: none;
            }
            body,
            #csdn-toolbar .toolbar-container {
                min-width: auto;
            }
            #csdn-toolbar .toolbar-inside.exp3 .toolbar-container-middle .toolbar-search {
                max-width: none;
            }
            main,
            .container {
                width: 100% !important;
                margin-right: unset !important;
            }
        `);

        function enableCopy(callback, delay) {
            setTimeout(callback, delay)
        }

        enableCopy(() => {
            // 修改复制按钮
            document.querySelectorAll('.hljs-button').forEach((e) => {
                e.setAttribute('data-title', '点击复制')
                e.classList.remove('signin')
                e.removeAttribute('onclick')
                e.addEventListener('click', () => {
                    e.setAttribute('data-title', ' ')
                    navigator.clipboard.writeText(e.parentNode.innerText)
                    e.setAttribute('data-title', '复制成功')
                    setTimeout(() => e.setAttribute('data-title', '点击复制'), 1200)
                })
            })

            // 复制功能
            document.querySelector('.blog-content-box').addEventListener(
                'copy',
                (e) => {
                    e.stopPropagation()
                    e.preventDefault()
                    navigator.clipboard.writeText(window.getSelection().toString())
                },
                true
            )
            document.addEventListener(
                'keydown',
                (e) => {
                    if (e.ctrlKey && e.keyCode == 67) { // Ctrl+C
                        e.stopPropagation()
                        e.preventDefault()
                        navigator.clipboard.writeText(window.getSelection().toString())
                    }
                },
                true
            )
            document.oncopy = null
            window.oncopy = null
        }, 500)
    }

    // cnblogs.com
    if (location.host === "www.cnblogs.com") {
        GM_addStyle(`
            #leftcontent,
            #sideBar,
            #comment_form,
            #div_digg {
                display: none;
            }
            #home {
                width: fit-content;
            }
            #main {
                margin: auto 10px;
            }
            #mainContent {
                flex: 0 1 100%;
                max-width: 100%;
                margin: auto 0px;
            }
            #mainContent .forFlow {
                margin: 0px;
            }
            #centercontent {
                padding: 0px;
            }
        `);

        let cssForWideScreen =`
            #main {
                width: 1200px;
            }`;

        let cssForPortraitScreen =`
            #home {
                min-width: unset;
            }
            #main {
                min-width: fit-content;
            }`;

        adjustWidthByWindowSize(cssForWideScreen, cssForPortraitScreen);
    }

    // reddit.com
    if (location.host === "www.reddit.com") {
        GM_addStyle(`
            .promotedlink,
            #right-sidebar-container {
                display: none;
            }
            .main-container {
                grid-template-columns: 1fr !important;
            }
        `);
    }

    // juejin.cn
    if (location.host === "juejin.cn") {
        GM_addStyle(`
            #sidebar-container,
            .article-suspended-panel,
            .comment-box-common,
            .recommended-area,
            .bottom-login-guide {
                display: none;
            }
            .main-area {
                width: auto !important;
                margin: 20px;
            }

            .container.main-container {
                width: auto !important;
                max-width: 100% !important;
            }
            .column-view {
                padding-bottom: 0rem !important;
            }
        `);
    }

    // baeldung.com
    if (location.host === "www.baeldung.com") {
        GM_addStyle(`
            .aelzmn, /* ad blocker box */
            .sidebar,
            .topAdContainer,
            .before-post-widgets,
            .after-post-widgets,
            #footer,
            #fs-sticky-footer {
                display: none !important;
            }
            #main {
                width: 100% !important;
            }
        `);
    }

    // medium.com
    if (location.host.endsWith("medium.com")) {
        GM_addStyle(`
            .uk, /* member promotion bar */
            .st /* member promotion bar */
            {
                display: none;
            }

            body svg path, /* small icons */
            .kk svg path, /* small icons */
            .aw path, /* logo */
            .bc path /* search box arrow */
            {
                fill: #fff;
            }

            .c, /* artical */
            .bw, /* more recommendation section */
            .dx /* tags */
            {
                background-color: #212121;
            }
            .bk {
                color: #f3f3f3; /* artical font */
            }

            .bb, .pr, /* code block */
            .cx /* inline code */
            {
                background-color: #303030;
            }
            .ph {
                border: 1px solid #676767; /* code block */
            }
            .hljs-deletion {
                background-color: unset; /* code block font */
            }
            div[role='separator'] .nh {
                background-color: #fff; /* separator */
            }
            textarea,
            #searchResults, /* search box */
            .on::after /* search box triangle */
            {
                background-color: #303030;
                color: #fff;
            }
            /* cancel,respond button */
            .wh:hover {
                color: black;
                background-color: #fff;
            }
        `);

        let cssForWideScreen =`
            .ez {
                max-width: 1200px;
            }`;

        let cssForPortraitScreen =`
            .ez {
                max-width: 100%;
            }`;

        adjustWidthByWindowSize(cssForWideScreen, cssForPortraitScreen);
    }

    // stackoverflow.com
    if (location.host === "stackoverflow.com") {
        GM_addStyle(`
            #left-sidebar,
            #footer {
                display: none;
            }
            #content {
                width: 100%;
            }
        `);
    }

    ///////////////////////////////////////////////////////////
    // Helper functions
    ////////////////////////////////////////////////////////////
    function adjustWidthByWindowSize(cssForWideScreen, cssForPortraitScreen) {
        if (window.innerWidth >= 1400) { // with same widnow size, innerWidth has different values in Edage and Chrome
            GM_addStyle(cssForWideScreen);
        } else {
            GM_addStyle(cssForPortraitScreen);
        }
    }
})();