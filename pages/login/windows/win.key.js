import { TSheet } from "/javascript/core/sheet/sheet.js";
import { el } from "/javascript/modules/tun.dom.js";
import { linkToShikimori } from "../modules/mod.auth.js";

/**
 * Окно «Ключ авторизации» для тестового адреса: Shikimori сюда не возвращает,
 * поэтому ключ копируют у него и вставляют сюда. Подходит и весь адрес с ?code=.
 */

const CSS = ['/style/sheet/css/sheet.css', '/pages/login/styles/css/win.key.css'];

let opened = null;
let styles = null;

/** Стили приходят вместе с окном */
const loadStyles = () => styles ??= Promise.all(CSS.map((href) => new Promise((resolve) => {
    const link = el('link', { rel: 'stylesheet', href });
    link.addEventListener('load', resolve);
    link.addEventListener('error', resolve);
    document.head.append(link);
})));

/** @returns {Promise<string | null>} ключ; null — окно закрыли */
export async function openKey() {
    await loadStyles();
    opened ??= createKey();
    return opened.open();
}

function createKey() {
    let link = null;
    let settle = null;
    let key = null;

    const close = el('button', { type: 'button', className: 'ts-x' });
    const field = el('textarea', { rows: 1, enterKeyHint: 'go', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'Вставь ключ с Shikimori' });
    const note = el('p', { className: 'tip-note' });
    const get = el('button', { type: 'button', textContent: 'Получить ключ' });
    const go = el('button', { type: 'button', className: 'tip-go', textContent: 'Войти' });

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: 'key-title', textContent: 'Ключ авторизации' }), el('span', { textContent: 'Локальная версия' })), close),
        el('div', { className: 'ts-body' }, field, note),
        el('div', { className: 'ts-dock -capsule' }, el('div', { className: 'ts-cap' }, get, go)));
    const root = el('div', { className: 'tsheet tip-sheet key-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6.4 4.3 12 9.9l5.6-5.6 2.1 2.1-5.6 5.6 5.6 5.6-2.1 2.1-5.6-5.6-5.6 5.6-2.1-2.1L9.9 12 4.3 6.4z"/></svg>';
    close.setAttribute('aria-label', 'Закрыть');
    field.setAttribute('aria-label', 'Ключ авторизации');
    note.setAttribute('role', 'alert');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'key-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'fit', desk: 'dialog' });

    /** Из вставленного адреса берётся только код */
    function typed() {
        const text = field.value.trim();
        return /[?&]code=([^&#\s]+)/.exec(text)?.[1] ?? text;
    }

    function draw() {
        field.style.height = 'auto';
        if (field.scrollHeight) field.style.height = `${field.scrollHeight + 2}px`;
        go.disabled = !typed();
    }

    /** Ссылка нужна до нажатия: после ожидания Safari не даёт открыть вкладку */
    async function prepare() {
        get.disabled = true;
        note.textContent = '';

        try {
            link = await linkToShikimori();
        } catch {
            note.textContent = 'Ссылка на Shikimori не пришла. Нажми «Получить ключ» ещё раз.';
        } finally {
            get.disabled = false;
        }
    }

    function submit() {
        if (!typed()) return;
        key = typed();
        win.hide();
    }

    get.addEventListener('click', () => link ? window.open(link, '_blank')?.focus() : prepare());
    go.addEventListener('click', submit);
    close.addEventListener('click', () => win.hide());

    field.addEventListener('input', () => {
        if (/\s/.test(field.value)) field.value = field.value.replace(/\s+/g, '');
        draw();
    });
    field.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        submit();
    });

    win.on('hide', () => {
        settle?.(key);
        settle = null;
    });

    return {
        open() {
            key = null;
            field.value = '';
            if (!link) prepare();

            const answer = new Promise((resolve) => { settle = resolve; });
            win.show();
            draw();
            field.focus({ preventScroll: true });
            return answer;
        }
    };
}
