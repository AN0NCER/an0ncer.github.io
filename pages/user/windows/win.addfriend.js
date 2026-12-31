import { TSheet } from "/javascript/core/sheet/sheet.js";
import { icon } from "../header/header.icons.js";
import { el, p } from "../modules/mod.dom.js";
import { createDock } from "../modules/mod.dock.js";
import { friendButton, friendRow } from "../modules/mod.friends.js";
import { findUsers, friendsOfFriends, tunimeStatus } from "../modules/mod.search.js";

/**
 * Окно «Добавить друзей»: поиск по нику или ссылке и друзья друзей.
 */

/** Ждём, пока человек допишет ник */
const TYPING = 500;

let opened = null;

/** @param {ReturnType<import('../modules/mod.source.js').profileSource>} source */
export function openAddFriend(source) {
    opened ??= createAdd(source);
    return opened.open();
}

/** «В друзьях у Hoshi и ещё у 2» */
const viaText = ([first, ...rest]) => `В друзьях у ${first}${rest.length > 0 ? ` и ещё у ${rest.length}` : ''}`;

function createAdd(source) {
    let turn = 0;
    let timer = 0;
    /** Друзья друзей: загружаются один раз */
    let offered = null;

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const list = el('div', { className: 'fr-groups' });
    const dock = createDock({
        hint: 'Ник или ссылка на профиль',
        onInput: () => {
            clearTimeout(timer);
            timer = setTimeout(search, dock.text ? TYPING : 0);
        },
        onEnter: () => search()
    });
    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head fr-head' }, el('div', {}, el('div', { className: 'ts-title' }, el('b', { id: 'fa-title', textContent: 'Добавить друзей' })), close)),
        el('div', { className: 'ts-body' }, list),
        dock.node);
    const root = el('div', { className: 'tsheet fr-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'fa-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'dialog', land: 'aside' });

    /** Свой список: по нему видно, кто уже в друзьях */
    const known = async () => {
        await source.myFriends.ready();
        if (!source.myFriends.data) await source.myFriends.check();
    };

    const show = async (title, wait, ask, empty) => {
        const own = ++turn;
        list.replaceChildren(p(wait));

        try {
            const [users] = await Promise.all([ask(), known()]);
            const statuses = await tunimeStatus(users);
            if (own !== turn) return;

            list.replaceChildren(users.length === 0 ? p(empty) : el('section', {}, title ? el('h3', { textContent: title }) : null, el('div', { className: 'fr-rows' },
                users.map((x) => friendRow(x, statuses[x.id], source, { about: x.via ? viaText(x.via) : undefined, side: friendButton(x, source, dock.ask) })))));
        } catch (err) {
            if (own !== turn) return;

            console.error('[friends]', err);
            const again = el('button', { type: 'button', className: 'fr-do', textContent: 'Повторить' });
            again.addEventListener('click', () => show(title, wait, ask, empty));
            list.replaceChildren(p('Не загрузилось.'), again);
        }
    };

    const offer = async () => {
        await known();
        const mine = source.myFriends.data ?? [];

        offered ??= await friendsOfFriends(mine, source.viewer);
        return offered.filter((x) => !mine.some((y) => y.id === x.id));
    };

    const search = () => {
        clearTimeout(timer);
        list.parentElement.scrollTop = 0;

        const text = dock.text;
        if (text) show('Нашлись', 'Ищем…', () => findUsers(text), 'Никого не нашлось. Проверьте ник: он такой же, как на Shikimori.');
        else show(null, 'Загружаем друзей ваших друзей…', offer, 'Напишите ник человека. Он такой же, как на Shikimori.');
    };

    close.addEventListener('click', () => win.hide());
    win.on('hide', () => {
        clearTimeout(timer);
        dock.cancel();
    });

    return {
        async open() {
            if (win.showed) return;

            dock.reset();
            search();

            const shown = win.show();
            list.parentElement.scrollTop = 0;
            await shown;
        }
    };
}
