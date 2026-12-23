// ==UserScript==
// @name         X Following Insights
// @namespace    https://github.com/bensgith/userscripts
// @version      0.3.0
// @description  在 X 的 Following 列表里用颜色标出未回关和无蓝V的账号，显示首次互关 / 首次关注时间与过去 24 小时取关人数，并支持本地 JSON / WebDAV 备份恢复。
// @author       Benjamin L
// @match        https://x.com/*
// @match        https://twitter.com/*
// @icon         https://abs.twimg.com/favicons/twitter.3.ico
// @run-at       document-start
// @grant        unsafeWindow
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// @connect      *
// ==/UserScript==

(function () {
    'use strict';

    const STORAGE_KEY = 'xFollowingInsights.firstSeen.v1';
    const FOLLOW_STORAGE_KEY = 'xFollowingInsights.firstFollowed.v1';
    const UNFOLLOW_STORAGE_KEY = 'xFollowingInsights.unfollowed.v1';
    const SUMMARY_STORAGE_KEY = 'xFollowingInsights.markedAccounts.v1';
    const DAV_CONFIG_KEY = 'xFollowingInsights.webdav.v1';
    const BACKUP_APP = 'x-following-insights';
    const BACKUP_SCHEMA = 4;
    const DAV_FILENAME = 'x-following-insights-backup.json';
    const DAY = 24 * 60 * 60 * 1000;
    const ROUTE_POLL_MS = 1000;
    const SUMMARY_SAVE_DELAY = 300;

    // Paths that look like /<handle> but are X navigation routes, not profiles.
    const RESERVED_HANDLES = new Set([
        'about', 'bookmarks', 'communities', 'compose', 'download', 'explore',
        'followers', 'following', 'help', 'home', 'i', 'intent', 'jobs',
        'language', 'lists', 'login', 'logout', 'messages', 'notifications',
        'premium', 'privacy', 'search', 'settings', 'share', 'signup', 'tos',
        'verified', 'grok', 'account'
    ]);

    const CSS = `
        .xfi-summary {
            margin: 10px 12px;
            box-sizing: border-box;
            width: calc(100% - 24px);
            max-width: 600px;
            min-width: 0;
            padding: 12px 14px;
            border: 1px solid rgba(29, 155, 240, 0.35);
            border-radius: 14px;
            background: rgba(29, 155, 240, 0.09);
            color: inherit;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
            font-size: 13px;
            line-height: 1.45;
            overflow-wrap: anywhere;
        }
        .xfi-summary-head {
            display: flex;
            flex-wrap: wrap;
            align-items: baseline;
            justify-content: space-between;
            gap: 4px 12px;
        }
        .xfi-summary-title {
            font-size: 14px;
            font-weight: 700;
        }
        .xfi-summary-count {
            opacity: 0.86;
            font-size: 12px;
        }
        .xfi-summary-unfollows {
            margin-top: 7px;
            color: #1d9bf0;
            font-size: 13px;
            font-weight: 600;
        }
        .xfi-summary-unfollows.xfi-summary-unfollows-active {
            color: #f4212e;
        }
        .xfi-summary-note {
            margin-top: 8px;
            opacity: 0.78;
            font-size: 12px;
        }
        .xfi-summary-debug {
            margin-top: 7px;
            padding-top: 6px;
            border-top: 1px dashed rgba(127, 127, 127, 0.35);
            opacity: 0.82;
            font-size: 11px;
            line-height: 1.5;
            word-break: break-word;
        }
        .xfi-meta {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 5px;
            max-width: 100%;
            margin-top: 6px;
            line-height: 1.2;
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
            font-size: 12px;
        }
        .xfi-meta-inline {
            display: inline-flex;
            position: absolute !important;
            left: 100% !important;
            top: 50% !important;
            transform: translateY(-50%);
            margin: 0 0 0 5px !important;
            white-space: nowrap;
        }
        /* 未回关账号没有 Follows you 徽标可作锚点，直接用账号 ID 作锚点，
           让时间像互关徽标后面的时间一样贴在同一行右侧、垂直居中。 */
        .xfi-handle-anchor {
            display: inline-block !important;
            position: relative !important;
            overflow: visible !important;
            max-width: none !important;
            flex-shrink: 0 !important;
            align-self: flex-start !important;
        }
        /* 旧版插在 User-Name 后面的兜底排版；仅在找不到账号 ID 锚点时使用。 */
        .xfi-meta-after-name {
            align-self: center;
            margin: 0 0 0 10px;
        }
        .xfi-indicator-anchor {
            position: relative !important;
            overflow: visible !important;
            max-width: none !important;
            flex-shrink: 0 !important;
        }
        .xfi-meta[hidden] {
            display: none;
        }
        .xfi-pill {
            display: inline-flex;
            align-items: center;
            padding: 2px 7px;
            border-radius: 999px;
            font-size: 12px;
            font-weight: 600;
            line-height: 1.35;
            white-space: nowrap;
        }
        .xfi-pill-time {
            padding: 0;
            border-radius: 0;
            background: transparent;
            color: #1d9bf0;
            font-weight: 500;
        }
        .xfi-no-mutual {
            background-color: rgba(244, 33, 46, 0.1) !important;
            box-shadow: inset 3px 0 0 #f4212e !important;
        }
        .xfi-no-blue {
            background-color: rgba(245, 165, 36, 0.1) !important;
            box-shadow: inset 3px 0 0 #f5a524 !important;
        }
        .xfi-no-mutual.xfi-no-blue {
            background: linear-gradient(90deg, rgba(244, 33, 46, 0.12), rgba(245, 165, 36, 0.12)) !important;
            box-shadow: inset 3px 0 0 #f4212e, inset 6px 0 0 #f5a524 !important;
        }
        .xfi-summary-tools {
            display: flex;
            justify-content: flex-end;
            margin-top: 8px;
        }
        .xfi-summary-backup {
            padding: 4px 11px;
            border: 1px solid rgba(29, 155, 240, 0.45);
            border-radius: 999px;
            background: transparent;
            color: #1d9bf0;
            font-family: inherit;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
        }
        .xfi-summary-backup:hover {
            background: rgba(29, 155, 240, 0.12);
        }
        .xfi-backup-overlay {
            position: fixed;
            inset: 0;
            z-index: 2147483000;
            display: flex;
            align-items: center;
            justify-content: center;
            box-sizing: border-box;
            padding: 20px;
            background: rgba(0, 0, 0, 0.62);
        }
        .xfi-backup-dialog {
            box-sizing: border-box;
            width: min(540px, 100%);
            max-height: calc(100vh - 40px);
            overflow: auto;
            padding: 18px;
            border: 1px solid #2f3a45;
            border-radius: 16px;
            background: #15202b;
            color: #eff3f4;
            box-shadow: 0 12px 48px rgba(0, 0, 0, 0.65);
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
            font-size: 13px;
            line-height: 1.5;
            text-align: left;
        }
        .xfi-backup-head {
            display: flex;
            align-items: flex-start;
            justify-content: space-between;
            gap: 12px;
        }
        .xfi-backup-title {
            font-size: 18px;
            font-weight: 700;
        }
        .xfi-backup-sub {
            margin-top: 3px;
            color: #8b98a5;
            font-size: 12px;
        }
        .xfi-backup-close {
            padding: 0 6px;
            border: 0;
            background: transparent;
            color: #8b98a5;
            font-size: 24px;
            line-height: 1;
            cursor: pointer;
        }
        .xfi-backup-section {
            margin-top: 15px;
            padding-top: 13px;
            border-top: 1px solid #2f3a45;
        }
        .xfi-backup-section h3 {
            margin: 0 0 5px;
            font-size: 14px;
        }
        .xfi-backup-desc,
        .xfi-backup-hint {
            margin: 0 0 9px;
            color: #b6c2cf;
            font-size: 12px;
            line-height: 1.6;
        }
        .xfi-backup-hint {
            margin-top: 8px;
            color: #8b98a5;
            font-size: 11px;
        }
        .xfi-backup-row {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
        }
        .xfi-backup-btn {
            padding: 6px 12px;
            border: 1px solid #536471;
            border-radius: 999px;
            background: #1f2f3d;
            color: #eff3f4;
            font-family: inherit;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
        }
        .xfi-backup-btn:hover {
            background: #293d4f;
        }
        .xfi-backup-btn-primary {
            border-color: #1d9bf0;
            background: #1d9bf0;
            color: #ffffff;
        }
        .xfi-backup-btn:disabled {
            opacity: 0.55;
            cursor: wait;
        }
        .xfi-backup-field {
            display: block;
            margin-top: 9px;
            color: #b6c2cf;
            font-size: 12px;
        }
        .xfi-backup-field input {
            display: block;
            box-sizing: border-box;
            width: 100%;
            margin-top: 4px;
            padding: 8px 10px;
            border: 1px solid #3d4c5c;
            border-radius: 8px;
            background: #0f171f;
            color: #eff3f4;
            font-family: inherit;
            font-size: 13px;
        }
        .xfi-backup-status {
            min-height: 18px;
            margin-top: 12px;
            color: #b6c2cf;
            font-size: 12px;
            white-space: pre-wrap;
            word-break: break-word;
        }
        .xfi-backup-status[data-kind="ok"] {
            color: #6fd38b;
        }
        .xfi-backup-status[data-kind="error"] {
            color: #ff7a7a;
        }
        .xfi-backup-status[data-kind="busy"] {
            color: #8ecdf7;
        }
    `;

    const pageWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
    const state = {
        usersById: new Map(),
        usersByHandle: new Map(),
        summaryAccounts: new Map(),
        summaryScope: '',
        summarySaveTimer: null,
        records: loadRecords(),
        followRecords: loadFollowRecords(),
        unfollowRecords: loadUnfollowRecords(),
        lastPath: location.pathname,
        lastDay: new Date().toDateString(),
        scanTimer: null,
        booted: false,
        lastScan: null
    };

    function addStyle(css) {
        try {
            if (typeof GM_addStyle === 'function') {
                GM_addStyle(css);
                return;
            }
        } catch (e) {}
        const host = document.head || document.documentElement;
        if (host) {
            const style = document.createElement('style');
            style.textContent = css;
            host.appendChild(style);
        }
    }

    function storageGet(key, fallback) {
        try {
            if (typeof GM_getValue === 'function') return GM_getValue(key, fallback);
            const raw = window.localStorage.getItem(key);
            return raw === null ? fallback : JSON.parse(raw);
        } catch (e) {
            return fallback;
        }
    }

    function storageSet(key, value) {
        try {
            if (typeof GM_setValue === 'function') {
                GM_setValue(key, value);
            } else {
                window.localStorage.setItem(key, JSON.stringify(value));
            }
        } catch (e) {}
    }

    function sanitizeRecordMap(raw) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
        const clean = {};
        Object.keys(raw).forEach(function (key) {
            if (key === '__proto__' || key === 'constructor' || key === 'prototype') return;
            if (typeof raw[key] === 'number' && isFinite(raw[key]) && raw[key] > 0) {
                clean[key] = raw[key];
            }
        });
        return clean;
    }

    function loadRecords() {
        return sanitizeRecordMap(storageGet(STORAGE_KEY, {}));
    }

    function saveRecords(records) {
        storageSet(STORAGE_KEY, records);
    }

    function loadFollowRecords() {
        return sanitizeRecordMap(storageGet(FOLLOW_STORAGE_KEY, {}));
    }

    function saveFollowRecords(records) {
        storageSet(FOLLOW_STORAGE_KEY, records);
    }

    function loadUnfollowRecords() {
        return sanitizeRecordMap(storageGet(UNFOLLOW_STORAGE_KEY, {}));
    }

    function saveUnfollowRecords(records) {
        storageSet(UNFOLLOW_STORAGE_KEY, records);
    }

    function sanitizeSummaryBucket(raw) {
        const clean = {};
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
        Object.keys(raw).forEach(function (rawHandle) {
            if (rawHandle === '__proto__' || rawHandle === 'constructor' || rawHandle === 'prototype') return;
            const handle = String(rawHandle || '').toLowerCase();
            const entry = raw[rawHandle];
            if (!handle || !entry || typeof entry !== 'object' || Array.isArray(entry)) return;
            const item = {};
            if (typeof entry.userId === 'string' || typeof entry.userId === 'number') {
                item.userId = String(entry.userId);
            }
            if (typeof entry.followedBy === 'boolean') item.followedBy = entry.followedBy;
            if (typeof entry.isBlue === 'boolean') item.isBlue = entry.isBlue;
            if (item.followedBy === undefined && item.isBlue === undefined) return;
            clean[handle] = item;
        });
        return clean;
    }

    function sanitizeSummaryScopes(raw) {
        const clean = {};
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return clean;
        Object.keys(raw).forEach(function (scope) {
            if (scope === '__proto__' || scope === 'constructor' || scope === 'prototype' || !scope) return;
            const bucket = sanitizeSummaryBucket(raw[scope]);
            if (Object.keys(bucket).length) clean[scope] = bucket;
        });
        return clean;
    }

    function loadSummaryAccounts(scope) {
        const all = storageGet(SUMMARY_STORAGE_KEY, {});
        const map = new Map();
        if (!scope || !all || typeof all !== 'object' || Array.isArray(all)) return map;
        const bucket = Object.prototype.hasOwnProperty.call(all, scope) ? all[scope] : null;
        const clean = sanitizeSummaryBucket(bucket);
        Object.keys(clean).forEach(function (handle) {
            const entry = clean[handle];
            map.set(handle, {
                userId: entry.userId || '',
                followedBy: entry.followedBy,
                isBlue: entry.isBlue
            });
        });
        return map;
    }

    function persistSummaryAccounts() {
        if (!state.summaryScope) return;
        const raw = storageGet(SUMMARY_STORAGE_KEY, {});
        const all = raw && typeof raw === 'object' && !Array.isArray(raw) ? Object.assign({}, raw) : {};
        if (state.summaryAccounts.size === 0) {
            delete all[state.summaryScope];
        } else {
            const bucket = {};
            state.summaryAccounts.forEach(function (item, handle) {
                const entry = {};
                if (item.userId) entry.userId = String(item.userId);
                if (typeof item.followedBy === 'boolean') entry.followedBy = item.followedBy;
                if (typeof item.isBlue === 'boolean') entry.isBlue = item.isBlue;
                bucket[handle] = entry;
            });
            all[state.summaryScope] = bucket;
        }
        storageSet(SUMMARY_STORAGE_KEY, all);
    }

    function flushSummarySave() {
        if (state.summarySaveTimer !== null) {
            clearTimeout(state.summarySaveTimer);
            state.summarySaveTimer = null;
        }
        persistSummaryAccounts();
    }

    function scheduleSummarySave() {
        if (state.summarySaveTimer !== null) return;
        state.summarySaveTimer = setTimeout(function () {
            state.summarySaveTimer = null;
            persistSummaryAccounts();
        }, SUMMARY_SAVE_DELAY);
    }

    // Keep the browser-local account cache aligned with the signed-in viewer
    // when the scope becomes available or changes (for example after login).
    function syncSummaryScope() {
        const scope = getViewerScope();
        if (!scope || scope === state.summaryScope) return;
        if (state.summaryScope) flushSummarySave();
        state.summaryScope = scope;
        state.summaryAccounts = loadSummaryAccounts(scope);
    }

    function getDavConfig() {
        const raw = storageGet(DAV_CONFIG_KEY, {});
        return {
            url: raw && typeof raw.url === 'string' ? raw.url : '',
            username: raw && typeof raw.username === 'string' ? raw.username : '',
            password: raw && typeof raw.password === 'string' ? raw.password : ''
        };
    }

    function saveDavConfig(config) {
        storageSet(DAV_CONFIG_KEY, config);
    }

    function countMarkedAccounts(scopes) {
        let total = 0;
        Object.keys(scopes || {}).forEach(function (scope) {
            total += Object.keys(scopes[scope] || {}).length;
        });
        return total;
    }

    function collectMarkedAccountsForBackup() {
        flushSummarySave();
        return sanitizeSummaryScopes(storageGet(SUMMARY_STORAGE_KEY, {}));
    }

    function backupDataLabel(recordCount, followCount, markedCount, unfollowCount) {
        const parts = [];
        if (recordCount) parts.push(recordCount + ' 条首次互关时间');
        if (followCount) parts.push(followCount + ' 条首次关注时间');
        if (markedCount) parts.push(markedCount + ' 个已标记账号');
        if (unfollowCount) parts.push(unfollowCount + ' 条取关记录');
        return parts.length ? parts.join('、') : '0 条首次互关时间、0 条首次关注时间、0 个已标记账号、0 条取关记录';
    }

    function buildBackupObject() {
        const markedAccounts = collectMarkedAccountsForBackup();
        return {
            app: BACKUP_APP,
            schema: BACKUP_SCHEMA,
            exportedAt: new Date().toISOString(),
            recordCount: Object.keys(state.records).length,
            records: state.records,
            followRecordCount: Object.keys(state.followRecords).length,
            followRecords: state.followRecords,
            markedAccountCount: countMarkedAccounts(markedAccounts),
            markedAccounts: markedAccounts,
            unfollowRecordCount: Object.keys(state.unfollowRecords).length,
            unfollowRecords: state.unfollowRecords
        };
    }

    function serializeBackup() {
        return JSON.stringify(buildBackupObject(), null, 2);
    }

    function parseBackupText(text) {
        let data;
        try {
            data = JSON.parse(String(text).replace(/^\uFEFF/, ''));
        } catch (error) {
            throw new Error('文件不是有效的 JSON');
        }
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
            throw new Error('备份文件格式不正确');
        }
        let recordSource;
        let followSource;
        let markedSource;
        let unfollowSource;
        if (data.app === BACKUP_APP) {
            if (data.schema !== undefined && Number(data.schema) > BACKUP_SCHEMA) {
                throw new Error('这个备份来自更新版本的脚本，请先更新脚本再导入');
            }
            recordSource = data.records;
            followSource = data.followRecords;
            markedSource = data.markedAccounts;
            unfollowSource = data.unfollowRecords;
        } else if (data.app !== undefined || data.schema !== undefined
            || data.exportedAt !== undefined || data.records !== undefined
            || data.followRecords !== undefined
            || data.markedAccounts !== undefined
            || data.unfollowRecords !== undefined) {
            throw new Error('这不是 X Following Insights 的备份文件');
        } else {
            recordSource = data;
        }
        const records = sanitizeRecordMap(recordSource);
        const followRecords = sanitizeRecordMap(followSource);
        const markedAccounts = sanitizeSummaryScopes(markedSource);
        const unfollowRecords = sanitizeRecordMap(unfollowSource);
        if (!Object.keys(records).length && !Object.keys(followRecords).length
            && !Object.keys(markedAccounts).length && !Object.keys(unfollowRecords).length) {
            throw new Error('备份里没有可导入的首次互关时间、首次关注时间、已标记账号或取关记录');
        }
        return {
            records: records,
            followRecords: followRecords,
            markedAccounts: markedAccounts,
            unfollowRecords: unfollowRecords
        };
    }

    function mergeRecordMap(target, importedRecords) {
        const stats = { total: 0, added: 0, earlier: 0, unchanged: 0 };
        Object.keys(importedRecords).forEach(function (key) {
            stats.total++;
            if (!Object.prototype.hasOwnProperty.call(target, key)) {
                target[key] = importedRecords[key];
                stats.added++;
            } else if (importedRecords[key] < target[key]) {
                target[key] = importedRecords[key];
                stats.earlier++;
            } else {
                stats.unchanged++;
            }
        });
        return stats;
    }

    // 取关记录记录的是最近一次发现取关的时间，恢复时只接受比本地更新的记录。
    function mergeUnfollowRecordMap(target, importedRecords) {
        const stats = { total: 0, added: 0, newer: 0, unchanged: 0 };
        Object.keys(importedRecords).forEach(function (key) {
            stats.total++;
            if (!Object.prototype.hasOwnProperty.call(target, key)) {
                target[key] = importedRecords[key];
                stats.added++;
            } else if (importedRecords[key] > target[key]) {
                target[key] = importedRecords[key];
                stats.newer++;
            } else {
                stats.unchanged++;
            }
        });
        return stats;
    }

    function mergeSummaryAccounts(importedScopes) {
        const stats = { total: 0, added: 0, kept: 0 };
        if (!importedScopes || typeof importedScopes !== 'object' || Array.isArray(importedScopes)) return stats;
        const scopeNames = Object.keys(importedScopes);
        if (!scopeNames.length) return stats;
        flushSummarySave();
        const all = sanitizeSummaryScopes(storageGet(SUMMARY_STORAGE_KEY, {}));
        scopeNames.forEach(function (scope) {
            const bucket = sanitizeSummaryBucket(importedScopes[scope]);
            if (!Object.keys(bucket).length) return;
            if (!Object.prototype.hasOwnProperty.call(all, scope)) all[scope] = {};
            Object.keys(bucket).forEach(function (handle) {
                stats.total++;
                if (Object.prototype.hasOwnProperty.call(all[scope], handle)) {
                    stats.kept++;
                    return;
                }
                all[scope][handle] = bucket[handle];
                stats.added++;
            });
        });
        if (stats.added) {
            storageSet(SUMMARY_STORAGE_KEY, all);
            if (state.summaryScope) state.summaryAccounts = loadSummaryAccounts(state.summaryScope);
            updateSummaryCounts();
        }
        return stats;
    }

    function backupFileName() {
        const date = new Date(Date.now());
        function pad(value) {
            return String(value).padStart(2, '0');
        }
        const stamp = date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
            + '_' + pad(date.getHours()) + '-' + pad(date.getMinutes()) + '-' + pad(date.getSeconds());
        return 'x-following-insights-backup-' + stamp + '.json';
    }

    function setBackupStatus(message, kind) {
        const status = document.querySelector('.xfi-backup-status');
        if (!status) return;
        status.textContent = message;
        status.dataset.kind = kind || '';
    }

    function updateBackupDialogCount() {
        const count = document.querySelector('.xfi-backup-count');
        if (!count) return;
        const markedCount = countMarkedAccounts(collectMarkedAccountsForBackup());
        count.textContent = '当前本地：首次互关时间 ' + Object.keys(state.records).length
            + ' 条 · 首次关注时间 ' + Object.keys(state.followRecords).length
            + ' 条 · 已标记账号 ' + markedCount + ' 个 · 取关记录 '
            + Object.keys(state.unfollowRecords).length + ' 条（所有 X 账号）';
    }

    function exportBackupToFile() {
        try {
            const blob = new Blob([serializeBackup()], { type: 'application/json;charset=utf-8' });
            const objectUrl = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = objectUrl;
            link.download = backupFileName();
            link.style.display = 'none';
            (document.body || document.documentElement).appendChild(link);
            link.click();
            link.remove();
            setTimeout(function () {
                try { URL.revokeObjectURL(objectUrl); } catch (error) {}
            }, 1000);
            const markedCount = countMarkedAccounts(collectMarkedAccountsForBackup());
            setBackupStatus('已导出 ' + backupDataLabel(
                Object.keys(state.records).length,
                Object.keys(state.followRecords).length,
                markedCount,
                Object.keys(state.unfollowRecords).length
            ) + '到本地 JSON。', 'ok');
        } catch (error) {
            setBackupStatus('导出失败：' + String((error && error.message) || error), 'error');
        }
    }

    function importBackupText(text, sourceLabel) {
        let parsed;
        try {
            parsed = parseBackupText(text);
        } catch (error) {
            setBackupStatus('导入失败：' + String((error && error.message) || error), 'error');
            return false;
        }
        const records = parsed.records;
        const followRecords = parsed.followRecords;
        const markedScopes = parsed.markedAccounts;
        const unfollowRecords = parsed.unfollowRecords;
        const source = sourceLabel || '备份文件';
        const count = Object.keys(records).length;
        const followCount = Object.keys(followRecords).length;
        const markedCount = countMarkedAccounts(markedScopes);
        const unfollowCount = Object.keys(unfollowRecords).length;
        const confirmed = pageWindow.confirm(
            '将从' + source + '合并 ' + backupDataLabel(count, followCount, markedCount, unfollowCount) + '。\n'
            + '首次互关时间、首次关注时间：同一账号两边都有记录时，保留更早的时间。\n'
            + '已标记账号：本地已有的账号保留本地状态，只补充本地没有的账号。\n'
            + '取关记录：同一账号保留较新的取关时间。\n继续导入吗？'
        );
        if (!confirmed) {
            setBackupStatus('已取消导入。', '');
            return false;
        }
        const stats = mergeRecordMap(state.records, records);
        const followStats = mergeRecordMap(state.followRecords, followRecords);
        const markedStats = mergeSummaryAccounts(markedScopes);
        const unfollowStats = mergeUnfollowRecordMap(state.unfollowRecords, unfollowRecords);
        saveRecords(state.records);
        saveFollowRecords(state.followRecords);
        saveUnfollowRecords(state.unfollowRecords);
        updateBackupDialogCount();
        scheduleScan(0);
        const messageParts = [];
        if (stats.total) {
            messageParts.push('首次互关时间新增 ' + stats.added + ' 条，更新为更早记录 '
                + stats.earlier + ' 条，未变 ' + stats.unchanged + ' 条');
        }
        if (followStats.total) {
            messageParts.push('首次关注时间新增 ' + followStats.added + ' 条，更新为更早记录 '
                + followStats.earlier + ' 条，未变 ' + followStats.unchanged + ' 条');
        }
        if (markedStats.total) {
            messageParts.push('已标记账号新增 ' + markedStats.added + ' 个，本地已有 '
                + markedStats.kept + ' 个未覆盖');
        }
        if (unfollowStats.total) {
            messageParts.push('取关记录新增 ' + unfollowStats.added + ' 条，更新为较新记录 '
                + unfollowStats.newer + ' 条，未变 ' + unfollowStats.unchanged + ' 条');
        }
        setBackupStatus(
            '已从' + source + '导入：' + messageParts.join('；') + '。',
            'ok'
        );
        return true;
    }

    function handleBackupFile(file) {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) {
            setBackupStatus('导入失败：备份文件超过 5 MB。', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onload = function () {
            importBackupText(String(reader.result || ''), '本地文件');
        };
        reader.onerror = function () {
            setBackupStatus('读取备份文件失败，请重试。', 'error');
        };
        reader.readAsText(file);
    }

    function collectDavConfig() {
        const dialog = document.querySelector('.xfi-backup-dialog');
        if (!dialog) return { url: '', username: '', password: '' };
        const url = dialog.querySelector('[data-field="url"]');
        const username = dialog.querySelector('[data-field="username"]');
        const password = dialog.querySelector('[data-field="password"]');
        return {
            url: url ? url.value.trim() : '',
            username: username ? username.value : '',
            password: password ? password.value : ''
        };
    }

    function resolveDavUrl(value) {
        const raw = String(value || '').trim();
        if (!raw) throw new Error('请填写 WebDAV 文件地址');
        let url;
        try {
            url = new URL(raw);
        } catch (error) {
            throw new Error('WebDAV 地址格式不正确');
        }
        if (url.protocol !== 'https:' && url.protocol !== 'http:') {
            throw new Error('WebDAV 地址只支持 http/https');
        }
        if (url.pathname.endsWith('/')) url.pathname += DAV_FILENAME;
        return url.href;
    }

    function buildDavAuthHeader(username, password) {
        if (!username && !password) return '';
        const bytes = unescape(encodeURIComponent(String(username || '') + ':' + String(password || '')));
        return 'Basic ' + btoa(bytes);
    }

    function davHeaders(config) {
        const headers = { Accept: 'application/json, */*' };
        const auth = buildDavAuthHeader(config.username, config.password);
        if (auth) headers.Authorization = auth;
        return headers;
    }

    function davRequest(method, url, data, headers) {
        return new Promise(function (resolve, reject) {
            if (typeof GM_xmlhttpRequest !== 'function') {
                reject(new Error('当前脚本管理器不支持 GM_xmlhttpRequest，无法访问 WebDAV'));
                return;
            }
            try {
                GM_xmlhttpRequest({
                    method: method,
                    url: url,
                    data: data,
                    headers: headers,
                    timeout: 30000,
                    onload: function (response) {
                        if (response && response.status >= 200 && response.status < 300) {
                            resolve(response);
                            return;
                        }
                        const status = response && response.status !== undefined ? response.status : '未知';
                        let detail = '';
                        try {
                            detail = String((response && response.responseText) || '').replace(/\s+/g, ' ').trim().slice(0, 160);
                        } catch (error) {}
                        reject(new Error('WebDAV 返回 HTTP ' + status + (detail ? '：' + detail : '')));
                    },
                    onerror: function (response) {
                        const detail = response && response.error ? '：' + String(response.error) : '';
                        reject(new Error('WebDAV 请求失败' + detail));
                    },
                    ontimeout: function () {
                        reject(new Error('WebDAV 请求超时（30 秒）'));
                    },
                    onabort: function () {
                        reject(new Error('WebDAV 请求已取消'));
                    }
                });
            } catch (error) {
                reject(error);
            }
        });
    }

    async function uploadBackupToWebDav() {
        const config = collectDavConfig();
        saveDavConfig(config);
        let url;
        try {
            url = resolveDavUrl(config.url);
        } catch (error) {
            setBackupStatus(error.message, 'error');
            return;
        }
        const count = Object.keys(state.records).length;
        const followCount = Object.keys(state.followRecords).length;
        const markedCount = countMarkedAccounts(collectMarkedAccountsForBackup());
        const unfollowCount = Object.keys(state.unfollowRecords).length;
        if (!count && !followCount && !markedCount && !unfollowCount) {
            setBackupStatus('当前没有可备份的首次互关时间、首次关注时间、已标记账号或取关记录。', 'error');
            return;
        }
        const dataLabel = backupDataLabel(count, followCount, markedCount, unfollowCount);
        if (!pageWindow.confirm('将把当前 ' + dataLabel + '上传到：\n' + url
            + '\n如果已有同名文件会被覆盖，继续吗？')) return;
        setBackupStatus('正在上传到 WebDAV…', 'busy');
        const headers = davHeaders(config);
        headers['Content-Type'] = 'application/json; charset=utf-8';
        try {
            await davRequest('PUT', url, serializeBackup(), headers);
            setBackupStatus('已上传 ' + dataLabel + '到 WebDAV。', 'ok');
        } catch (error) {
            setBackupStatus('WebDAV 上传失败：' + String((error && error.message) || error), 'error');
        }
    }

    async function restoreBackupFromWebDav() {
        const config = collectDavConfig();
        saveDavConfig(config);
        let url;
        try {
            url = resolveDavUrl(config.url);
        } catch (error) {
            setBackupStatus(error.message, 'error');
            return;
        }
        setBackupStatus('正在从 WebDAV 读取备份…', 'busy');
        try {
            const response = await davRequest('GET', url, undefined, davHeaders(config));
            importBackupText(String(response.responseText || response.response || ''), 'WebDAV');
        } catch (error) {
            setBackupStatus('WebDAV 读取失败：' + String((error && error.message) || error), 'error');
        }
    }

    function closeBackupDialog() {
        const overlay = document.querySelector('.xfi-backup-overlay');
        if (overlay) overlay.remove();
    }

    function openBackupDialog() {
        if (document.querySelector('.xfi-backup-overlay')) return;
        const overlay = document.createElement('div');
        overlay.className = 'xfi-backup-overlay';
        overlay.innerHTML = `
            <div class="xfi-backup-dialog" role="dialog" aria-modal="true" aria-labelledby="xfi-backup-title">
                <div class="xfi-backup-head">
                    <div>
                        <div class="xfi-backup-title" id="xfi-backup-title">Following 数据备份</div>
                        <div class="xfi-backup-sub xfi-backup-count"></div>
                    </div>
                    <button type="button" class="xfi-backup-close" data-action="close" aria-label="关闭">×</button>
                </div>
                <div class="xfi-backup-section">
                    <h3>本地文件</h3>
                    <p class="xfi-backup-desc">导出为 JSON 文件，或从 JSON 文件合并恢复。内容包含首次互关时间、首次关注时间、已标记账号统计和取关记录（所有 X 账号），不包含 X 登录信息或 WebDAV 密码。</p>
                    <div class="xfi-backup-row">
                        <button type="button" class="xfi-backup-btn xfi-backup-btn-primary" data-action="export">导出本地 JSON</button>
                        <button type="button" class="xfi-backup-btn" data-action="import">导入本地 JSON</button>
                    </div>
                    <input type="file" accept=".json,application/json" hidden>
                </div>
                <div class="xfi-backup-section">
                    <h3>WebDAV 远程备份</h3>
                    <p class="xfi-backup-desc">填写可读写的 WebDAV 文件地址，上传会覆盖同名远程文件。</p>
                    <label class="xfi-backup-field">WebDAV 文件地址
                        <input type="url" data-field="url" spellcheck="false" autocomplete="off" placeholder="https://dav.example.com/path/x-following-insights-backup.json">
                    </label>
                    <label class="xfi-backup-field">用户名
                        <input type="text" data-field="username" autocomplete="username">
                    </label>
                    <label class="xfi-backup-field">密码 / 应用密码
                        <input type="password" data-field="password" autocomplete="current-password">
                    </label>
                    <p class="xfi-backup-hint">地址以 / 结尾时会自动补上 ${DAV_FILENAME}。用户名和密码会明文保存在本机 Tampermonkey 存储中，建议使用应用专用密码。首次连接时 Tampermonkey 可能询问是否允许访问该域名。</p>
                    <div class="xfi-backup-row">
                        <button type="button" class="xfi-backup-btn xfi-backup-btn-primary" data-action="upload">上传到 WebDAV</button>
                        <button type="button" class="xfi-backup-btn" data-action="download">从 WebDAV 恢复</button>
                    </div>
                </div>
                <div class="xfi-backup-status" role="status" aria-live="polite"></div>
            </div>
        `;
        const config = getDavConfig();
        const urlInput = overlay.querySelector('[data-field="url"]');
        const usernameInput = overlay.querySelector('[data-field="username"]');
        const passwordInput = overlay.querySelector('[data-field="password"]');
        if (urlInput) urlInput.value = config.url;
        if (usernameInput) usernameInput.value = config.username;
        if (passwordInput) passwordInput.value = config.password;
        const fileInput = overlay.querySelector('input[type="file"]');
        overlay.addEventListener('click', function (event) {
            if (event.target === overlay) {
                closeBackupDialog();
                return;
            }
            const target = event.target && event.target.closest ? event.target.closest('[data-action]') : null;
            if (!target) return;
            const action = target.getAttribute('data-action');
            if (action === 'close') closeBackupDialog();
            if (action === 'export') exportBackupToFile();
            if (action === 'import' && fileInput) fileInput.click();
            if (action === 'upload') uploadBackupToWebDav();
            if (action === 'download') restoreBackupFromWebDav();
        });
        if (fileInput) {
            fileInput.addEventListener('change', function () {
                const file = fileInput.files && fileInput.files[0];
                if (file) handleBackupFile(file);
                try { fileInput.value = ''; } catch (error) {}
            });
        }
        overlay.addEventListener('keydown', function (event) {
            if (event.key === 'Escape') closeBackupDialog();
        });
        (document.body || document.documentElement).appendChild(overlay);
        updateBackupDialogCount();
        const closeButton = overlay.querySelector('[data-action="close"]');
        if (closeButton) closeButton.focus();
    }

    function firstBoolean() {
        for (let i = 0; i < arguments.length; i++) {
            if (typeof arguments[i] === 'boolean') return arguments[i];
        }
        return undefined;
    }

    function safeDecode(value) {
        try {
            return decodeURIComponent(value);
        } catch (e) {
            return value;
        }
    }

    function getPathOwner() {
        try {
            const match = location.pathname.match(/^\/([A-Za-z0-9_]{1,30})\/following\/?$/);
            if (!match) return '';
            const owner = safeDecode(match[1]);
            if (!owner || RESERVED_HANDLES.has(owner.toLowerCase())) return '';
            return owner;
        } catch (e) {
            return '';
        }
    }

    function handleFromHref(href) {
        try {
            const url = new URL(String(href), location.href);
            if (!/(^|\.)(x|twitter)\.com$/i.test(url.hostname)) return '';
            const match = url.pathname.match(/^\/([A-Za-z0-9_]{1,30})(?:\/|$)/);
            if (!match) return '';
            const handle = safeDecode(match[1]);
            if (!handle || RESERVED_HANDLES.has(handle.toLowerCase())) return '';
            return handle;
        } catch (e) {
            return '';
        }
    }

    function getNavViewerHandle() {
        const selectors = [
            '[data-testid="AppTabBar_Profile_Link"]',
            'nav a[aria-label="Profile"]',
            'nav a[href^="/"][aria-label*="Profile" i]',
            'nav a[href^="/"][aria-label*="个人资料"]',
            'nav a[href^="/"][aria-label*="プロフィール"]'
        ];
        for (let i = 0; i < selectors.length; i++) {
            const link = document.querySelector(selectors[i]);
            if (link) {
                const handle = handleFromHref(link.getAttribute('href') || '');
                if (handle) return handle;
            }
        }
        return '';
    }

    function isOwnFollowingPage() {
        const genericFollowing = /^\/following\/?$/i.test(location.pathname);
        const owner = getPathOwner();
        if (!owner && !genericFollowing) return false;
        const viewer = getNavViewerHandle();
        if (owner && viewer && viewer.toLowerCase() !== owner.toLowerCase()) return false;
        return true;
    }

    function readTwid() {
        try {
            const match = document.cookie.match(/(?:^|;\s*)twid=([^;]+)/);
            if (!match) return '';
            const value = safeDecode(match[1]);
            const id = value.match(/(?:^|[&])u=(\d+)/);
            if (id) return id[1];
            if (/^\d+$/.test(value)) return value;
        } catch (e) {}
        return '';
    }

    function getViewerScope() {
        const id = readTwid();
        if (id) return 'id:' + id;
        const nav = getNavViewerHandle();
        if (nav) return 'handle:' + nav.toLowerCase();
        const owner = getPathOwner();
        if (owner) return 'handle:' + owner.toLowerCase();
        return 'default';
    }

    function recordKey(userId) {
        return getViewerScope() + '|' + userId;
    }

    function getStoredState(records, user, handle) {
        const idKey = user && user.id ? recordKey(user.id) : '';
        const handleKey = handle ? recordKey('h:' + handle.toLowerCase()) : '';
        let timestamp;
        if (idKey && typeof records[idKey] === 'number' && isFinite(records[idKey])) {
            timestamp = records[idKey];
        }
        if (handleKey && typeof records[handleKey] === 'number' && isFinite(records[handleKey])) {
            if (timestamp === undefined || records[handleKey] < timestamp) {
                timestamp = records[handleKey];
            }
        }
        return { idKey: idKey, handleKey: handleKey, timestamp: timestamp };
    }

    function countRecentUnfollows(now) {
        const current = typeof now === 'number' && isFinite(now) ? now : Date.now();
        const cutoff = current - DAY;
        let count = 0;
        Object.keys(state.unfollowRecords).forEach(function (key) {
            const at = state.unfollowRecords[key];
            if (typeof at === 'number' && at > cutoff && at <= current) count++;
        });
        return count;
    }

    // X virtualizes the Following list: only a small window of rows exists in
    // the DOM at once. Keep one entry per handle for this visit so accounts
    // that have already been marked continue to count after their row scrolls
    // out of view.
    function rememberSummaryAccount(handle, followedBy, isBlue, userId) {
        const key = String(handle || '').toLowerCase();
        if (!key) return;
        let changed = false;
        let item = state.summaryAccounts.get(key);
        const wasFollowedBy = item ? item.followedBy : undefined;
        if (!item) {
            item = { userId: '', followedBy: undefined, isBlue: undefined };
            state.summaryAccounts.set(key, item);
            changed = true;
        }
        if (userId && item.userId !== userId) {
            item.userId = userId;
            changed = true;
        }
        if (typeof followedBy === 'boolean' && item.followedBy !== followedBy) {
            item.followedBy = followedBy;
            changed = true;
        }
        if (typeof isBlue === 'boolean' && item.isBlue !== isBlue) {
            item.isBlue = isBlue;
            changed = true;
        }
        const unfollowed = followedBy === false && wasFollowedBy === true;
        if (unfollowed) {
            rememberUnfollowEvent(userId || item.userId ? { id: userId || item.userId } : null, handle);
        }
        if (changed) {
            if (unfollowed) flushSummarySave();
            else scheduleSummarySave();
        }
    }

    function mirrorUserToSummary(user) {
        if (!user || !user.handle) return;
        const item = state.summaryAccounts.get(user.handle.toLowerCase());
        if (!item) return;
        let changed = false;
        const wasFollowedBy = item.followedBy;
        if (user.id && item.userId !== user.id) {
            item.userId = user.id;
            changed = true;
        }
        if (typeof user.followedBy === 'boolean' && item.followedBy !== user.followedBy) {
            item.followedBy = user.followedBy;
            changed = true;
        }
        if (typeof user.isBlue === 'boolean' && item.isBlue !== user.isBlue) {
            item.isBlue = user.isBlue;
            changed = true;
        }
        const unfollowed = user.followedBy === false && wasFollowedBy === true;
        if (unfollowed) rememberUnfollowEvent(user, user.handle);
        if (changed) {
            if (unfollowed) flushSummarySave();
            else scheduleSummarySave();
        }
    }

    // Older records were keyed by numeric id only, while a row rendered before its
    // GraphQL user object is available can only be identified by handle. Keep both
    // forms readable and normalize them to the best key we currently have.
    function rememberTimestamp(records, persist, user, handle, fallbackAt) {
        const found = getStoredState(records, user, handle);
        const canonicalKey = found.idKey || found.handleKey;
        if (!canonicalKey) return undefined;
        const recordAt = found.timestamp !== undefined
            ? found.timestamp
            : (typeof fallbackAt === 'number' && isFinite(fallbackAt) ? fallbackAt : Date.now());
        let changed = false;
        if (records[canonicalKey] !== recordAt) {
            records[canonicalKey] = recordAt;
            changed = true;
        }
        if (found.handleKey && found.handleKey !== canonicalKey
            && Object.prototype.hasOwnProperty.call(records, found.handleKey)) {
            delete records[found.handleKey];
            changed = true;
        }
        if (changed) persist(records);
        return recordAt;
    }

    // First time the script observed that we follow this account and it follows
    // us back ("首次互关"): this is the record older versions already stored.
    function rememberFirstSeen(user, handle, fallbackAt) {
        return rememberTimestamp(state.records, saveRecords, user, handle, fallbackAt);
    }

    // First time the script saw this account on our own Following list
    // ("首次关注"), used for accounts that have not followed us back.
    function rememberFirstFollowed(user, handle, fallbackAt) {
        return rememberTimestamp(state.followRecords, saveFollowRecords, user, handle, fallbackAt);
    }

    // 最近一次发现该账号不再回关我们的时间。重复发现同一状态不应刷新时间；
    // 只有确认过 followedBy=true，随后又明确观察到 false 时才会调用这里。
    function rememberUnfollowEvent(user, handle, fallbackAt) {
        const found = getStoredState(state.unfollowRecords, user, handle);
        const canonicalKey = found.idKey || found.handleKey;
        if (!canonicalKey) return undefined;
        const observedAt = typeof fallbackAt === 'number' && isFinite(fallbackAt) ? fallbackAt : Date.now();
        const recordAt = found.timestamp !== undefined && found.timestamp > observedAt
            ? found.timestamp
            : observedAt;
        let changed = false;
        if (state.unfollowRecords[canonicalKey] !== recordAt) {
            state.unfollowRecords[canonicalKey] = recordAt;
            changed = true;
        }
        if (found.handleKey && found.handleKey !== canonicalKey
            && Object.prototype.hasOwnProperty.call(state.unfollowRecords, found.handleKey)) {
            delete state.unfollowRecords[found.handleKey];
            changed = true;
        }
        if (changed) saveUnfollowRecords(state.unfollowRecords);
        return recordAt;
    }

    function operationNameFromUrl(rawUrl) {
        try {
            const url = new URL(String(rawUrl), location.href);
            if (!/\/graphql\//i.test(url.pathname)) return '';
            const last = url.pathname.split('/').filter(Boolean).pop() || '';
            return url.searchParams.get('operationName') || last;
        } catch (e) {
            return '';
        }
    }

    function isFollowingOperationUrl(rawUrl) {
        const name = operationNameFromUrl(rawUrl);
        return /following/i.test(name) && !/follower/i.test(name);
    }

    function extractUser(obj) {
        if (!obj || obj.__typename !== 'User') return null;
        const core = obj.core && typeof obj.core === 'object' ? obj.core : {};
        const legacy = obj.legacy && typeof obj.legacy === 'object' ? obj.legacy : {};
        const rawHandle = core.screen_name || legacy.screen_name || obj.screen_name || '';
        const handle = String(rawHandle).replace(/^@/, '').trim();
        const id = String(obj.rest_id || obj.id_str || legacy.id_str || (handle ? 'handle:' + handle.toLowerCase() : ''));
        if (!id || (!handle && !obj.rest_id)) return null;

        const perspectives = [obj.relationship_perspectives, legacy.relationship_perspectives]
            .filter(function (value) { return value && typeof value === 'object'; });

        const followedBy = firstBoolean.apply(null, perspectives.map(function (value) { return value.followed_by; })
            .concat([legacy.followed_by, obj.followed_by]));
        const following = firstBoolean.apply(null, perspectives.map(function (value) { return value.following; })
            .concat([legacy.following, obj.following]));

        let isBlue = firstBoolean(obj.is_blue_verified, legacy.is_blue_verified);
        if (isBlue === undefined) {
            const verification = obj.verification || legacy.verification;
            if (verification && typeof verification === 'object') {
                if (typeof verification.verified_type === 'string' && verification.verified_type) {
                    isBlue = verification.verified_type.toLowerCase() === 'blue';
                } else if (typeof verification.verified === 'boolean') {
                    isBlue = verification.verified;
                }
            }
        }
        if (isBlue === undefined && typeof legacy.verified === 'boolean') isBlue = legacy.verified;

        return {
            id: id,
            handle: handle,
            name: core.name || legacy.name || obj.name || handle,
            followedBy: followedBy,
            following: following,
            isBlue: isBlue
        };
    }

    function collectUsers(root) {
        const users = [];
        const stack = [root];
        const seen = new WeakSet();
        while (stack.length) {
            const value = stack.pop();
            if (!value || typeof value !== 'object' || seen.has(value)) continue;
            seen.add(value);
            if (Array.isArray(value)) {
                for (let i = value.length - 1; i >= 0; i--) stack.push(value[i]);
                continue;
            }
            if (value.__typename === 'User') {
                const user = extractUser(value);
                if (user) {
                    users.push(user);
                    continue;
                }
            }
            const keys = Object.keys(value);
            for (let i = keys.length - 1; i >= 0; i--) stack.push(value[keys[i]]);
        }
        return users;
    }

    function ingestPayload(payload) {
        const users = collectUsers(payload);
        if (!users.length) return;

        const canRecord = isOwnFollowingPage();

        users.forEach(function (user) {
            const previous = state.usersById.get(user.id) || {};
            const merged = Object.assign({}, previous);
            if (user.handle) merged.handle = user.handle;
            if (user.name) merged.name = user.name;
            if (typeof user.followedBy === 'boolean') merged.followedBy = user.followedBy;
            if (typeof user.following === 'boolean') merged.following = user.following;
            if (typeof user.isBlue === 'boolean') merged.isBlue = user.isBlue;
            merged.id = user.id;

            state.usersById.set(user.id, merged);
            if (merged.handle) state.usersByHandle.set(merged.handle.toLowerCase(), merged);

            if (canRecord) {
                // On our own Following page, followed_by is the relevant signal.
                // Do not let a stale or unusual `following` flag suppress the
                // timestamp: the row is already on the list of accounts we follow.
                if (merged.followedBy === true) {
                    const mutualAt = rememberFirstSeen(merged, merged.handle);
                    // A mutual account is also someone we follow. If no earlier
                    // "首次关注" record exists, the first mutual time is the
                    // earliest follow time we can prove, so seed it with that.
                    if (mutualAt !== undefined) rememberFirstFollowed(merged, merged.handle, mutualAt);
                } else if (merged.followedBy === false) {
                    rememberFirstFollowed(merged, merged.handle);
                }
                mirrorUserToSummary(merged);
            }
        });

        scheduleScan(20);
    }

    function patchFetch() {
        const originalFetch = pageWindow.fetch;
        if (typeof originalFetch !== 'function' || originalFetch.__xfiWrapped) return;

        const wrappedFetch = function (input) {
            const url = typeof input === 'string' ? input : (input && (input.url || input.href)) || '';
            const result = originalFetch.apply(pageWindow, arguments);
            if (isFollowingOperationUrl(url)) {
                try {
                    Promise.resolve(result).then(function (response) {
                        try {
                            if (response && response.ok !== false && typeof response.clone === 'function') {
                                response.clone().json().then(ingestPayload).catch(function () {});
                            }
                        } catch (e) {}
                    }).catch(function () {});
                } catch (e) {}
            }
            return result;
        };

        try {
            wrappedFetch.__xfiWrapped = true;
            pageWindow.fetch = wrappedFetch;
        } catch (e) {
            try {
                Object.defineProperty(pageWindow, 'fetch', {
                    configurable: true,
                    writable: true,
                    value: wrappedFetch
                });
            } catch (e2) {}
        }
    }

    function patchXhr() {
        const XHR = pageWindow.XMLHttpRequest;
        if (!XHR || !XHR.prototype || XHR.prototype.__xfiWrapped) return;

        const originalOpen = XHR.prototype.open;
        const originalSend = XHR.prototype.send;
        const urls = new WeakMap();

        XHR.prototype.open = function (method, url) {
            try {
                urls.set(this, url);
            } catch (e) {}
            return originalOpen.apply(this, arguments);
        };

        XHR.prototype.send = function () {
            try {
                const url = urls.get(this);
                if (isFollowingOperationUrl(url)) {
                    this.addEventListener('load', function () {
                        try {
                            let payload;
                            if (this.responseType === 'json') {
                                payload = this.response;
                            } else if (this.responseType === '' || this.responseType === 'text') {
                                payload = JSON.parse(this.responseText);
                            }
                            if (payload) ingestPayload(payload);
                        } catch (e) {}
                    }, { once: true });
                }
            } catch (e) {}
            return originalSend.apply(this, arguments);
        };

        try {
            XHR.prototype.__xfiWrapped = true;
        } catch (e) {}
    }

    function instrumentNetwork() {
        try {
            patchFetch();
        } catch (e) {}
        try {
            patchXhr();
        } catch (e) {}
    }

    function collectRows() {
        const root = document.querySelector('[data-testid="primaryColumn"]')
            || document.querySelector('main[role="main"]')
            || document.querySelector('[role="main"]')
            || document;
        // Prefer UserCell. It can contain a nested [data-testid="user"] avatar;
        // collecting both would mark the same account twice.
        const selectors = ['[data-testid="UserCell"]', '[data-testid="user"]'];
        for (let i = 0; i < selectors.length; i++) {
            const found = new Set();
            root.querySelectorAll(selectors[i]).forEach(function (row) {
                if (row.closest('nav')) return;
                // Some X layouts still expose a nested [data-testid="user"]
                // avatar wrapper after UserCell is gone. Widen it to the full
                // timeline cell so facts ("Follows you", badge) and our marker
                // operate on the whole account row, not just the avatar.
                const container = row.closest('[data-testid="cellInnerDiv"], article, [role="listitem"]');
                if (container && root.contains(container)) found.add(container);
                else found.add(row);
            });
            if (found.size) return Array.from(found);
        }

        // X occasionally removes data-testid attributes. Fall back to the generic
        // timeline cell wrapper and profile links only when no UserCell exists.
        const rows = new Set();
        root.querySelectorAll('a[href^="/"]').forEach(function (anchor) {
            if (anchor.closest('nav') || !handleFromHref(anchor.getAttribute('href') || '')) return;
            const row = anchor.closest('[data-testid="cellInnerDiv"], article, [role="listitem"]');
            if (row) rows.add(row);
        });
        return Array.from(rows);
    }

    function getHandleFromRow(row) {
        const nameAnchors = row.querySelectorAll('[data-testid="User-Name"] a[href], a[href]');
        for (let i = 0; i < nameAnchors.length; i++) {
            const handle = handleFromHref(nameAnchors[i].getAttribute('href') || '');
            if (handle) return handle;
        }
        return '';
    }

    function findProfileAnchor(row, handle) {
        const wanted = handle.toLowerCase();
        const anchors = row.querySelectorAll('a[href]');
        let firstMatch = null;
        let textMatch = null;
        for (let i = 0; i < anchors.length; i++) {
            const linkHandle = handleFromHref(anchors[i].getAttribute('href') || '');
            if (!linkHandle || linkHandle.toLowerCase() !== wanted) continue;
            if (!firstMatch) firstMatch = anchors[i];
            const text = (anchors[i].textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
            if (text.indexOf('@' + wanted) !== -1) return anchors[i];
            if (text.indexOf(wanted) !== -1 && !textMatch) textMatch = anchors[i];
        }
        // The first link is often the avatar. Prefer the link that contains
        // the visible handle/name so the marker is inserted into the text
        // column, not under the avatar.
        return textMatch || firstMatch;
    }

    function ownTextWithoutMeta(el) {
        let text = '';
        for (let i = 0; i < el.childNodes.length; i++) {
            const child = el.childNodes[i];
            if (child.nodeType === 3) {
                text += child.nodeValue || '';
            } else if (child.nodeType === 1 && !child.classList.contains('xfi-meta')) {
                text += ownTextWithoutMeta(child);
            }
        }
        return text;
    }

    function findHandleAnchor(row, handle) {
        const wanted = '@' + String(handle || '').replace(/^@/, '').toLowerCase();
        if (wanted === '@') return null;
        const name = row.querySelector('[data-testid="User-Name"]') || row;
        let match = null;
        let matchLength = Infinity;
        // Prefer the @handle link itself. It is the box that X sizes to the
        // handle text and may set overflow:hidden on; the anchor class below
        // lifts that clipping so the absolutely positioned time can extend
        // past the link. A span inside the link would still be clipped by it.
        const anchors = name.querySelectorAll('a[href]');
        for (let i = 0; i < anchors.length; i++) {
            const el = anchors[i];
            const text = ownTextWithoutMeta(el).replace(/\s+/g, ' ').trim().toLowerCase();
            if (text === wanted) {
                match = el;
                break;
            }
        }
        if (match) return match;

        const candidates = name.querySelectorAll('*');
        for (let i = 0; i < candidates.length; i++) {
            const el = candidates[i];
            if (el.closest('.xfi-meta') || el.closest('[data-testid="userFollowIndicator"]')) continue;
            const text = ownTextWithoutMeta(el).replace(/\s+/g, ' ').trim().toLowerCase();
            // The deepest element containing the @handle (and the least extra
            // text) is the handle itself, not the two-line User-Name column.
            if (text.indexOf(wanted) !== -1 && text.length <= matchLength) {
                match = el;
                matchLength = text.length;
            }
        }
        return match;
    }

    function readDomFacts(row) {
        const indicator = row.querySelector('[data-testid="userFollowIndicator"]');
        let followedBy;
        if (indicator) {
            followedBy = true;
        } else {
            const text = row.textContent || '';
            if (/(?:Follows you|关注了你|回关了你|フォローされています|te sigue|vous suit|folgt dir)/i.test(text)) {
                followedBy = true;
            }
        }

        let isBlue;
        if (row.querySelector('[data-testid="icon-verified"], svg[aria-label*="Verified" i], svg[aria-label*="已认证"], svg[aria-label*="認証"]')) {
            isBlue = true;
        }
        return { followedBy: followedBy, isBlue: isBlue };
    }

    function formatDate(timestamp) {
        const date = new Date(timestamp);
        function pad(value) {
            return String(value).padStart(2, '0');
        }
        return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate());
    }

    function makePill(label, className, title) {
        const pill = document.createElement('span');
        pill.className = 'xfi-pill ' + className;
        pill.textContent = label;
        if (title) pill.title = title;
        return pill;
    }

    function describeElapsed(timestamp) {
        const days = Math.floor(Math.max(0, Date.now() - timestamp) / DAY);
        return days < 1 ? '不足 1 天' : '已记录 ' + days + ' 天';
    }

    function fillMeta(meta, view) {
        meta.textContent = '';
        const pills = [];

        if (view.followedBy === true && view.recordAt) {
            const label = '首次互关 ' + formatDate(view.recordAt) + ' · ' + describeElapsed(view.recordAt);
            pills.push(makePill(label, 'xfi-pill-time', 'X 不提供真实的关注开始时间；这是脚本第一次发现你们互相关注的时间。'));
        } else if (view.followedBy === false && view.followAt) {
            const label = '首次关注 ' + formatDate(view.followAt) + ' · ' + describeElapsed(view.followAt);
            pills.push(makePill(label, 'xfi-pill-time', 'X 不提供真实的关注开始时间；这是脚本第一次发现你关注了 TA 的时间。'));
        }

        pills.forEach(function (pill) { meta.appendChild(pill); });
        // 未回关 / 无蓝V only affect the row highlight; don't repeat them as
        // text labels. Keep the (hidden) metadata node because it also carries
        // the state used by the summary counts.
        meta.hidden = pills.length === 0;
        meta.dataset.xfiFollowedBy = view.followedBy === undefined ? '' : String(view.followedBy);
        meta.dataset.xfiBlue = view.isBlue === undefined ? '' : String(view.isBlue);
        meta.dataset.xfiRecordAt = view.recordAt ? String(view.recordAt) : '';
        meta.dataset.xfiFollowAt = view.followAt ? String(view.followAt) : '';
    }

    function placeMetaBesideAnchor(row, meta, handle) {
        const indicator = row.querySelector('[data-testid="userFollowIndicator"]');
        if (indicator && row.contains(indicator) && indicator.parentNode) {
            // X lays out the badge's surroundings differently on different
            // builds; adding a sibling can put it on the next line. Nesting the
            // blue time inside the badge and positioning it just past the
            // badge's right edge keeps it on the same line as "Follows you".
            indicator.classList.add('xfi-indicator-anchor');
            if (meta.parentNode !== indicator) indicator.appendChild(meta);
            meta.classList.add('xfi-meta-inline');
            meta.classList.remove('xfi-meta-after-name', 'xfi-meta-fallback');
            return true;
        }

        const handleAnchor = findHandleAnchor(row, handle);
        if (handleAnchor) {
            // X 用 flex 排版这一行，把时间作为 User-Name 的兄弟节点会被挤到
            // @handle 后面且基线错位。改成把时间挂在 @handle 元素内，并复用
            // 互关徽标后方已验证有效的绝对定位：right edge + 垂直居中。
            handleAnchor.classList.add('xfi-handle-anchor');
            if (meta.parentNode !== handleAnchor) handleAnchor.appendChild(meta);
            meta.classList.add('xfi-meta-inline');
            meta.classList.remove('xfi-meta-after-name', 'xfi-meta-fallback');
            return true;
        }

        meta.classList.remove('xfi-meta-inline');
        return false;
    }

    function insertMeta(row, meta, handle) {
        if (placeMetaBesideAnchor(row, meta, handle)) return;

        const name = row.querySelector('[data-testid="User-Name"]');
        if (name && row.contains(name) && name.parentNode) {
            name.parentNode.insertBefore(meta, name.nextSibling);
            meta.classList.add('xfi-meta-after-name');
            return;
        }

        const anchor = findProfileAnchor(row, handle);
        if (anchor) {
            // Never use closest() unbounded: the whole page can have a dir="ltr"
            // ancestor, which would put our marker outside the row. The scan then
            // treats it as an orphan and removes it, leaving a highlighted row
            // with no pills or timestamp.
            let line = anchor.closest('[dir="ltr"]');
            if (!line || line === row || !row.contains(line)) line = anchor.parentElement;
            if (line && line !== row && row.contains(line) && line.parentNode) {
                line.parentNode.insertBefore(meta, line.nextSibling);
                return;
            }
        }

        const description = row.querySelector('[data-testid="UserDescription"]');
        if (description && row.contains(description) && description.parentNode) {
            description.parentNode.insertBefore(meta, description.nextSibling);
            return;
        }

        row.appendChild(meta);
        meta.classList.add('xfi-meta-fallback');
    }

    function applyRow(row, handle, user) {
        const dom = readDomFacts(row);
        let followedBy;
        let isBlue;
        if (user) {
            followedBy = user.followedBy !== undefined ? user.followedBy : dom.followedBy;
            isBlue = user.isBlue !== undefined ? user.isBlue : dom.isBlue;
        } else {
            followedBy = dom.followedBy;
            isBlue = dom.isBlue;
        }

        const mark = row.closest('[data-testid="cellInnerDiv"]') || row;
        mark.classList.toggle('xfi-no-mutual', followedBy === false);
        mark.classList.toggle('xfi-no-blue', isBlue === false);

        const oldMeta = row.querySelector('.xfi-meta');
        if (followedBy === undefined && isBlue === undefined) {
            if (oldMeta) oldMeta.remove();
            return;
        }

        let meta = oldMeta;
        if (!meta) {
            meta = document.createElement('span');
            meta.className = 'xfi-meta';
            insertMeta(row, meta, handle);
        } else {
            // A timestamp placed after User-Name by an earlier scan (or by an
            // older version of this script) must move to the same anchor as a
            // freshly inserted one: the Follows you badge for mutual accounts,
            // otherwise the @handle itself. This also covers badge nodes that X
            // fills in after the first scan.
            placeMetaBesideAnchor(row, meta, handle);
        }
        meta.dataset.xfiHandle = handle.toLowerCase();

        // Record on the row-scan path too. The API payload can arrive before the
        // row exists or on a previous page (prefetch), and the "Follows you"
        // indicator can identify a mutual follow even when no user object was
        // captured. In both cases the old implementation showed 互关 with no time.
        // The row itself is on our Following page, so a mutual signal is enough
        // to record it. Requiring an API `following` flag here could hide the
        // timestamp when the flag is missing or contradicts the DOM/API mutual.
        // Rows without that signal are accounts we follow that have not followed
        // back yet, so they get their own "首次关注" timestamp instead.
        let recordAt;
        let followAt;
        if (followedBy === true) {
            recordAt = rememberFirstSeen(user, handle);
            followAt = rememberFirstFollowed(user, handle, recordAt);
        } else if (followedBy === false) {
            followAt = rememberFirstFollowed(user, handle);
        }
        rememberSummaryAccount(handle, followedBy, isBlue, user ? user.id : '');
        const signature = [user ? user.id : '', followedBy, isBlue, recordAt || '', followAt || '', new Date().toDateString()].join('|');
        if (meta.dataset.xfiSignature !== signature) {
            fillMeta(meta, { followedBy: followedBy, isBlue: isBlue, recordAt: recordAt, followAt: followAt });
            meta.dataset.xfiSignature = signature;
            meta.dataset.xfiUid = user ? user.id : '';
        }
    }

    function createSummary() {
        const summary = document.createElement('div');
        summary.className = 'xfi-summary';
        summary.setAttribute('role', 'note');

        const head = document.createElement('div');
        head.className = 'xfi-summary-head';
        const title = document.createElement('span');
        title.className = 'xfi-summary-title';
        title.textContent = 'Following 列表标记 · v0.3.0';
        const count = document.createElement('span');
        count.className = 'xfi-summary-count';
        head.appendChild(title);
        head.appendChild(count);

        const unfollows = document.createElement('div');
        unfollows.className = 'xfi-summary-unfollows';
        unfollows.textContent = '过去 24 小时取关：0 人';
        unfollows.title = '只统计脚本曾确认互关、之后再次在 Following 列表看到时已不再回关你的账号；取关时间以脚本发现的时间为准。';

        const note = document.createElement('div');
        note.className = 'xfi-summary-note';
        note.textContent = '数字按账号去重，并保存在当前浏览器；刷新或重新打开后仍会保留，新看到的账号会继续累计。互关账号显示首次互关时间，未回关账号显示首次关注时间；时长从脚本首次发现时开始记录，不是 X 的真实关注时间。若列表没有出现高亮，请刷新页面重新读取。';

        summary.appendChild(head);
        summary.appendChild(unfollows);
        summary.appendChild(note);
        const tools = document.createElement('div');
        tools.className = 'xfi-summary-tools';
        const backup = document.createElement('button');
        backup.type = 'button';
        backup.className = 'xfi-summary-backup';
        backup.textContent = '备份 / 恢复';
        backup.addEventListener('click', openBackupDialog);
        tools.appendChild(backup);
        summary.appendChild(tools);
        const debug = document.createElement('div');
        debug.className = 'xfi-summary-debug';
        summary.appendChild(debug);
        return summary;
    }

    function ensureSummary() {
        let summary = document.querySelector('.xfi-summary');
        const primary = document.querySelector('[data-testid="primaryColumn"]')
            || document.querySelector('main[role="main"]')
            || document.querySelector('[role="main"]');
        if (!primary) return null;

        // 初次进入页面时 Following 列表和资料头部的渲染有先后差异。固定等到
        // 列表第一项出现后再插入，避免卡片有时跑到资料头部上方、切换 tab
        // 后又跑到列表上方。
        const firstCell = primary.querySelector('[data-testid="cellInnerDiv"], [data-testid="UserCell"]');
        if (!firstCell || !firstCell.parentNode || !primary.contains(firstCell)) return null;
        if (!summary) summary = createSummary();
        if (summary.parentNode !== firstCell.parentNode || summary.nextElementSibling !== firstCell) {
            firstCell.parentNode.insertBefore(summary, firstCell);
        }
        return summary;
    }

    function updateSummaryCounts() {
        const summary = ensureSummary();
        if (!summary) return;
        let total = 0;
        let mutual = 0;
        let nonMutual = 0;
        let noBlue = 0;
        const count = summary.querySelector('.xfi-summary-count');
        state.summaryAccounts.forEach(function (item, handle) {
            total++;
            if (item.followedBy === true) {
                mutual++;
            } else if (item.followedBy === false) {
                nonMutual++;
            }
            if (item.isBlue === false) noBlue++;
        });
        const label = total
            ? '已标记 ' + total + ' 人：未回关 ' + nonMutual + ' · 无蓝V ' + noBlue + ' · 互关 ' + mutual
            : '当前列表还没有可标记的账号';
        if (count.textContent !== label) count.textContent = label;
        const unfollowLine = summary.querySelector('.xfi-summary-unfollows');
        if (unfollowLine) {
            const recentUnfollows = countRecentUnfollows();
            const unfollowLabel = '过去 24 小时取关：' + recentUnfollows + ' 人';
            if (unfollowLine.textContent !== unfollowLabel) unfollowLine.textContent = unfollowLabel;
            unfollowLine.classList.toggle('xfi-summary-unfollows-active', recentUnfollows > 0);
        }
        const debug = summary.querySelector('.xfi-summary-debug');
        if (debug) {
            const d = state.lastScan;
            if (d) {
                debug.textContent = '诊断：行 ' + d.rows + ' · 可识别 ' + d.handles + ' · 有用户数据 ' + d.withUser
                    + ' · 标签 ' + d.metaCount + ' · 时间记录 ' + d.recordCount + ' · 路径 ' + d.path
                    + (d.errors.length ? ' · 异常 ' + d.errors.slice(0, 2).join('；') : '');
            } else {
                debug.textContent = '诊断：尚未扫描';
            }
            // This line is for troubleshooting. Keep it out of the normal UI;
            // show it only if rows were found but no markers survived, or if
            // the scan hit an exception.
            debug.hidden = !(d && d.rows > 0 && (d.metaCount === 0 || d.errors.length > 0));
        }
    }

    function cleanupInjectedUi() {
        document.querySelectorAll('.xfi-summary, .xfi-meta').forEach(function (node) { node.remove(); });
        document.querySelectorAll('.xfi-no-mutual, .xfi-no-blue').forEach(function (node) {
            node.classList.remove('xfi-no-mutual', 'xfi-no-blue');
        });
    }

    function scan() {
        if (!isOwnFollowingPage()) {
            state.lastScan = null;
            return;
        }
        ensureSummary();

        const diagnostics = {
            rows: 0,
            handles: 0,
            withUser: 0,
            recordCount: Object.keys(state.records).length,
            metaCount: 0,
            path: location.pathname,
            errors: []
        };
        state.lastScan = diagnostics;
        const liveMetas = new Set();
        let rows = [];
        try {
            rows = collectRows();
        } catch (error) {
            diagnostics.errors.push('collectRows: ' + String((error && error.message) || error));
        }
        diagnostics.rows = rows.length;
        rows.forEach(function (row) {
            let handle = '';
            try {
                handle = getHandleFromRow(row);
                if (!handle) {
                    const oldMeta = row.querySelector('.xfi-meta');
                    if (oldMeta) oldMeta.remove();
                    const mark = row.closest('[data-testid="cellInnerDiv"]') || row;
                    mark.classList.remove('xfi-no-mutual', 'xfi-no-blue');
                    return;
                }
                diagnostics.handles++;
                const user = state.usersByHandle.get(handle.toLowerCase());
                if (user) diagnostics.withUser++;
                applyRow(row, handle, user || null);
                const meta = row.querySelector('.xfi-meta');
                if (meta) liveMetas.add(meta);
            } catch (error) {
                diagnostics.errors.push((handle || '未知账号') + ': ' + String((error && error.message) || error));
            }
        });

        // React can leave markers behind while it recycles a virtualized row.
        // Count only markers attached to current rows; remove extras and orphans.
        document.querySelectorAll('.xfi-meta').forEach(function (meta) {
            if (!liveMetas.has(meta)) meta.remove();
        });

        diagnostics.metaCount = document.querySelectorAll('.xfi-meta').length;
        diagnostics.recordCount = Object.keys(state.records).length;
        updateSummaryCounts();
    }

    function scheduleScan(delay) {
        if (state.scanTimer !== null) return;
        state.scanTimer = setTimeout(function () {
            state.scanTimer = null;
            scan();
        }, typeof delay === 'number' ? delay : 100);
    }

    function routeTick() {
        if (location.pathname !== state.lastPath) {
            state.lastPath = location.pathname;
            cleanupInjectedUi();
            scheduleScan(0);
        }
        syncSummaryScope();
        if (isOwnFollowingPage() && document.querySelector('.xfi-summary')) updateSummaryCounts();
        const today = new Date().toDateString();
        if (today !== state.lastDay) {
            state.lastDay = today;
            if (isOwnFollowingPage()) scheduleScan(0);
        }
    }

    function registerMenu() {
        if (typeof GM_registerMenuCommand !== 'function') return;
        try {
            GM_registerMenuCommand('X Following Insights：导出 / 导入备份（本地 / WebDAV）', openBackupDialog);
            GM_registerMenuCommand('X Following Insights：清除已保存的已标记账号', function () {
                if (!pageWindow.confirm('确定清除本地保存的已标记账号统计吗？清除后会从当前列表重新累计。')) return;
                state.summaryAccounts.clear();
                flushSummarySave();
                updateSummaryCounts();
                scheduleScan(0);
                pageWindow.alert('已清除已标记账号统计。当前列表会重新累计。');
            });
            GM_registerMenuCommand('X Following Insights：清除首次互关 / 首次关注时间记录', function () {
                if (!pageWindow.confirm('确定清除全部已记录的首次互关 / 首次关注时间吗？刷新 Following 页面后会从当前时间重新记录。')) return;
                saveRecords({});
                state.records = {};
                saveFollowRecords({});
                state.followRecords = {};
                document.querySelectorAll('.xfi-meta').forEach(function (node) { node.remove(); });
                pageWindow.alert('已清除首次互关 / 首次关注时间记录。当前列表中的账号会从此刻重新记录。');
                scheduleScan(0);
            });
            GM_registerMenuCommand('X Following Insights：清除取关记录', function () {
                if (!pageWindow.confirm('确定清除全部取关记录吗？过去 24 小时取关人数会归零，之后再发现取关才会重新计数。')) return;
                saveUnfollowRecords({});
                state.unfollowRecords = {};
                updateSummaryCounts();
                pageWindow.alert('已清除取关记录。');
            });
        } catch (e) {}
    }

    function bootUi() {
        if (state.booted) return;
        state.booted = true;
        syncSummaryScope();
        addStyle(CSS);
        registerMenu();
        new MutationObserver(function () { scheduleScan(120); })
            .observe(document.documentElement || document, { childList: true, subtree: true });
        setInterval(routeTick, ROUTE_POLL_MS);
        scheduleScan(0);
    }

    // Patch before X starts loading the Following timeline.
    instrumentNetwork();
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', bootUi, { once: true });
    } else {
        bootUi();
    }
})();
