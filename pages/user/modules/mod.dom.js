import { el } from "/javascript/modules/tun.dom.js";

/** Общее для блоков: элементы, время, кнопки */

export { el };

export const p = (textContent) => el('p', { textContent });

export const row = (name, value) => el('p', {}, el('b', { textContent: `${name}: ` }), value);

export const time = (value) => new Date(value).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

export function failed(text, retry) {
    const button = el('button', { type: 'button', textContent: 'Повторить' });
    button.addEventListener('click', () => { button.disabled = true; retry().finally(() => { button.disabled = false; }); });
    return [p(text), button];
}

/** Часть, которая сама себя перерисовывает */
export function section(name, className = 'plain') {
    const node = el('section', { className }, className === 'plain' ? p('Загрузка…') : null);
    node.dataset.part = name;

    return { node, draw: (...children) => node.replaceChildren(...children.flat(2).filter((x) => x !== null && x !== undefined && x !== '')) };
}

/** Блок перерисовали — лента остаётся там, где её оставили */
export function keepScroll(part, lane) {
    const left = document.querySelector(`[data-part="${part}"] .${lane.classList[0]}`)?.scrollLeft;
    if (left) queueMicrotask(() => { lane.scrollLeft = left; });
    return lane;
}
