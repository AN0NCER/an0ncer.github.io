import { icon } from "../header/header.icons.js";
import { el } from "../modules/mod.dom.js";
import { foldHistory, historyRow } from "../modules/mod.history.js";
import { dayOf } from "./now.place.js";

/**
 * «История»: последнее, что смотрели. Вся история по дням — в окне, вход в него внизу карточки.
 */

/** Сколько строк. На телефоне и планшете меньше: лишние скрывает CSS */
const ROWS = 9;

const openAll = (source) => import('../windows/win.hist.js').then(({ openHistory }) => openHistory(source));

export const hist = {
    id: 'hist',
    title: 'История',
    empty: 'Здесь появится то, что вы смотрите.',
    start: { href: '/search.html', text: 'Найти, что посмотреть' },
    parts: ({ hist, details }) => ({ hist, details }),
    // Кадры появятся, когда загрузятся
    optional: ['details'],

    wait: () => el('div', { className: 'card hs' }, Array.from({ length: ROWS }, () => el('div', { className: 'hs-row' },
        el('span', { className: 'hs-pic' }), el('span', { className: 'hs-text' }, el('b', { className: 'blank' }), el('small', { className: 'blank' }))))),

    body({ hist: { events } }, source) {
        const rows = foldHistory(events).flatMap((x) => x.rows).slice(0, ROWS);
        if (rows.length === 0) return null;

        const all = el('button', { type: 'button', className: 'card-more' }, el('b', { textContent: 'Показать всю историю' }), icon('next'));
        all.addEventListener('click', () => openAll(source));

        return [el('div', { className: 'card' },
            el('div', { className: 'hs' }, rows.map((x) => historyRow(x, source.details, { about: `${x.text}, ${dayOf(x.at)}` }))),
            all)];
    }
};
