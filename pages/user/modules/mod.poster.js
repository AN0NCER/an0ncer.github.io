import { icon } from "../header/header.icons.js";
import { el } from "./mod.dom.js";

/**
 * Постеры аниме: карточка как в каталоге и сетка, которая достраивается при прокрутке.
 */

/** Сколько постеров добавлять за раз: в списке бывают сотни аниме */
const PART = 48;

/** @typedef {{ id: number, title: string, poster: string | null, year?: number | null, score?: number | null, loading?: boolean }} TPoster */

export const animeUrl = (id, cid) => `/watch.html?id=${id}${cid ? `&cid=${encodeURIComponent(cid)}` : ''}`;

/** Пока данные об аниме не пришли, хватит названия, которое уже известно @returns {TPoster} */
export const named = (anime, title) => anime.poster || !title ? anime : { ...anime, title, loading: false };

/** @param {TPoster} anime */
export const picture = ({ poster }, ...children) => el('span', { className: 'pt-pic' },
    poster ? el('img', { src: poster, alt: '', loading: 'lazy', decoding: 'async' }) : null, ...children);

/** Год и оценка Shikimori: чего нет, того не пишем */
const facts = ({ year, score }) => el('span', { className: 'pt-facts' },
    el('span', { textContent: year ?? '' }), score ? el('span', { title: 'Оценка на Shikimori' }, icon('star'), score.toFixed(2)) : null);

/**
 * Карточка: название и своя оценка хозяина профиля на постере, под ним год и оценка Shikimori
 * @param {TPoster} anime
 * @param {number | null} [own] - своя оценка; нет — без значка
 */
export function posterCard(anime, own = null) {
    const link = el('a', { href: animeUrl(anime.id) },
        picture(anime,
            own ? el('span', { className: 'pt-score' }, icon('star'), String(own)) : null,
            el('span', { className: `pt-name${anime.loading ? ' -wait' : ''}` }, el('span', { lang: 'ru', textContent: anime.title }))),
        facts(anime));

    link.setAttribute('aria-label', own ? `${anime.title}, оценка ${own}` : anime.title);
    return el('div', { className: 'pt' }, link);
}

/** Значок в углу постера и что он значит */
const MARKS = {
    planned: ['bookmark', 'В планах'],
    watching: ['play', 'Смотрю'],
    completed: ['check', 'Просмотрено'],
    rewatching: ['check', 'Просмотрено'],
    on_hold: ['pause', 'Отложено'],
    dropped: ['close', 'Брошено']
};

/** Карточка со статусом в списке */
export function markedCard(anime) {
    const node = posterCard(anime);
    const mark = MARKS[anime.status];
    if (!mark) return node;

    const [sign, text] = mark;
    node.querySelector('.pt-pic').append(el('i', { className: `st-mark -${anime.status}`, title: text }, icon(sign)));
    node.firstChild.setAttribute('aria-label', `${anime.title}, ${text.toLowerCase()}`);
    return node;
}

/** Очертания карточки */
export const posterBlank = () => el('div', { className: 'pt -blank' }, el('span', { className: 'pt-pic' }), el('span', { className: 'pt-facts blank' }));

/**
 * Сетка внутри окна
 * @param {{ of: (id: number) => TPoster }} titles
 * @param {{ className: string, tile: (anime: TPoster) => HTMLElement, blank: () => HTMLElement, onEnd?: () => void }} options
 *  onEnd - список докрутили до конца
 */
export function posterGrid(titles, { className, tile, blank, onEnd }) {
    const grid = el('div', { className });
    const end = el('i', { className: 'pt-end' });

    let ids = null;
    let shown = 0;
    let observer = null;

    /** @type {Map<number, { node: HTMLElement, loading: boolean }>} */
    const tiles = new Map();

    const make = (id) => {
        const anime = titles.of(id);
        const node = tile(anime);
        tiles.set(id, { node, loading: anime.loading === true });
        return node;
    };

    const update = (id) => {
        const old = tiles.get(id)?.node;
        if (old) old.replaceWith(make(id));
    };

    const more = () => {
        if (!ids || shown >= ids.length) return;
        const part = ids.slice(shown, shown + PART);
        grid.append(...part.map(make));
        shown += part.length;
    };

    const stop = () => {
        observer?.disconnect();
        observer = null;
    };

    /** Край списка мог остаться на экране: наблюдатель должен посмотреть заново */
    const watch = () => {
        stop();
        observer = new IntersectionObserver((entries) => {
            if (!entries.some((x) => x.isIntersecting)) return;
            if (ids && shown >= ids.length) onEnd?.();
            else more();
        }, { root: grid.closest('.ts-body'), rootMargin: '600px' });
        observer.observe(end);
    };

    return {
        nodes: [grid, end],

        /**
         * Показать с начала
         * @param {number[] | null} list - null: состав ещё не известен
         * @param {number} [count] - сколько очертаний показать, пока он не известен
         */
        show(list, count = 0) {
            ids = list;
            shown = 0;
            tiles.clear();
            grid.replaceChildren(...ids ? [] : Array.from({ length: Math.min(count, 12) }, blank));
            more();
            watch();
        },

        /** Дописать в конец @param {number[]} list */
        add(list) {
            ids = [...ids ?? [], ...list];
            more();
            watch();
        },

        /** Одна карточка изменилась */
        update,

        /** Названия и постеры пришли */
        fill() {
            for (const [id, { loading }] of [...tiles]) if (loading && !titles.of(id).loading) update(id);
        },

        stop
    };
}
