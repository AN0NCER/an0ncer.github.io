import { withArrows } from "/javascript/modules/tun.lane.js";
import { el, keepScroll } from "../modules/mod.dom.js";
import { named, posterBlank, posterCard } from "../modules/mod.poster.js";

/**
 * «Избранное»: все постеры в одну линию с оценками хозяина профиля, добавленные последними — первые.
 */

export const fav = {
    id: 'fav',
    title: 'Избранное',
    empty: 'Добавьте аниме в коллекцию «Избранное», и оно появится здесь.',
    start: { href: '/search.html', text: 'Найти аниме' },
    parts: ({ fav, titles, marks }) => ({ fav, titles, marks }),
    // Названия, постеры и оценки появятся, когда загрузятся
    optional: ['titles', 'marks'],

    wait: () => el('div', { className: 'favs' }, Array.from({ length: 10 }, posterBlank)),

    body({ fav: { animes } }, source) {
        if (animes.length === 0) return null;

        // Shikimori ставит новые в конец
        const cards = [...animes].reverse().map((x) => posterCard(named(source.titles.of(x.id), x.title), source.markOf(x.id)));
        return [withArrows(keepScroll('fav', el('div', { className: 'favs' }, cards)))];
    }
};
