import { el } from "./tun.dom.js";

/**
 * Лента в одну линию: пальцем листается сама, для мыши — стрелки по краям. Стили — style/_lane.scss
 */

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20l-7.500-7.500 2.100-2.100 3.900 3.900V4h3v10.300l3.900-3.900 2.100 2.100z"/></svg>';

/** Листаем не на весь экран: крайняя карточка остаётся видна */
const STEP = .8;

/** @param {HTMLElement} lane */
export function withArrows(lane) {
    const arrow = (side, label) => {
        const button = el('button', { type: 'button', className: `lane-go ${side < 0 ? '-prev' : '-next'}`, hidden: true, innerHTML: ARROW });
        button.setAttribute('aria-label', label);
        button.addEventListener('click', () => lane.scrollBy({ left: side * lane.clientWidth * STEP, behavior: 'smooth' }));
        return button;
    };

    const prev = arrow(-1, 'Листать назад');
    const next = arrow(1, 'Листать вперёд');

    const update = () => {
        prev.hidden = lane.scrollLeft < 2;
        next.hidden = lane.scrollLeft > lane.scrollWidth - lane.clientWidth - 2;
    };

    lane.addEventListener('scroll', update, { passive: true });
    new ResizeObserver(update).observe(lane);

    return el('div', { className: 'lane-box' }, lane, prev, next);
}
