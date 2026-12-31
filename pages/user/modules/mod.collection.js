import { icon } from "../header/header.icons.js";
import { el } from "./mod.dom.js";

/** Общее для блока «Коллекции» и окна коллекции */

/** @typedef {{ id: string, title: string, count: number, cover: number[], open: boolean, at?: string }} TCollectionCard */

const DAY = 864e5;

const ago = new Intl.RelativeTimeFormat('ru', { numeric: 'auto' });

export const amount = (count) => `${count} аниме`;

/** Когда меняли: в последнюю неделю — «вчера», «5 дней назад», раньше — дата */
export function changed(at) {
    const date = new Date(at);
    if (Number.isNaN(date.getTime())) return '';

    const days = Math.max(0, Math.floor((Date.now() - date.getTime()) / DAY));
    return days < 7 ? ago.format(-days, 'day') : date.toLocaleDateString('ru-RU');
}

/** Страница коллекций. cid — сразу открыть коллекцию */
export function pageUrl(source, cid) {
    const query = new URLSearchParams({ ...!source.mine && { id: source.uid }, ...cid && { cid } }).toString();
    return `/collections.html${query && `?${query}`}`;
}

/** Обложка: до четырёх постеров; в пустой — четыре плитки с номерами */
function mosaic({ cover }, titles) {
    const ids = cover.slice(0, 4);
    const tiles = ids.length === 0 ? Array.from({ length: 4 }, () => el('span')) : ids.map((id) => {
        const { poster } = titles.of(id);
        return el('span', {}, poster ? el('img', { src: poster, alt: '', loading: 'lazy', decoding: 'async' }) : null);
    });

    const node = el('span', { className: 'col-mosaic' }, tiles);
    node.dataset.n = ids.length;
    return node;
}

/** Карточка: обложка, название, сколько аниме и когда меняли */
export const collectionCard = (x, titles) => el('button', { type: 'button', className: 'col' },
    mosaic(x, titles),
    el('b', { textContent: x.title }),
    el('span', { className: 'col-info' },
        el('span', { textContent: amount(x.count) }),
        el('span', { title: 'Видят все' }, x.at ? changed(x.at) : '', icon('globe'))));

export const collectionBlank = () => el('div', { className: 'col -wait' },
    mosaic({ cover: [] }), el('b', { className: 'blank' }), el('span', { className: 'col-info blank' }));
