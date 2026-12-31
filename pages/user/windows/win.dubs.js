import { TSheet } from "/javascript/core/sheet/sheet.js";
import { hue } from "/javascript/modules/dubs/dubs.format.js";
import { dubsTitle, studioUrl } from "../blocks/now.place.js";
import { icon } from "../header/header.icons.js";
import { el } from "../modules/mod.dom.js";

/**
 * Окно «Любимые озвучки»: все, что не поместились в линию под «Сейчас смотрю».
 */

let opened = null;

/**
 * @param {{ id: number, name: string, short: string, count: number }[]} dubs
 * @param {boolean} mine
 */
export function openDubs(dubs, mine) {
    opened ??= createDubs(mine);
    return opened.open(dubs);
}

function row({ id, name, short, count }) {
    const badge = el('i', { textContent: short || name[0] });
    badge.style.setProperty('--h', hue(name));
    badge.setAttribute('aria-hidden', 'true');

    return el('a', { href: studioUrl(id) }, badge, el('span', {}, el('b', { textContent: name }), el('small', { textContent: `${count} аниме` })));
}

function createDubs(mine) {
    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const list = el('div', { className: 'ts-body' });
    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head -simple' }, el('div', { className: 'ts-title' }, el('b', { id: 'db-title', textContent: dubsTitle(mine) })), close),
        list);
    const root = el('div', { className: 'tsheet db-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'db-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'fit', desk: 'dialog' });
    close.addEventListener('click', () => win.hide());

    return {
        async open(dubs) {
            if (win.showed) return;
            list.replaceChildren(...dubs.map(row));
            await win.show();
        }
    };
}
