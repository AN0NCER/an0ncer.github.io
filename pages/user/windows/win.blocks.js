import { TSheet } from "/javascript/core/sheet/sheet.js";
import { Island } from "/javascript/modules/tun.island.js";
import { icon } from "../header/header.icons.js";
import { blockTitle } from "../modules/mod.blocks.js";
import { hasSides } from "../modules/mod.columns.js";
import { el } from "../modules/mod.dom.js";
import { reason } from "../modules/mod.field.js";
import { dragRow } from "../modules/mod.sort.js";
import { WHO } from "../modules/mod.who.js";

/**
 * Окно «Блоки профиля»: порядок, показать или скрыть, кто видит. Сохраняется само.
 */

/** Ждём следующего изменения, чтобы отправить их вместе */
const PAUSE = 800;

/** Сервер принимает не больше 20 сохранений в минуту */
const EVERY = 3200;

let opened = null;

/**
 * @param {ReturnType<import('../modules/mod.source.js').profileSource>} source
 * @param {string} [id] - сразу раскрыть этот блок
 */
export function openBlocks(source, id) {
    opened ??= createBlocks(source);
    return opened.open(id);
}

/** @typedef {{ id: string, on: boolean, wide: boolean, bare: boolean, who: 'all' | 'friends' | 'me' }} TItem */

