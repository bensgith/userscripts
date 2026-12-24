// ==UserScript==
// @name         Clean ZhiHu
// @namespace    https://github.com/bensgith/userscripts
// @version      0.1.0
// @description  Remove annoying side bars, ads, etc. and apply dark theme on ZhiHu.
// @author       Benjamin L.
// @match        https://www.zhihu.com/*
// @match        https://zhuanlan.zhihu.com/*
// @icon         https://static.zhihu.com/heifetz/favicon.ico
// @grant        GM_addStyle
// @run-at       document-idle
// ==/UserScript==

(function() {
    'use strict';

    // zhihu.com
    if (location.host === "www.zhihu.com" || location.host === "zhuanlan.zhihu.com") {
        GM_addStyle(`
            html {
                --MapLink: var(--flag-light, #6eaaff) var(--flag-dark, #5271b0); /* 展开全文、展开阅读全文 */
                --MapInfo: var(--flag-light, #3a88f5) var(--flag-dark, #558eff); /* 赞同 */
            }

            /* HIDDEN ELEMENTS */
            .css-1qyytj7, /* right side column */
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

            /* MAIN PAGE */
            a {
                color: #D4D4D4 !important;
            }
            body,
            .AppHeader,
            .Card,
            .ContentItem-actions {
                background-color: #1E1E1E;
            }
            .Card {
                color: #D4D4D4;
            }
            .Topstory-tabs {
                border-bottom: 1px solid #ccc;
            }
            .Topstory-mainColumnCard .Card:not(.Topstory-tabCard) {
                border-bottom: 1px solid #333;
            }

            /* QUESTION PAGE */
            .QuestionHeader,
            .QuestionHeader .QuestionHeader-title,
            .NumberBoard-itemValue,
            .CommentContent,
            .css-r4op92 /* comment section title */ {
                color: #D4D4D4;
            }
            .QuestionHeader,
            .QuestionHeader .QuestionHeader-footer {
                background-color: #1E1E1E;
            }
            .QuestionMainAction {
                border-radius: 10px;
                background-color: #292929;
            }
            .AuthorInfo {
                max-width: unset;
            }
            .List-header {
                border-bottom: 1px solid #ccc;
            }
            .List-item+.List-item:after {
                border-bottom: 1px solid #333;
            }
            .css-1yl6ec1 code {
                background-color: #333;
            }
            /* subscription card in post */
            .css-34mzkj {
                background-color: #292929;
            }
            .css-573q3,
            .css-oir6xv {
                color: #fff;
            }

            /* PROFILE PAGE */
            .ProfileHeader-wrapper {
                background-color: #1e1e1e;
            }
            .ProfileHeader-detail {
                color: #fff;
            }
            /* search */
            .css-3f82om {
                background-image: none;
            }
            .css-zduc1z {
                background-color: #1e1e1e;
            }

            /* SEARCH PAGE */
            .SearchTabs {
                background-color: #1e1e1e !important;
            }
            .css-5ug749 {
                background-color: #292929;
            }

            /* ALL PAGES */
            /* comment area */
            .css-14zbeoe,
            .css-u76jt1 {
                border: 1px solid #333;
            }
            .FeeConsultCard,
            .css-1yl6ec1 .LinkCard.new,
            .css-1yl6ec1 .LinkCard.new:hover,
            .GoodsRecommendCard {
                background-color: #333;
            }
            .FeeConsultCard>div:first-of-type>div:first-child,
            .css-1yl6ec1 .LinkCard.new .LinkCard-title,
            .GoodsRecommendCard .CPSCommonCard-title {
                color: #fff;
            }
            /* reply box */
            .css-1e7fksk,
            .css-70t8h2,
            .css-kt4t4n {
                background-color: #1e1e1e;
            }

            /* ZHUANLAN */
            .ColumnPageHeader {
                background-color: #292929;
            }
            .Post-Row-Content .Post-Row-Content-left {
                width: 100%;
                background-color: #1e1e1e;
                color: #fff;
            }
            /* code block */
            body code,
            .css-1mev9j9 pre,
            .css-16ztsy4 pre,
            .css-l1ylws pre {
                background: #333 !important;
                color: #fff;
            }
            /* sticky title */
            .css-pztcyw {
                color: #fff;
            }
            /* article background */
            .css-yq5nsh {
                background-color: #333;
                color: #fff;
            }
        `);

        let cssForWideScreen =`
            .Topstory-container,
            .Topstory-container .Topstory-mainColumn,
            .Question-main,
            .Question-main .Question-mainColumn,
            .Profile-main,
            .Profile-mainColumn {
                padding: 0px;
                width: 1200px;
            }
        `

        let cssForPortraitScreen =`
            .Topstory-container,
            .Topstory-container .Topstory-mainColumn,
            .Question-main,
            .Question-main .Question-mainColumn,
            .Profile-main,
            .Profile-mainColumn {
                padding: 0px;
                width: 100%;
            }
        `

        adjustWidthByWindowSize(cssForWideScreen, cssForPortraitScreen);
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
