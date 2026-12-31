import { icon } from "../header/header.icons.js";
import { el } from "../modules/mod.dom.js";

/** Общее для разделов окна «Оформление»: варианты, ползунки, переключатели */

/** Маленькие картинки перерисовываются, когда цвет перестали менять */
const SETTLE = 250;

/**
 * Экран раздела собирается, когда его впервые открыли, и дальше только обновляется
 * @param {string} name
 * @param {(context: any, onSync: (run: (look: any) => void) => void, onEnter: (run: (look: any) => void) => void) => any[]} build
 */
export function screen(name, build, context) {
    const syncs = [];
    const enters = [];
    let node = null;

    return {
        name,
        node: () => node ??= el('div', { className: 'lk-tab' }, build(context, (run) => syncs.push(run), (run) => enters.push(run))),
        /** Экран открыли */
        enter: () => { for (const run of enters) run(context.look); },
        sync: () => { for (const run of syncs) run(context.look); }
    };
}

export const group = (name, ...children) => {
    const node = el('div', { className: 'lk-group' }, el('p', { className: 'lk-label', textContent: name }), children);
    node.setAttribute('role', 'group');
    node.setAttribute('aria-label', name);
    return node;
};

export function iconButton(name, label, run) {
    const button = el('button', { type: 'button', title: label }, icon(name));
    button.setAttribute('aria-label', label);
    button.addEventListener('click', run);
    return button;
}

/** Закрасить ползунок до ручки */
export const paintRange = (input) => input.style.setProperty('--v', (input.value - input.min) / (input.max - input.min));

export const ask = (textContent) => el('p', { className: 'lk-ask', textContent });

export const press = (node, on) => node.setAttribute('aria-pressed', String(on));

export function tile(text, picture, run) {
    const button = el('button', { type: 'button', className: 'lk-tile' }, picture, el('span', { textContent: text }));
    button.addEventListener('click', run);
    return button;
}

export const tiles = (...children) => el('div', { className: 'lk-tiles' }, children.flat());

/**
 * Один вариант из нескольких, каждый — картинкой
 * @param {Record<string, string>} options
 * @param {(value: string) => HTMLElement} picture
 */
export function pictures(options, key, picture, { change }, onSync, patch = (value) => ({ [key]: value })) {
    const buttons = Object.entries(options).map(([value, text]) => [value, tile(text, picture(value), () => change(patch(value)))]);

    onSync((look) => { for (const [value, button] of buttons) press(button, look[key] === value); });
    return tiles(buttons.map(([, button]) => button));
}

export function slider(name, key, [min, max, step], { change }, onSync) {
    const input = el('input', { type: 'range', min, max, step });
    input.dataset.tsNodrag = '';
    input.addEventListener('input', () => change({ [key]: Number(input.value) }));
    onSync((look) => { input.value = look[key]; paintRange(input); });
    return el('label', { className: 'lk-slider' }, el('span', { textContent: name }), input);
}

/** Не чаще, чем человек остановился */
export function settled(run) {
    let timer = 0;
    let first = true;

    return (...args) => {
        clearTimeout(timer);
        if (first) { first = false; return run(...args); }
        timer = setTimeout(run, SETTLE, ...args);
    };
}
