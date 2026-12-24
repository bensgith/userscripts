// ==UserScript==
// @name         UI Feedback Picker
// @namespace    https://github.com/bensgith/userscripts
// @version      0.1.0
// @description  Dev-only UI annotation picker: click an element to copy a unique selector, geometry/styles snapshot and note for precise AI-assisted UI edits.
// @author       Benjamin L.
// @match        http://*/*
// @match        https://*/*
// @grant        GM_setClipboard
// @grant        GM_registerMenuCommand
// @run-at       document-start
// ==/UserScript==

(function() {
    'use strict';

    // ---------------------------------------------------------------------
    // UI Feedback Picker
    //
    // Dormant until started: Alt+Shift+P (or Tampermonkey menu). Pick an
    // element, write what should change, copy the generated Markdown/JSON
    // ticket into a chat. It intentionally does not write anywhere.
    // ---------------------------------------------------------------------

    const VERSION = '0.1.0';
    const HOTKEY_CODE = 'KeyP';
    const MAX_HTML = 1200;
    const MAX_TEXT = 300;
    const MAX_STYLE_VALUE = 240;

    const STYLE_PROPERTIES = [
        'display', 'position', 'box-sizing',
        'width', 'height', 'min-width', 'max-width', 'min-height', 'max-height',
        'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
        'padding-top', 'padding-right', 'padding-bottom', 'padding-left',
        'gap', 'row-gap', 'column-gap',
        'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-self',
        'flex-grow', 'flex-shrink', 'flex-basis',
        'grid-template-columns', 'grid-template-rows',
        'color', 'background-color', 'background-image',
        'font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing',
        'text-align', 'white-space', 'text-overflow', 'text-decoration-line',
        'border-top-width', 'border-top-style', 'border-top-color',
        'border-right-width', 'border-right-style', 'border-right-color',
        'border-bottom-width', 'border-bottom-style', 'border-bottom-color',
        'border-left-width', 'border-left-style', 'border-left-color',
        'border-top-left-radius', 'border-top-right-radius',
        'border-bottom-right-radius', 'border-bottom-left-radius',
        'box-shadow', 'opacity', 'visibility', 'overflow-x', 'overflow-y',
        'transform', 'z-index', 'cursor'
    ];

    // Attributes that usually survive layout/style refactors better than an id
    // or a framework-generated class list. Each candidate is still verified
    // to match exactly the selected element.
    const TEST_ATTRIBUTES = [
        'data-testid', 'data-test', 'data-test-id', 'data-qa', 'data-cy', 'data-e2e',
        'data-ui', 'data-component', 'data-action', 'name'
    ];

    const STYLE_TEXT = `
        .uifp-root {
            --uifp-panel: rgba(10, 18, 33, 0.97);
            --uifp-surface: rgba(30, 41, 59, 0.9);
            --uifp-border: rgba(148, 163, 184, 0.28);
            --uifp-border-strong: rgba(148, 163, 184, 0.45);
            --uifp-text: #e2e8f0;
            --uifp-muted: #94a3b8;
            --uifp-faint: #64748b;
            --uifp-accent: #38bdf8;
            --uifp-accent-soft: rgba(56, 189, 248, 0.14);
            --uifp-ref: #fbbf24;
            --uifp-ref-soft: rgba(251, 191, 36, 0.12);
            position: fixed;
            inset: 0;
            pointer-events: none;
            color: var(--uifp-text);
            font-family: "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif;
            font-size: 12.5px;
            line-height: 1.5;
            text-align: left;
            letter-spacing: normal;
            color-scheme: dark;
            -webkit-font-smoothing: antialiased;
        }
        .uifp-root *,
        .uifp-root *::before,
        .uifp-root *::after {
            box-sizing: border-box;
        }
        .uifp-root [hidden] {
            display: none !important;
        }
        .uifp-shield {
            position: fixed;
            inset: 0;
            z-index: 0;
            pointer-events: auto;
            cursor: crosshair;
            background: transparent;
        }
        .uifp-box {
            position: fixed;
            z-index: 1;
            pointer-events: none;
            border-radius: 3px;
        }
        .uifp-box-target {
            border: 2px solid var(--uifp-accent);
            background: var(--uifp-accent-soft);
            box-shadow: 0 0 0 1px rgba(2, 6, 23, 0.8), inset 0 0 0 1px rgba(2, 6, 23, 0.25);
        }
        .uifp-box-reference {
            border: 2px dashed var(--uifp-ref);
            background: var(--uifp-ref-soft);
            box-shadow: 0 0 0 1px rgba(2, 6, 23, 0.8);
        }
        .uifp-tag {
            position: fixed;
            z-index: 2;
            max-width: calc(100vw - 8px);
            padding: 3px 7px;
            border-radius: 5px;
            font: 600 11px/1.4 ui-monospace, "Cascadia Code", Consolas, monospace;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            pointer-events: none;
        }
        .uifp-tag-target {
            background: #0c4a6e;
            color: #e0f2fe;
            border: 1px solid rgba(56, 189, 248, 0.8);
        }
        .uifp-tag-reference {
            background: #78350f;
            color: #fef3c7;
            border: 1px solid rgba(251, 191, 36, 0.8);
        }
        .uifp-hint {
            position: fixed;
            left: 50%;
            bottom: 16px;
            transform: translateX(-50%);
            z-index: 3;
            max-width: calc(100vw - 24px);
            padding: 8px 13px;
            border-radius: 10px;
            background: var(--uifp-panel);
            border: 1px solid var(--uifp-border-strong);
            color: var(--uifp-text);
            font-size: 12px;
            text-align: center;
            box-shadow: 0 8px 30px rgba(0, 0, 0, 0.35);
            pointer-events: none;
        }
        .uifp-toast {
            position: fixed;
            top: 14px;
            left: 50%;
            transform: translateX(-50%);
            z-index: 12;
            max-width: calc(100vw - 24px);
            padding: 8px 14px;
            border-radius: 9px;
            background: #e0f2fe;
            color: #0c4a6e;
            font-size: 12px;
            font-weight: 600;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.3);
            pointer-events: none;
        }
        .uifp-panel {
            position: fixed;
            left: 50%;
            bottom: 16px;
            transform: translateX(-50%);
            z-index: 10;
            pointer-events: auto;
            width: min(440px, calc(100vw - 24px));
            max-height: calc(100vh - 32px);
            overflow: auto;
            margin: 0;
            padding: 14px;
            border: 1px solid var(--uifp-border-strong);
            border-radius: 14px;
            background: var(--uifp-panel);
            box-shadow: 0 24px 70px rgba(0, 0, 0, 0.5), 0 2px 0 rgba(255, 255, 255, 0.04) inset;
            backdrop-filter: blur(14px);
            -webkit-backdrop-filter: blur(14px);
        }
        .uifp-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 10px;
        }
        .uifp-heading {
            display: flex;
            align-items: baseline;
            gap: 7px;
            min-width: 0;
        }
        .uifp-title {
            margin: 0;
            font-size: 14px;
            font-weight: 700;
            letter-spacing: 0.01em;
            color: #f8fafc;
        }
        .uifp-version {
            font-size: 10px;
            color: var(--uifp-faint);
            font-variant-numeric: tabular-nums;
        }
        .uifp-icon {
            appearance: none;
            width: 24px;
            height: 24px;
            padding: 0;
            border: 1px solid transparent;
            border-radius: 6px;
            background: transparent;
            color: var(--uifp-muted);
            font-size: 18px;
            line-height: 1;
            cursor: pointer;
        }
        .uifp-icon:hover {
            background: rgba(148, 163, 184, 0.14);
            color: #ffffff;
        }
        .uifp-field {
            margin: 0 0 8px;
            padding: 10px;
            border: 1px solid var(--uifp-border);
            border-radius: 10px;
            background: var(--uifp-surface);
        }
        .uifp-field-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            margin-bottom: 5px;
        }
        .uifp-label {
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.04em;
            color: var(--uifp-muted);
        }
        .uifp-optional {
            margin-left: 5px;
            font-size: 10.5px;
            font-weight: 400;
            color: var(--uifp-faint);
        }
        .uifp-actions {
            display: flex;
            align-items: center;
            gap: 4px;
        }
        .uifp-link {
            appearance: none;
            margin: 0;
            padding: 2px 4px;
            border: 0;
            border-radius: 4px;
            background: transparent;
            color: var(--uifp-accent);
            font: inherit;
            font-size: 11.5px;
            font-weight: 600;
            cursor: pointer;
        }
        .uifp-link:hover {
            color: #7dd3fc;
            text-decoration: underline;
        }
        .uifp-selector {
            display: block;
            margin: 0;
            padding: 5px 7px;
            border: 1px solid rgba(148, 163, 184, 0.16);
            border-radius: 6px;
            background: rgba(2, 6, 23, 0.45);
            color: #bae6fd;
            font: 500 11.5px/1.5 ui-monospace, "Cascadia Code", Consolas, "Liberation Mono", monospace;
            overflow-wrap: anywhere;
            word-break: break-all;
            white-space: pre-wrap;
        }
        .uifp-selector.uifp-empty {
            color: var(--uifp-faint);
            font-family: inherit;
            font-weight: 400;
        }
        .uifp-meta {
            margin-top: 5px;
            color: var(--uifp-muted);
            font-size: 11px;
            font-variant-numeric: tabular-nums;
            overflow-wrap: anywhere;
        }
        .uifp-diff {
            margin-top: 4px;
            color: #fcd34d;
            font-size: 11px;
            overflow-wrap: anywhere;
        }
        .uifp-note-label {
            display: block;
            margin: 2px 2px 5px;
            font-size: 11px;
            font-weight: 600;
            letter-spacing: 0.04em;
            color: var(--uifp-muted);
        }
        .uifp-note {
            display: block;
            width: 100%;
            min-height: 64px;
            max-height: 32vh;
            margin: 0 0 10px;
            padding: 8px 9px;
            border: 1px solid var(--uifp-border);
            border-radius: 8px;
            background: rgba(2, 6, 23, 0.5);
            color: var(--uifp-text);
            font: inherit;
            font-size: 12.5px;
            line-height: 1.55;
            resize: vertical;
            outline: none;
        }
        .uifp-note:focus {
            border-color: var(--uifp-accent);
            box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.2);
        }
        .uifp-note::placeholder {
            color: var(--uifp-faint);
        }
        .uifp-preview {
            margin: 0 0 10px;
            font-size: 11px;
            color: var(--uifp-muted);
        }
        .uifp-preview summary {
            cursor: pointer;
            user-select: none;
        }
        .uifp-preview summary:hover {
            color: var(--uifp-text);
        }
        .uifp-pre {
            margin: 6px 0 0;
            max-height: 150px;
            overflow: auto;
            padding: 8px;
            border: 1px solid var(--uifp-border);
            border-radius: 6px;
            background: rgba(2, 6, 23, 0.55);
            color: #cbd5e1;
            font: 11px/1.45 ui-monospace, "Cascadia Code", Consolas, monospace;
            white-space: pre-wrap;
            word-break: break-word;
        }
        .uifp-foot {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 6px;
        }
        .uifp-button {
            appearance: none;
            margin: 0;
            padding: 6px 10px;
            border: 1px solid var(--uifp-border-strong);
            border-radius: 7px;
            background: rgba(30, 41, 59, 0.7);
            color: var(--uifp-text);
            font: inherit;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
        }
        .uifp-button:hover {
            background: rgba(51, 65, 85, 0.9);
        }
        .uifp-button-primary {
            background: var(--uifp-accent);
            border-color: var(--uifp-accent);
            color: #082f49;
        }
        .uifp-button-primary:hover {
            background: #7dd3fc;
            border-color: #7dd3fc;
        }
        .uifp-foot-hint {
            margin-left: auto;
            color: var(--uifp-faint);
            font-size: 10.5px;
            white-space: nowrap;
        }
        .uifp-root :focus-visible {
            outline: 2px solid var(--uifp-accent);
            outline-offset: 2px;
        }
    `;

    let ui = null;
    let session = null;
    let toastTimer = 0;
    let refreshQueued = false;

    install();

    function install() {
        window.addEventListener('keydown', onGlobalKeyDown, true);
        document.addEventListener('scroll', scheduleRefresh, { capture: true, passive: true });
        window.addEventListener('scroll', scheduleRefresh, { passive: true });
        window.addEventListener('resize', scheduleRefresh, true);

        try {
            if (typeof GM_registerMenuCommand === 'function') {
                GM_registerMenuCommand('UI 批注器：开始选取（Alt+Shift+P）', function() {
                    togglePicker();
                });
            }
        } catch (err) {
            // Menu registration is optional. The hotkey still works.
        }
    }

    // ---------------------------------------------------------------------
    // State and lifecycle
    // ---------------------------------------------------------------------

    function isPickMode() {
        return !!session && (session.mode === 'pick-target' || session.mode === 'pick-reference');
    }

    function togglePicker() {
        if (session) {
            closeSession();
        } else {
            startPicker('pick-target');
        }
    }

    function startPicker(mode) {
        ensureUi();
        if (!session) {
            session = { mode: mode, target: null, reference: null, hover: null, pointer: null };
            ui.note.value = '';
            ui.previewPre.textContent = '';
        } else {
            session.mode = mode;
            session.hover = null;
            session.pointer = null;
        }
        blurActiveElement();
        ui.host.style.display = 'block';
        renderMode();
        renderBoxes();
    }

    function beginPick(mode) {
        if (!session) return;
        session.mode = mode;
        session.hover = null;
        session.pointer = null;
        blurActiveElement();
        renderMode();
        renderBoxes();
    }

    function closeSession() {
        session = null;
        if (!ui) return;
        if (toastTimer) {
            clearTimeout(toastTimer);
            toastTimer = 0;
        }
        ui.note.value = '';
        ui.previewPre.textContent = '';
        ui.toast.hidden = true;
        ui.host.style.display = 'none';
    }

    function handleEscape() {
        if (!session) return;
        if (session.mode !== 'annotate') {
            if (session.target) {
                session.mode = 'annotate';
                session.hover = null;
                session.pointer = null;
                renderMode();
                renderBoxes();
                return;
            }
        }
        closeSession();
    }

    function acceptElement(el) {
        if (!session || !el) return;
        if (session.mode === 'pick-target') {
            session.target = el;
        } else if (session.mode === 'pick-reference') {
            session.reference = el;
        } else {
            return;
        }
        session.hover = null;
        session.pointer = null;
        session.mode = 'annotate';
        renderMode();
        renderBoxes();
        focusNote();
    }

    function focusNote() {
        if (!ui || !ui.note) return;
        try {
            ui.note.focus({ preventScroll: true });
        } catch (err) {
            ui.note.focus();
        }
    }

    function blurActiveElement() {
        const active = document.activeElement;
        if (active && typeof active.blur === 'function') {
            try {
                active.blur();
            } catch (err) {
                // ignore
            }
        }
    }

    // ---------------------------------------------------------------------
    // Rendering
    // ---------------------------------------------------------------------

    function renderMode() {
        if (!session) {
            if (ui) ui.host.style.display = 'none';
            return;
        }
        if (!ui) return;

        const picking = isPickMode();
        ui.host.style.display = 'block';
        ui.shield.hidden = !picking;
        ui.hint.hidden = !picking;
        ui.panel.hidden = picking;

        if (picking) {
            ui.hint.textContent = session.mode === 'pick-target'
                ? '选择目标元素 · 移动鼠标预览，点击确认 · Esc 取消'
                : '选择参照元素 · 移动鼠标预览，点击确认 · Esc 取消';
        } else {
            renderPanel();
        }
    }

    function renderPanel() {
        if (!ui || !session || !session.target) return;

        const ticket = buildTicket();
        ui.targetSelector.textContent = ticket.target.selector;
        ui.targetSelector.classList.remove('uifp-empty');
        ui.targetMeta.textContent = formatMeta(ticket.target);

        if (ticket.reference) {
            ui.referenceSelector.textContent = ticket.reference.selector;
            ui.referenceSelector.classList.remove('uifp-empty');
            ui.referenceMeta.textContent = formatMeta(ticket.reference);
            ui.clearReference.hidden = false;
            ui.pickReference.textContent = '重选';
            ui.referenceDiff.hidden = false;
            if (!ticket.styleDiff || ticket.styleDiff.length === 0) {
                ui.referenceDiff.textContent = '与参照的计算样式一致';
            } else {
                const names = ticket.styleDiff.slice(0, 6).map(function(diff) {
                    return diff.property;
                }).join('、');
                ui.referenceDiff.textContent = '与参照不同 ' + ticket.styleDiff.length + ' 项：' + names
                    + (ticket.styleDiff.length > 6 ? ' 等' : '');
            }
        } else {
            ui.referenceSelector.textContent = '未选择';
            ui.referenceSelector.classList.add('uifp-empty');
            ui.referenceMeta.textContent = '再选一个元素作为对照，可得到“与参照不同”的样式清单';
            ui.clearReference.hidden = true;
            ui.pickReference.textContent = '选择';
            ui.referenceDiff.hidden = true;
            ui.referenceDiff.textContent = '';
        }

        ui.previewPre.textContent = JSON.stringify(ticket, null, 2);
    }

    function renderBoxes() {
        if (!session || !ui) return;

        if (session.mode === 'pick-target') {
            placeBox(ui.targetBox, ui.targetTag, session.hover, '目标');
            hideBox(ui.referenceBox, ui.referenceTag);
        } else if (session.mode === 'pick-reference') {
            placeBox(ui.targetBox, ui.targetTag, session.target, '目标');
            placeBox(ui.referenceBox, ui.referenceTag, session.hover, '参照');
        } else {
            placeBox(ui.targetBox, ui.targetTag, session.target, '目标');
            placeBox(ui.referenceBox, ui.referenceTag, session.reference, '参照');
        }
    }

    function hideBox(box, tag) {
        box.hidden = true;
        tag.hidden = true;
    }

    function placeBox(box, tag, element, prefix) {
        if (!element || !element.isConnected) {
            hideBox(box, tag);
            return;
        }

        const rect = element.getBoundingClientRect();
        box.hidden = false;
        box.style.left = rect.left + 'px';
        box.style.top = rect.top + 'px';
        box.style.width = Math.max(rect.width, 1) + 'px';
        box.style.height = Math.max(rect.height, 1) + 'px';

        tag.hidden = false;
        tag.textContent = prefix + ' · ' + shortLabel(element) + ' · '
            + Math.round(rect.width) + '×' + Math.round(rect.height);

        const tagRect = tag.getBoundingClientRect();
        let left = rect.left;
        let top = rect.top - tagRect.height - 6;
        if (top < 4) top = rect.top + 6;
        if (top + tagRect.height > window.innerHeight - 4) {
            top = Math.max(4, window.innerHeight - tagRect.height - 4);
        }
        left = Math.min(Math.max(4, left), Math.max(4, window.innerWidth - tagRect.width - 4));
        tag.style.left = left + 'px';
        tag.style.top = top + 'px';
    }

    function scheduleRefresh() {
        if (refreshQueued || !session) return;
        refreshQueued = true;
        window.requestAnimationFrame(function() {
            refreshQueued = false;
            if (!session) return;
            if (isPickMode() && session.pointer) {
                const hovered = hitTestAt(session.pointer.x, session.pointer.y);
                if (hovered !== session.hover) session.hover = hovered;
            }
            renderBoxes();
        });
    }

    // ---------------------------------------------------------------------
    // DOM building (programmatic, no innerHTML: safe under Trusted Types)
    // ---------------------------------------------------------------------

    function makeNode(tagName, className, text) {
        const node = document.createElement(tagName);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function ensureUi() {
        if (ui) return;
        buildUi();
    }

    function buildUi() {
        const host = document.createElement('div');
        host.id = 'uifp-host';
        host.style.cssText = 'all: initial; display: block; position: fixed; inset: 0;'
            + ' pointer-events: none; z-index: 2147483647;';

        const shadow = host.attachShadow({ mode: 'open' });

        try {
            if (typeof CSSStyleSheet === 'function') {
                const sheet = new CSSStyleSheet();
                sheet.replaceSync(STYLE_TEXT);
                shadow.adoptedStyleSheets = [sheet];
            } else {
                throw new Error('Constructable stylesheets unavailable');
            }
        } catch (err) {
            // Fallback for older engines. Modern Tampermonkey targets hit the path above.
            const style = document.createElement('style');
            style.textContent = STYLE_TEXT;
            shadow.appendChild(style);
        }

        const root = makeNode('div', 'uifp-root');

        const shield = makeNode('div', 'uifp-shield');
        shield.hidden = true;

        const targetBox = makeNode('div', 'uifp-box uifp-box-target');
        targetBox.hidden = true;
        const referenceBox = makeNode('div', 'uifp-box uifp-box-reference');
        referenceBox.hidden = true;

        const targetTag = makeNode('div', 'uifp-tag uifp-tag-target');
        targetTag.hidden = true;
        const referenceTag = makeNode('div', 'uifp-tag uifp-tag-reference');
        referenceTag.hidden = true;

        const hint = makeNode('div', 'uifp-hint');
        hint.hidden = true;

        const toast = makeNode('div', 'uifp-toast');
        toast.hidden = true;
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');

        const panel = makeNode('section', 'uifp-panel');
        panel.hidden = true;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'false');
        panel.setAttribute('aria-label', 'UI 批注');

        const head = makeNode('div', 'uifp-head');
        const heading = makeNode('div', 'uifp-heading');
        heading.appendChild(makeNode('span', 'uifp-title', 'UI 批注'));
        heading.appendChild(makeNode('span', 'uifp-version', 'v' + VERSION));
        const closeButton = makeNode('button', 'uifp-icon', '×');
        closeButton.type = 'button';
        closeButton.setAttribute('data-action', 'close');
        closeButton.setAttribute('aria-label', '关闭');
        closeButton.title = '关闭 (Esc)';
        head.appendChild(heading);
        head.appendChild(closeButton);
        panel.appendChild(head);

        // Target block.
        const targetField = makeNode('div', 'uifp-field');
        const targetHead = makeNode('div', 'uifp-field-head');
        targetHead.appendChild(makeNode('span', 'uifp-label', '目标'));
        const targetReselect = makeNode('button', 'uifp-link', '重选');
        targetReselect.type = 'button';
        targetReselect.setAttribute('data-action', 'pick-target');
        targetReselect.title = '重新选择目标元素';
        targetHead.appendChild(targetReselect);
        const targetSelector = makeNode('code', 'uifp-selector');
        targetSelector.setAttribute('data-uifp', 'target-selector');
        const targetMeta = makeNode('div', 'uifp-meta');
        targetMeta.setAttribute('data-uifp', 'target-meta');
        targetField.appendChild(targetHead);
        targetField.appendChild(targetSelector);
        targetField.appendChild(targetMeta);
        panel.appendChild(targetField);

        // Reference block.
        const referenceField = makeNode('div', 'uifp-field');
        const referenceHead = makeNode('div', 'uifp-field-head');
        const referenceLabel = makeNode('span', 'uifp-label', '参照');
        const referenceOptional = makeNode('span', 'uifp-optional', '可选');
        referenceLabel.appendChild(referenceOptional);
        const referenceActions = makeNode('div', 'uifp-actions');
        const pickReference = makeNode('button', 'uifp-link', '选择');
        pickReference.type = 'button';
        pickReference.setAttribute('data-action', 'pick-reference');
        pickReference.title = '选择参照元素作为对照';
        const clearReference = makeNode('button', 'uifp-link', '清除');
        clearReference.type = 'button';
        clearReference.setAttribute('data-action', 'clear-reference');
        clearReference.hidden = true;
        referenceActions.appendChild(pickReference);
        referenceActions.appendChild(clearReference);
        referenceHead.appendChild(referenceLabel);
        referenceHead.appendChild(referenceActions);
        const referenceSelector = makeNode('code', 'uifp-selector uifp-empty', '未选择');
        referenceSelector.setAttribute('data-uifp', 'reference-selector');
        const referenceMeta = makeNode('div', 'uifp-meta');
        referenceMeta.setAttribute('data-uifp', 'reference-meta');
        const referenceDiff = makeNode('div', 'uifp-diff');
        referenceDiff.hidden = true;
        referenceDiff.setAttribute('data-uifp', 'reference-diff');
        referenceField.appendChild(referenceHead);
        referenceField.appendChild(referenceSelector);
        referenceField.appendChild(referenceMeta);
        referenceField.appendChild(referenceDiff);
        panel.appendChild(referenceField);

        // Note block.
        const noteLabel = makeNode('label', 'uifp-note-label', '想怎么改？');
        noteLabel.htmlFor = 'uifp-note';
        const note = makeNode('textarea', 'uifp-note');
        note.id = 'uifp-note';
        note.rows = 3;
        note.setAttribute('data-uifp', 'note');
        note.placeholder = '例如：和参照左对齐；padding-left 从 12 改成 8；字号不变';
        panel.appendChild(noteLabel);
        panel.appendChild(note);

        // Raw JSON preview (collapsed).
        const preview = makeNode('details', 'uifp-preview');
        preview.appendChild(makeNode('summary', '', '查看 JSON 快照'));
        const previewPre = makeNode('pre', 'uifp-pre');
        previewPre.setAttribute('data-uifp', 'preview');
        preview.appendChild(previewPre);
        panel.appendChild(preview);

        // Footer actions.
        const foot = makeNode('footer', 'uifp-foot');
        const copyMarkdown = makeNode('button', 'uifp-button uifp-button-primary', '复制批注');
        copyMarkdown.type = 'button';
        copyMarkdown.setAttribute('data-action', 'copy-markdown');
        copyMarkdown.title = '复制可直接粘贴给 AI 的 Markdown 批注（Ctrl+Enter）';
        const copyJson = makeNode('button', 'uifp-button', '复制 JSON');
        copyJson.type = 'button';
        copyJson.setAttribute('data-action', 'copy-json');
        const footHint = makeNode('span', 'uifp-foot-hint', 'Ctrl+Enter 复制 · Esc 关闭');
        foot.appendChild(copyMarkdown);
        foot.appendChild(copyJson);
        foot.appendChild(footHint);
        panel.appendChild(foot);

        root.appendChild(shield);
        root.appendChild(targetBox);
        root.appendChild(referenceBox);
        root.appendChild(targetTag);
        root.appendChild(referenceTag);
        root.appendChild(hint);
        root.appendChild(toast);
        root.appendChild(panel);
        shadow.appendChild(root);
        document.documentElement.appendChild(host);
        host.style.display = 'none';

        ui = {
            host: host,
            shadow: shadow,
            root: root,
            shield: shield,
            targetBox: targetBox,
            referenceBox: referenceBox,
            targetTag: targetTag,
            referenceTag: referenceTag,
            hint: hint,
            toast: toast,
            panel: panel,
            targetSelector: targetSelector,
            targetMeta: targetMeta,
            referenceSelector: referenceSelector,
            referenceMeta: referenceMeta,
            referenceDiff: referenceDiff,
            pickReference: pickReference,
            clearReference: clearReference,
            note: note,
            previewPre: previewPre,
            copyMarkdown: copyMarkdown,
            copyJson: copyJson
        };

        shield.addEventListener('pointermove', onShieldPointerMove);
        shield.addEventListener('pointerdown', stopPickEvent);
        shield.addEventListener('pointerup', stopPickEvent);
        shield.addEventListener('mousedown', stopPickEvent);
        shield.addEventListener('mouseup', stopPickEvent);
        shield.addEventListener('click', onShieldClick);
        shield.addEventListener('dblclick', stopPickEvent);
        shield.addEventListener('auxclick', stopPickEvent);
        shield.addEventListener('contextmenu', stopPickEvent);
        shield.addEventListener('dragstart', stopPickEvent);

        panel.addEventListener('click', onPanelClick);
        panel.addEventListener('pointerdown', function(event) {
            event.stopPropagation();
        });
    }

    // ---------------------------------------------------------------------
    // Event handlers
    // ---------------------------------------------------------------------

    function onGlobalKeyDown(event) {
        const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
        const fromUi = !!ui && path.indexOf(ui.host) !== -1;

        if (fromUi) {
            if (event.key === 'Escape') {
                event.preventDefault();
                handleEscape();
            } else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                copyTicket(false);
            }
            // The panel lives inside the page. Stop page-level hotkeys from
            // seeing our typing, but do not preventDefault: the textarea and
            // buttons still need their default typing/activation behaviour.
            event.stopImmediatePropagation();
            return;
        }

        if (event.repeat) return;

        if (event.key === 'Escape' && session) {
            event.preventDefault();
            event.stopImmediatePropagation();
            handleEscape();
            return;
        }

        if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey
            && event.code === HOTKEY_CODE) {
            event.preventDefault();
            event.stopImmediatePropagation();
            togglePicker();
        }
    }

    function onShieldPointerMove(event) {
        if (!session || !isPickMode()) return;
        event.stopPropagation();
        session.pointer = { x: event.clientX, y: event.clientY };
        const hovered = hitTestAt(event.clientX, event.clientY);
        if (hovered !== session.hover) {
            session.hover = hovered;
            renderBoxes();
        }
    }

    function stopPickEvent(event) {
        if (!session || !isPickMode()) return;
        event.stopPropagation();
        if (event.type === 'contextmenu' || event.type === 'dblclick' || event.type === 'auxclick') {
            event.preventDefault();
        }
    }

    function onShieldClick(event) {
        if (!session || !isPickMode()) return;
        event.preventDefault();
        event.stopPropagation();
        if (event.button !== 0) return;
        let el = hitTestAt(event.clientX, event.clientY);
        if (!el) el = session.hover;
        if (!el || isOwnUi(el)) return;
        acceptElement(el);
    }

    function onPanelClick(event) {
        const node = asElement(event.target);
        if (!node) return;
        const button = node.closest('[data-action]');
        if (!button || !ui.panel.contains(button)) return;
        event.preventDefault();
        event.stopPropagation();
        handleAction(button.getAttribute('data-action'));
    }

    function handleAction(action) {
        if (!session) return;
        switch (action) {
            case 'close':
                closeSession();
                break;
            case 'pick-target':
                beginPick('pick-target');
                break;
            case 'pick-reference':
                beginPick('pick-reference');
                break;
            case 'clear-reference':
                session.reference = null;
                renderPanel();
                renderBoxes();
                break;
            case 'copy-markdown':
                copyTicket(false);
                break;
            case 'copy-json':
                copyTicket(true);
                break;
            default:
                break;
        }
    }

    // ---------------------------------------------------------------------
    // Hover hit-testing
    // ---------------------------------------------------------------------

    function asElement(node) {
        return node && node.nodeType === 1 ? node : null;
    }

    function isOwnUi(node) {
        if (!ui || !node) return false;
        if (node === ui.host) return true;
        if (typeof node.getRootNode === 'function' && node.getRootNode() === ui.shadow) return true;
        try {
            return ui.host.contains(node);
        } catch (err) {
            return false;
        }
    }

    function hitTestAt(clientX, clientY) {
        if (typeof document.elementsFromPoint !== 'function') return null;
        const stack = document.elementsFromPoint(clientX, clientY);
        if (!stack) return null;
        for (let i = 0; i < stack.length; i++) {
            const el = stack[i];
            if (!el || el.nodeType !== 1) continue;
            if (isOwnUi(el)) continue;
            return el;
        }
        return null;
    }

    // ---------------------------------------------------------------------
    // Element snapshots and selectors
    // ---------------------------------------------------------------------

    function round(value) {
        return Math.round(value * 100) / 100;
    }

    function clip(value, maxLength) {
        const text = String(value == null ? '' : value);
        if (text.length <= maxLength) return text;
        return text.slice(0, maxLength - 1) + '…';
    }

    function cssEscape(value) {
        if (window.CSS && typeof window.CSS.escape === 'function') {
            return window.CSS.escape(value);
        }
        return String(value).replace(/[^a-zA-Z0-9_-]/g, function(ch) {
            return '\\' + ch;
        });
    }

    function escapeAttributeValue(value) {
        return String(value)
            .replace(/\\/g, '\\\\')
            .replace(/"/g, '\\"')
            .replace(/\n/g, '\\a ');
    }

    function isUniqueSelector(selector, element) {
        try {
            const matches = document.querySelectorAll(selector);
            return matches.length === 1 && matches[0] === element;
        } catch (err) {
            return false;
        }
    }

    function attributeSelector(element, attribute) {
        const value = element.getAttribute(attribute);
        if (!value || value.length > 120) return null;
        return element.localName + '[' + attribute + '="' + escapeAttributeValue(value) + '"]';
    }

    function uniqueSelector(element) {
        if (!element || element.nodeType !== 1) return '';
        if (element === document.documentElement) return 'html';
        if (element === document.body) return 'body';

        for (let i = 0; i < TEST_ATTRIBUTES.length; i++) {
            const candidate = attributeSelector(element, TEST_ATTRIBUTES[i]);
            if (candidate && isUniqueSelector(candidate, element)) return candidate;
        }

        if (element.id) {
            const candidate = '#' + cssEscape(element.id);
            if (isUniqueSelector(candidate, element)) return candidate;
        }

        const aria = attributeSelector(element, 'aria-label');
        if (aria && isUniqueSelector(aria, element)) return aria;

        if (element.classList && element.classList.length > 0) {
            const classes = Array.prototype.slice.call(element.classList, 0, 4);
            for (let count = classes.length; count >= 2; count--) {
                const candidate = element.localName + '.'
                    + classes.slice(0, count).map(cssEscape).join('.');
                if (isUniqueSelector(candidate, element)) return candidate;
            }
        }

        // Walk up, adding a readable ancestor path until it is unique.
        const parts = [];
        let current = element;
        while (current && current.nodeType === 1 && current !== document.documentElement) {
            let anchored = false;

            if (current.id) {
                const idSelector = '#' + cssEscape(current.id);
                if (isUniqueSelector(idSelector, current)) {
                    parts.unshift(idSelector);
                    const combined = parts.join(' > ');
                    if (isUniqueSelector(combined, element)) return combined;
                    anchored = true;
                }
            }

            if (!anchored) {
                for (let i = 0; i < TEST_ATTRIBUTES.length; i++) {
                    const attribute = attributeSelector(current, TEST_ATTRIBUTES[i]);
                    if (attribute && isUniqueSelector(attribute, current)) {
                        parts.unshift(attribute);
                        anchored = true;
                        break;
                    }
                }
                if (anchored) {
                    const combined = parts.join(' > ');
                    if (isUniqueSelector(combined, element)) return combined;
                }
            }

            if (!anchored) {
                let part = current.localName;
                const parent = current.parentElement;
                if (parent) {
                    const sameTag = Array.prototype.filter.call(parent.children, function(child) {
                        return child.localName === current.localName;
                    });
                    if (sameTag.length > 1) {
                        part += ':nth-of-type(' + (sameTag.indexOf(current) + 1) + ')';
                    }
                }
                parts.unshift(part);
                const selector = parts.join(' > ');
                if (isUniqueSelector(selector, element)) return selector;
                current = parent;
                continue;
            }

            current = current.parentElement;
        }

        return parts.join(' > ') || element.localName;
    }

    function makeSnapshot(element) {
        const rect = element.getBoundingClientRect();
        const computed = window.getComputedStyle(element);
        const styles = {};
        for (let i = 0; i < STYLE_PROPERTIES.length; i++) {
            const property = STYLE_PROPERTIES[i];
            styles[property] = clip(computed.getPropertyValue(property).trim(), MAX_STYLE_VALUE);
        }

        const rawText = typeof element.innerText === 'string' ? element.innerText : element.textContent;
        const text = String(rawText || '').replace(/\s+/g, ' ').trim();
        const rawHtml = String(element.outerHTML || '').replace(/\s+/g, ' ').trim();

        return {
            selector: uniqueSelector(element),
            tag: element.localName,
            rect: {
                x: round(rect.left),
                y: round(rect.top),
                width: round(rect.width),
                height: round(rect.height)
            },
            text: clip(text, MAX_TEXT),
            html: clip(rawHtml, MAX_HTML),
            htmlTruncated: rawHtml.length > MAX_HTML,
            styles: styles
        };
    }

    function diffStyles(targetStyles, referenceStyles) {
        const diffs = [];
        for (let i = 0; i < STYLE_PROPERTIES.length; i++) {
            const property = STYLE_PROPERTIES[i];
            if (targetStyles[property] !== referenceStyles[property]) {
                diffs.push({
                    property: property,
                    target: targetStyles[property],
                    reference: referenceStyles[property]
                });
            }
        }
        return diffs;
    }

    function buildTicket() {
        const target = makeSnapshot(session.target);
        const reference = session.reference ? makeSnapshot(session.reference) : null;
        const styleDiff = reference ? diffStyles(target.styles, reference.styles) : null;

        return {
            schema: 'ui-feedback-picker/1',
            capturedAt: new Date().toISOString(),
            page: {
                url: location.href,
                title: document.title,
                viewport: {
                    width: window.innerWidth,
                    height: window.innerHeight,
                    dpr: window.devicePixelRatio || 1
                },
                scroll: {
                    x: Math.round(window.scrollX),
                    y: Math.round(window.scrollY)
                },
                inFrame: window.top !== window
            },
            note: ui && ui.note ? ui.note.value.trim() : '',
            target: target,
            reference: reference,
            styleDiff: styleDiff
        };
    }

    function formatMeta(snapshot) {
        const rect = snapshot.rect;
        let text = round(rect.width) + ' × ' + round(rect.height)
            + ' · x ' + round(rect.x) + ' · y ' + round(rect.y);
        if (snapshot.text) text += ' · “' + clip(snapshot.text, 24) + '”';
        return text;
    }

    function shortLabel(element) {
        let label = element.localName;
        if (element.id) {
            label += '#' + element.id;
        } else if (element.classList && element.classList.length > 0) {
            label += '.' + Array.prototype.slice.call(element.classList, 0, 2).join('.');
        }
        return clip(label, 32);
    }

    // ---------------------------------------------------------------------
    // Clipboard and tickets
    // ---------------------------------------------------------------------

    function copyText(text) {
        try {
            if (typeof GM_setClipboard === 'function') {
                GM_setClipboard(text, 'text');
                return true;
            }
        } catch (err) {
            // Try the next transport.
        }

        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
                navigator.clipboard.writeText(text).catch(function() {
                    legacyCopy(text);
                });
                return true;
            }
        } catch (err) {
            // Try the legacy path.
        }

        return legacyCopy(text);
    }

    function legacyCopy(text) {
        const holder = document.createElement('textarea');
        holder.value = text;
        holder.setAttribute('readonly', '');
        holder.style.cssText = 'position: fixed; top: 0; left: -9999px; opacity: 0;';
        (document.body || document.documentElement).appendChild(holder);
        holder.select();
        let ok = false;
        try {
            ok = document.execCommand('copy');
        } catch (err) {
            ok = false;
        }
        holder.remove();
        return ok;
    }

    function showToast(message) {
        if (!ui) return;
        ui.toast.textContent = message;
        ui.toast.hidden = false;
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function() {
            if (ui) ui.toast.hidden = true;
            toastTimer = 0;
        }, 2200);
    }

    function copyTicket(asJson) {
        if (!session || !session.target) return;

        if (!session.target.isConnected) {
            showToast('目标元素已不在页面中，请重新选择');
            return;
        }
        if (session.reference && !session.reference.isConnected) {
            showToast('参照元素已不在页面中，请重选参照');
            return;
        }

        const ticket = buildTicket();
        const text = asJson ? JSON.stringify(ticket, null, 2) : buildMarkdown(ticket);
        const ok = copyText(text);
        if (!ok) {
            showToast('复制失败：展开“查看 JSON 快照”后可手动复制');
            return;
        }
        showToast(asJson
            ? '已复制 JSON 快照（' + text.length + ' 字符）'
            : '已复制批注（' + text.length + ' 字符），粘贴给 AI 即可');
    }

    function codeSpan(value) {
        const text = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
        let longest = 0;
        const runs = text.match(/`+/g) || [];
        for (let i = 0; i < runs.length; i++) {
            if (runs[i].length > longest) longest = runs[i].length;
        }
        if (longest === 0) return '`' + text + '`';
        const fence = new Array(longest + 2).join('`');
        return fence + ' ' + text + ' ' + fence;
    }

    function fenced(value, language) {
        const text = String(value == null ? '' : value);
        let longest = 0;
        const runs = text.match(/`+/g) || [];
        for (let i = 0; i < runs.length; i++) {
            if (runs[i].length > longest) longest = runs[i].length;
        }
        const fence = new Array(Math.max(3, longest + 1) + 1).join('`');
        return fence + (language || '') + '\n' + text + '\n' + fence;
    }

    function buildMarkdown(ticket) {
        const lines = [];
        const target = ticket.target;
        const reference = ticket.reference;

        lines.push('# UI 批注');
        lines.push('');
        lines.push('## 备注（我想怎么改）');
        lines.push(ticket.note || '（未填写备注）');
        lines.push('');
        lines.push('## 目标元素');
        lines.push('- selector: ' + codeSpan(target.selector));
        lines.push('- 标签: ' + codeSpan(target.tag));
        lines.push('- 视口盒子 (width×height at x,y): '
            + target.rect.width + '×' + target.rect.height
            + ' @ (' + target.rect.x + ', ' + target.rect.y + ')');
        lines.push('- 文本: ' + (target.text ? codeSpan(target.text) : '（空）'));
        lines.push('- HTML' + (target.htmlTruncated ? '（已截断）' : '') + ':');
        lines.push(fenced(target.html, 'html'));

        if (reference) {
            lines.push('');
            lines.push('## 参照元素');
            lines.push('- selector: ' + codeSpan(reference.selector));
            lines.push('- 标签: ' + codeSpan(reference.tag));
            lines.push('- 视口盒子 (width×height at x,y): '
                + reference.rect.width + '×' + reference.rect.height
                + ' @ (' + reference.rect.x + ', ' + reference.rect.y + ')');
            lines.push('- 文本: ' + (reference.text ? codeSpan(reference.text) : '（空）'));
            lines.push('- HTML' + (reference.htmlTruncated ? '（已截断）' : '') + ':');
            lines.push(fenced(reference.html, 'html'));
        }

        lines.push('');
        lines.push('## 目标计算样式');
        const cssLines = STYLE_PROPERTIES.map(function(property) {
            return property + ': ' + target.styles[property] + ';';
        });
        lines.push(fenced(cssLines.join('\n'), 'css'));

        if (reference) {
            lines.push('');
            lines.push('## 与参照不同的样式（目标 → 参照）');
            if (!ticket.styleDiff || ticket.styleDiff.length === 0) {
                lines.push('（完全一致）');
            } else {
                for (let i = 0; i < ticket.styleDiff.length; i++) {
                    const diff = ticket.styleDiff[i];
                    lines.push('- ' + diff.property + ': ' + diff.target + ' → ' + diff.reference);
                }
            }
        }

        lines.push('');
        lines.push('## 页面');
        lines.push('- URL: ' + ticket.page.url);
        lines.push('- 标题: ' + ticket.page.title);
        lines.push('- 视口: ' + ticket.page.viewport.width + '×' + ticket.page.viewport.height
            + ' @' + ticket.page.viewport.dpr + 'x');
        lines.push('- 滚动: x=' + ticket.page.scroll.x + ', y=' + ticket.page.scroll.y
            + (ticket.page.inFrame ? '（iframe 内）' : ''));
        lines.push('- 采集时间: ' + ticket.capturedAt);
        lines.push('');
        lines.push('---');
        lines.push('请按 selector 定位元素，按“备注”修改；有参照元素时，把参照的对应样式/位置视为期望值，未提到的属性保持不变。');
        lines.push('');

        return lines.join('\n');
    }
})();
