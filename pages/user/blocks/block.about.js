import { icon } from "../header/header.icons.js";
import { el, p } from "../modules/mod.dom.js";

/**
 * «О себе»: текст владельца профиля. Свой меняют из последней строки карточки.
 */

const openEdit = (source) => import('../windows/win.about.js').then(({ openAbout }) => openAbout(source));

export const about = {
    id: 'about',
    title: 'О себе',
    empty: 'Напишите, что любите смотреть и что вам порекомендовать.',
    start: { text: 'Рассказать о себе', run: openEdit },
    parts: ({ hub }) => ({ hub }),

    wait: () => el('div', { className: 'card ab' }, el('i', { className: 'blank' }), el('i', { className: 'blank' })),

    body({ hub }, source) {
        if (!hub?.about) return null;

        const text = el('div', { className: 'ab' }, p(hub.about));
        if (!source.mine) return [el('div', { className: 'card' }, text)];

        const edit = el('button', { type: 'button', className: 'card-more' }, el('b', { textContent: 'Изменить текст' }), icon('next'));
        edit.addEventListener('click', () => openEdit(source));

        return [el('div', { className: 'card' }, text, edit)];
    }
};
