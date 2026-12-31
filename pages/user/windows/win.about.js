import { TSheet } from "/javascript/core/sheet/sheet.js";
import { swapCapsule } from "/javascript/modules/tun.capsule.js";
import { Island } from "/javascript/modules/tun.island.js";
import { icon } from "../header/header.icons.js";
import { el } from "../modules/mod.dom.js";

/**
 * Окно «О себе»: текст, который увидят в профиле. Выглядит как «Порекомендовать аниме», стили общие.
 */

/** Сколько знаков принимает сервер */
const MAX = 300;

let opened = null;

/** @param {ReturnType<import('../modules/mod.source.js').profileSource>} source */
export function openAbout(source) {
    opened ??= createAbout(source);
    return opened.open();
}

function createAbout(source) {
    let busy = false;
    let off = null;

    /** Начатый и не сохранённый текст остаётся, если окно закрыли */
    let typed = false;

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const count = el('span');
    const field = el('textarea', { rows: 1, autocomplete: 'off', placeholder: 'Например: люблю фэнтези и короткие истории, порекомендуйте что-нибудь до 13 серий' });
    const note = el('p', { className: 'tip-note' });

    const drop = el('button', { type: 'button', className: 'tip-drop' }, icon('trash'));
    const go = el('button', { type: 'button', className: 'tip-go', textContent: 'Сохранить' });
    const main = el('div', { className: 'ts-cap' }, drop, go);
    const no = el('button', { type: 'button', className: '-on', textContent: 'Отмена' });
    const yes = el('button', { type: 'button', className: '-red', textContent: 'Удалить' });
    const ask = el('div', { className: 'ts-cap', hidden: true }, el('span', { textContent: 'Удалить текст?' }), no, yes);

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: 'ab-title', textContent: 'О себе' }), count), close),
        el('div', { className: 'ts-body' }, field, note),
        el('div', { className: 'ts-dock -capsule' }, main, ask));
    const root = el('div', { className: 'tsheet tip-sheet ab-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    drop.setAttribute('aria-label', 'Удалить текст');
    field.setAttribute('aria-label', 'О себе');
    note.setAttribute('role', 'alert');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-labelledby', 'ab-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'fit', desk: 'dialog' });

    const saved = () => source.hub.data?.about ?? '';
    const text = () => field.value.trim();
    // Как на сервере: эмодзи — один знак
    const size = () => [...text()].length;

    /** Поле высотой с текст */
    function grow() {
        field.style.height = 'auto';
        if (field.scrollHeight) field.style.height = `${field.scrollHeight + 2}px`;
    }

    function draw() {
        count.textContent = `${size()} из ${MAX}`;
        count.classList.toggle('-over', size() > MAX);
        if (busy) return;

        drop.hidden = !saved();
        go.disabled = !source.hub.data || size() > MAX || text() === saved();
    }

    function askDrop(on) {
        const [from, to] = on ? [main, ask] : [ask, main];
        if (!to.hidden) return;

        const width = from.offsetWidth;
        from.hidden = true;
        to.hidden = false;
        swapCapsule(from, to, width);
    }

    function put(value) {
        field.value = value;
        grow();
    }

    async function send(button, wait, about) {
        if (busy) return;

        const label = button.textContent;

        busy = true;
        note.textContent = '';
        button.textContent = wait;
        field.readOnly = true;
        for (const x of [drop, go, no, yes]) x.disabled = true;

        try {
            await source.save({ about });
            typed = false;
            put(about);
            if (win.showed) await win.hide();
        } catch (err) {
            console.error('[about]', err);
            typed = text() !== saved();
            note.textContent = err?.errors?.length ? err.errors.map((x) => x.msg).join(' ') : 'Не сохранилось. Проверь связь и попробуй ещё раз.';
            if (win.showed) note.scrollIntoView({ block: 'nearest' });
            else Island.show({ tone: 'warn', icon: 'alert', title: 'Не сохранилось', info: 'О себе', timeout: 5000 });
        } finally {
            busy = false;
            button.textContent = label;
            field.readOnly = false;
            for (const x of [drop, no, yes]) x.disabled = false;
            askDrop(false);
            draw();
        }
    }

    // Стёрли всё и сохраняют — это удаление
    go.addEventListener('click', () => text() ? send(go, 'Сохраняем…', text()) : drop.click());
    drop.addEventListener('click', () => { askDrop(true); no.focus({ preventScroll: true }); });
    no.addEventListener('click', () => { askDrop(false); drop.focus({ preventScroll: true }); });
    yes.addEventListener('click', () => send(yes, 'Удаляем…', ''));

    field.addEventListener('input', () => {
        typed = text() !== saved();
        note.textContent = '';
        grow();
        draw();
    });

    close.addEventListener('click', () => win.hide());
    win.on('hide', () => { off?.(); off = null; });

    return {
        async open() {
            if (win.showed) return;

            note.textContent = '';
            askDrop(false);

            off = source.hub.watch(() => {
                if (!typed && !busy) put(saved());
                draw();
            });
            draw();

            const showing = win.show();
            grow();
            // С текстом курсор ставит сам человек: сначала его читают
            if (!field.value) field.focus({ preventScroll: true });
            await showing;
        }
    };
}
