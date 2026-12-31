import { TSheet } from "/javascript/core/sheet/sheet.js";
import { ADVICE_MAX, orderAdvices } from "/javascript/modules/tun.advice.js";
import { Island } from "/javascript/modules/tun.island.js";
import { openAdvice } from "/javascript/windows/advice/win.advice.js";
import { icon } from "../header/header.icons.js";
import { adviceCard, ownAdviceCard } from "../modules/mod.advice.js";
import { el, p } from "../modules/mod.dom.js";
import { dragRow } from "../modules/mod.sort.js";

/**
 * Окно со всеми советами. Владелец открывает совет, чтобы изменить или удалить, и переставляет их, гость открывает аниме.
 */

let opened = null;

/** @param {ReturnType<import('../modules/mod.source.js').profileSource>} source */
export function openAdvices(source) {
    opened ??= createAdvices(source);
    return opened.open();
}

function createAdvices(source) {
    let offs = [];
    let dragging = false;

    /** Слова и кадр первых советов: вернули аниме наверх — вернулись и они @type {Map<number, { comment: string | null, shot: number | null }>} */
    const words = new Map();

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const count = el('span');
    const list = el('div', { className: 'rc-list' });
    const said = el('p', { className: 'bw-said' });
    const note = el('p', { className: 'lk-note' });
    const body = el('div', { className: 'ts-body' }, list, said);
    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: 'rs-title', textContent: source.mine ? 'Мои рекомендации' : 'Рекомендует посмотреть' }), count), close),
        note, body);
    const root = el('div', { className: 'tsheet fv-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    note.setAttribute('role', 'alert');
    said.setAttribute('role', 'status');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'rs-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'dialog' });

    const edit = (id) => {
        const { title, poster } = source.titles.of(id);
        openAdvice({ id, title, poster, score: source.scoreOf(id) });
    };

    function card(advice, count) {
        if (!source.mine) return adviceCard(advice, source);

        const { id } = advice;
        const grab = count > 1 ? el('button', { type: 'button', className: 'bw-grab' }, el('i')) : null;
        const node = ownAdviceCard(advice, source, { edit: () => edit(id), grab });
        if (!grab) return node;

        grab.dataset.tsNodrag = '';
        grab.setAttribute('aria-label', `Переставить: ${source.titles.of(id).title ?? 'аниме'}. Стрелки вверх и вниз`);
        grab.addEventListener('pointerdown', (e) => {
            dragging = dragRow(e, node, {
                list, body, root,
                done(from, to) {
                    dragging = false;
                    if (to !== from) move(from, to);
                    draw();
                }
            }) || dragging;
        });
        grab.addEventListener('keydown', (e) => {
            const step = { ArrowUp: -1, ArrowDown: 1 }[e.key];
            if (!step || dragging) return;

            e.preventDefault();
            const from = source.recs.data.findIndex((x) => x.id === id);
            const to = from + step;
            if (to < 0 || to >= source.recs.data.length) return;

            move(from, to);
            said.textContent = `${source.titles.of(id).title}: ${to + 1} из ${count}`;
        });
        return node;
    }

    async function move(from, to) {
        const next = [...source.recs.data];
        next.splice(to, 0, ...next.splice(from, 1));

        note.textContent = '';
        try {
            await orderAdvices(source.uid, next.map((x, i) => ({ ...x, comment: null, shot: null, ...(i === 0 && words.get(x.id)) })));
        } catch (err) {
            console.error('[advice] order', err);
            if (win.showed) note.textContent = 'Порядок не сохранился, всё осталось как было.';
            else Island.show({ tone: 'warn', icon: 'alert', title: 'Не сохранилось', info: 'Порядок рекомендаций', timeout: 5000 });
        }
    }

    function draw() {
        // Строку держат: список обновится, когда отпустят
        if (dragging) return;

        const advices = source.recs.data ?? [];
        const [first] = advices;
        if (first) words.set(first.id, { comment: first.comment, shot: first.shot });

        // Карточки пересобираются: ручка, которой переставляют стрелками, остаётся в фокусе
        const held = document.activeElement?.closest('.rc-list .bw-grab')?.closest('.rc').dataset.id;

        count.textContent = source.mine ? `${advices.length} из ${ADVICE_MAX}` : `${advices.length} аниме`;
        list.replaceChildren(...advices.length > 0
            ? advices.map((x) => card(x, advices.length))
            : [p('Здесь пока нет рекомендаций.')]);

        const row = held && list.querySelector(`[data-id="${held}"]`);
        if (!row) return;

        row.querySelector('.bw-grab')?.focus({ preventScroll: true });
        const box = row.getBoundingClientRect(), view = body.getBoundingClientRect();
        const bottom = Math.min(view.bottom, root.getBoundingClientRect().bottom);
        body.scrollTop += Math.min(0, box.top - view.top) || Math.max(0, box.bottom - bottom);
    }

    async function open() {
        if (win.showed) return;

        offs = [source.recs.watch(draw), source.titles.watch(draw), source.scores.watch(draw)];
        note.textContent = '';
        said.textContent = '';
        draw();

        await win.show();
    }

    close.addEventListener('click', () => win.hide());
    win.on('hide', () => {
        for (const off of offs) off();
        offs = [];
        words.clear();
    });

    return { open };
}