function createBlocks(source) {
    /** Все блоки, и те, которых на странице ещё нет: их места сохраняются @type {TItem[]} */
    let draft = [];
    let unfolded = null;

    let dirty = false;
    let sending = false;
    let timer = 0;
    let sentAt = 0;

    const known = () => draft.filter((x) => blockTitle(x.id));
    const text = (blocks) => JSON.stringify(blocks.map(({ id, on, wide, who }) => [id, on, wide, who]));

    /* ---------- разметка ---------- */

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const note = el('p', { className: 'lk-note' });
    const list = el('div', { className: 'bw-list' });
    const said = el('p', { className: 'bw-said' });
    const body = el('div', { className: 'ts-body' }, list,
        el('p', { className: 'nw-hint', textContent: 'Блоки скрываются только в Tunime. Вашу историю, друзей, достижения и любимое по-прежнему видно на Shikimori.' }),
        said);
    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: 'bw-title', textContent: 'Блоки профиля' }), el('span', { textContent: 'Изменения сохраняются сами' })), close),
        note, body);
    const root = el('div', { className: 'tsheet nw-sheet bw-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    note.setAttribute('role', 'alert');
    said.setAttribute('role', 'status');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'bw-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'side' });

    /* ---------- строка ---------- */

    function row(item) {
        const name = blockTitle(item.id);
        const open = unfolded === item.id;

        const grab = el('button', { type: 'button', className: 'bw-grab' }, el('i'));
        grab.dataset.tsNodrag = '';
        grab.setAttribute('aria-label', `Переставить: ${name}. Стрелки вверх и вниз`);

        const who = el('button', { type: 'button', className: 'bw-name' }, el('b', { textContent: name }),
            el('small', {}, icon(item.on ? WHO[item.who].sign : 'lock'), `${item.on ? WHO[item.who].text : 'Скрыт'}${item.wide ? '' : ' · сбоку'}`, el('i')));
        who.setAttribute('aria-expanded', String(open));
        who.addEventListener('click', () => {
            unfolded = open ? null : item.id;
            draw();
            focus(item.id, '.bw-name');
        });

        const on = el('button', { type: 'button', className: 'lk-switch' }, el('i'));
        on.setAttribute('role', 'switch');
        on.setAttribute('aria-checked', String(item.on));
        on.setAttribute('aria-label', `Показывать: ${name}`);
        on.addEventListener('click', () => change(item.id, { on: !item.on }, '.lk-switch'));

        const node = el('div', { className: `bw-row${item.on ? '' : ' -off'}` }, el('div', { className: 'bw-line' }, grab, who, on), open ? options(item, name) : null);
        node.dataset.id = item.id;

        grab.addEventListener('pointerdown', (e) => drag(e, node, item.id));
        grab.addEventListener('keydown', (e) => {
            const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
            if (!step) return;

            e.preventDefault();
            move(item.id, step, '.bw-grab');
        });
        return node;
    }

    /** Соседи, мимо которых двигают кнопками: на ПК у широкой и боковых колонок свой порядок */
    const peers = (item) => known().filter((x) => !hasSides() || x.wide === item.wide);

    /** Раскрытое: кто видит, место и перестановка без перетаскивания */
    function options(item, name) {
        const choices = el('div', {}, Object.entries(WHO).map(([key, { title, info }]) => {
            const button = el('button', { type: 'button', className: 'nw-choice' }, el('i'), el('span', {}, title, el('small', { textContent: info })));
            button.dataset.who = key;
            button.setAttribute('role', 'radio');
            button.setAttribute('aria-checked', String(item.who === key));
            // Кого пускать, выбирают у показанного блока: выбор его и показывает
            button.addEventListener('click', () => change(item.id, { who: key, on: true }, `[data-who="${key}"]`));
            return button;
        }));
        choices.setAttribute('role', 'radiogroup');
        choices.setAttribute('aria-label', `Кто видит: ${name}`);

        const places = el('div', { className: 'lk-chips bw-place' }, [[true, 'Посередине'], [false, 'Сбоку']].map(([wide, label]) => {
            const button = el('button', { type: 'button', textContent: label });
            button.dataset.wide = wide;
            button.setAttribute('aria-pressed', String(item.wide === wide));
            button.addEventListener('click', () => change(item.id, { wide }, `[data-wide="${wide}"]`));
            return button;
        }));
        places.setAttribute('role', 'group');
        places.setAttribute('aria-label', `Место на широком экране: ${name}`);

        const near = peers(item);
        const at = near.findIndex((x) => x.id === item.id);
        const step = (label, by, off) => {
            const button = el('button', { type: 'button', className: 'button -plain', textContent: label, disabled: off });
            button.dataset.by = by;
            button.addEventListener('click', () => move(item.id, by, `[data-by="${by}"]`));
            return button;
        };

        const more = item.id === 'now' ? el('button', { type: 'button', className: 'button -plain', textContent: 'Скрыть отдельные аниме' }) : null;
        more?.addEventListener('click', async () => {
            const [{ openNow }] = await Promise.all([import('./win.now.js'), win.hide()]);
            openNow(source);
        });

        return el('div', { className: 'bw-more' }, choices,
            el('p', { className: 'bw-label', textContent: 'Место на планшете и компьютере' }), places,
            el('div', { className: 'bw-steps' }, step('Поднять выше', -1, at === 0), step('Опустить ниже', 1, at === near.length - 1), more));
    }

    const draw = () => list.replaceChildren(...known().map(row));

    /** Строки пересобираются: вернуть фокус туда, где он был */
    const focus = (id, selector) => {
        const node = list.querySelector(`[data-id="${id}"] ${selector}`);
        (node?.disabled ? list.querySelector(`[data-id="${id}"] .bw-name`) : node)?.focus({ preventScroll: true });
    };

    /* ---------- изменить ---------- */

    function change(id, patch, selector) {
        draft = draft.map((x) => x.id === id ? { ...x, ...patch } : x);
        draw();
        focus(id, selector);
        later();
    }

    /** Новый порядок видимых в окне; остальные блоки остаются на своих местах */
    function arrange(ids) {
        const items = new Map(draft.map((x) => [x.id, x]));
        const next = [...ids];
        draft = draft.map((x) => blockTitle(x.id) ? items.get(next.shift()) : x);
    }

    function move(id, step, selector) {
        const ids = known().map((x) => x.id);
        const near = peers(draft.find((x) => x.id === id));
        const next = near[near.findIndex((x) => x.id === id) + step];
        if (!next) return;

        const from = ids.indexOf(id);
        const to = ids.indexOf(next.id);

        ids.splice(to, 0, ...ids.splice(from, 1));
        arrange(ids);
        draw();
        focus(id, selector);
        list.querySelector(`[data-id="${id}"]`).scrollIntoView({ block: 'nearest' });
        said.textContent = `${blockTitle(id)}: ${to + 1} из ${ids.length}`;
        later();
    }

    function drag(e, node, id) {
        if (e.button > 0 || !e.isPrimary) return;

        // Раскрытая мешает двигать
        if (unfolded) {
            unfolded = null;
            for (const x of list.querySelectorAll('.bw-more')) x.remove();
        }

        dragRow(e, node, {
            list, body, root,
            done(from, to) {
                if (to !== from) {
                    const ids = known().map((x) => x.id);
                    ids.splice(to, 0, ...ids.splice(from, 1));
                    arrange(ids);
                    later();
                }

                draw();
                focus(id, '.bw-grab');
            }
        });
    }

    /* ---------- сохранить ---------- */

    function later() {
        note.textContent = '';
        dirty = true;
        clearTimeout(timer);
        timer = setTimeout(send, Math.max(PAUSE, sentAt + EVERY - Date.now()));
    }

    /** По одному: опоздавший ответ не вернёт прежнее */
    async function send() {
        clearTimeout(timer);
        if (sending || !dirty) return;

        dirty = false;
        if (text(draft) === text(source.hub.data.blocks)) return;

        sending = true;
        sentAt = Date.now();

        try {
            await source.save({ blocks: draft });
        } catch (err) {
            console.error('[blocks]', err);

            // Поверх уже изменили снова: отправим вместе с этим
            if (!dirty) {
                draft = source.hub.data.blocks;
                draw();
                if (win.showed) note.textContent = err.errors?.length ? reason(err) : 'Не сохранилось, всё осталось как было. Проверьте связь и попробуйте ещё раз.';
                else Island.show({ tone: 'warn', icon: 'alert', title: 'Не сохранилось', info: 'Блоки профиля', timeout: 5000 });
            }
        } finally {
            sending = false;
        }

        if (dirty) later();
    }

    close.addEventListener('click', () => win.hide());

    // Ушли из окна или со страницы — ждать больше нечего
    win.on('hide', send);
    document.addEventListener('visibilitychange', () => { if (document.hidden) send(); });

    return {
        async open(id = null) {
            if (win.showed || !source.hub.data) return;

            if (!sending && !dirty) draft = source.hub.data.blocks;
            unfolded = id;
            note.textContent = '';
            said.textContent = '';
            draw();

            const showing = win.show();
            body.scrollTop = 0;
            if (id) list.querySelector(`[data-id="${id}"]`)?.scrollIntoView({ block: 'center' });
            await showing;
        }
    };
}
