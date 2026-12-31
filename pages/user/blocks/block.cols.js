import { withArrows } from "/javascript/modules/tun.lane.js";
import { collectionBlank, collectionCard, pageUrl } from "../modules/mod.collection.js";
import { el, keepScroll } from "../modules/mod.dom.js";

/**
 * «Коллекции»: карточки в одну линию, только открытые — и у владельца тоже. Нажали — открывается окно с составом, все остальные — на странице коллекций.
 */

/** Больше — уже на странице коллекций */
const CARDS = 12;

const openOne = (source, id) => import('../windows/win.col.js').then(({ openCollection }) => openCollection(source, id));

function card(x, source) {
    const button = collectionCard(x, source.titles);
    button.addEventListener('click', () => openOne(source, x.id));
    return button;
}

export const cols = {
    id: 'cols',
    title: 'Коллекции',
    empty: 'Здесь появятся ваши коллекции, открытые для всех. Закрытые видны только вам на странице коллекций.',
    start: { href: '/collections.html', text: 'Открыть страницу коллекций' },
    parts: ({ cols, titles }) => ({ cols, titles }),
    // Карточки видны сразу, постеры появятся, когда загрузятся
    optional: ['titles'],

    link: (source) => el('a', { className: 'block-link', href: pageUrl(source), textContent: 'Все коллекции' }),

    wait: () => el('div', { className: 'cols' }, Array.from({ length: 6 }, collectionBlank)),

    body({ cols }, source) {
        const open = cols.filter((x) => x.open);
        if (open.length === 0) return null;

        return [withArrows(keepScroll('cols', el('div', { className: 'cols' }, open.slice(0, CARDS).map((x) => card(x, source)))))];
    }
};
