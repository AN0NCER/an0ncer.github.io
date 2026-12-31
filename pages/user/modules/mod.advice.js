import { icon } from "../header/header.icons.js";
import { el } from "./mod.dom.js";
import { animeUrl, picture } from "./mod.poster.js";

/**
 * Совет: постер, название, почему стоит посмотреть и оценка того, кто советует.
 */

/**
 * Оценка хозяина профиля; null — не ставил или ещё неизвестна
 * @param {ReturnType<import('./mod.source.js').profileSource>} source
 * @param {number} id
 */
export function ownScore(source, id) {
    const score = source.scoreOf(id);
    if (!score) return null;

    return el('span', { className: 'rv-score' }, el('i', {}, icon('star'), String(score)),
        el('span', { textContent: source.mine ? 'моя оценка' : `оценка ${source.head.data?.nickname ?? ''}` }));
}

function inside(id, comment, source) {
    const anime = source.titles.of(id);

    return [picture(anime), el('span', { className: 'rc-text' },
        el('b', { className: anime.loading ? 'blank' : '', textContent: anime.loading ? '' : anime.title }),
        comment ? el('span', { textContent: comment }) : null,
        ownScore(source, id))];
}

/**
 * @param {import('/javascript/modules/tun.advice.js').TAdvice} advice
 * @param {ReturnType<import('./mod.source.js').profileSource>} source
 */
export const adviceCard = ({ id, comment }, source) =>
    el('a', { className: 'rc', href: animeUrl(id) }, ...inside(id, comment, source));

/**
 * Свой совет: нажатие открывает его, за ручку переставляют
 * @param {import('/javascript/modules/tun.advice.js').TAdvice} advice
 * @param {ReturnType<import('./mod.source.js').profileSource>} source
 * @param {{ edit: () => void, grab: HTMLElement | null }} options - grab: ручка, null — переставлять нечего
 */
export function ownAdviceCard({ id, comment }, source, { edit, grab }) {
    const button = el('button', { type: 'button', className: 'rc-go' },
        ...inside(id, comment, source), el('span', { className: 'rc-edit', title: 'Изменить' }, icon('pencil')));
    button.setAttribute('aria-label', `Изменить: ${source.titles.of(id).title ?? 'рекомендацию'}`);
    button.addEventListener('click', edit);

    const node = el('div', { className: 'rc -own' }, grab, button);
    node.dataset.id = String(id);
    return node;
}
