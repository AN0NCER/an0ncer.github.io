import { TSheet } from "/javascript/core/sheet/sheet.js";
import { icon } from "../header/header.icons.js";
import { el, p } from "../modules/mod.dom.js";
import { createDock } from "../modules/mod.dock.js";
import { friendButton, friendRow, rankOf } from "../modules/mod.friends.js";

/**
 * Окно со всеми друзьями: вкладки, а внизу — «Добавить друга» и поиск по нику.
 */

const TABS = [['all', 'Все', () => true], ['tunime', 'Tunime', (x) => x.rank < 3], ['others', 'Остальные', (x) => x.rank === 3]];
const GROUPS = ['Смотрят сейчас', 'Онлайн', 'Оффлайн', 'Shikimori'];

let opened = null;

/** @param {ReturnType<import('../modules/mod.source.js').profileSource>} source */
export function openFriends(source) {
    opened ??= createFriends(source);
    return opened.open();
}

function createFriends(source) {
    /** Кого показываем: убранный остаётся на месте, пока окно открыто @type {object[]} */
    let people = [];
    let tab = 'all';
    let offs = [];

    const close = el('button', { type: 'button', className: 'ts-x' }, icon('close'));
    const tabs = el('div', { className: 'ts-chips', role: 'group', ariaLabel: 'Каких друзей показать' });
    const list = el('div', { className: 'fr-groups' });
    const body = el('div', { className: 'ts-body' }, list);

    const main = el('button', { type: 'button', className: source.mine ? '-on -blue' : '-on' }, ...source.mine ? [icon('plus'), 'Добавить друга'] : [icon('search'), 'Найти по нику']);
    const dock = createDock({
        main,
        round: source.mine,
        hint: 'Ник друга',
        onInput: () => {
            draw();
            body.scrollTop = 0;
        }
    });

    const panel = el('section', { className: 'ts-panel' },
        el('i', { className: 'ts-grab' }),
        el('div', { className: 'ts-head fr-head' },
            el('div', {}, el('div', { className: 'ts-title' }, el('b', { id: 'fw-title', textContent: 'Друзья' })), close), tabs),
        body, dock.node);
    const root = el('div', { className: 'tsheet fr-sheet fr-all-sheet', hidden: true }, el('div', { className: 'ts-scrim' }), panel);

    close.setAttribute('aria-label', 'Закрыть');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'fw-title');
    document.body.append(root);

    const win = new TSheet(root, { size: 'tall', desk: 'dialog', land: 'aside' });

    const chips = TABS.map(([id, name]) => {
        const count = el('i');
        const node = el('button', { type: 'button', className: 'ts-chip' }, name, count);
        node.addEventListener('click', () => {
            tab = id;
            draw();
            body.scrollTop = 0;
        });
        return { node, count };
    });
    tabs.append(...chips.map((x) => x.node));

    /** Кнопки не пересоздаются, когда меняются статусы: на них видно, кого убрали */
    const buttons = new Map();
    const buttonOf = (user) => {
        if (!buttons.get(user.id)) buttons.set(user.id, friendButton(user, source, dock.ask));
        return buttons.get(user.id);
    };

    const visible = () => (source.friends.data ?? []).filter((x) => !source.mine || String(x.id) !== source.viewer);

    function draw() {
        const statuses = source.statuses.data ?? {};
        const text = dock.text.toLowerCase();
        const left = new Set(visible().map((x) => x.id));
        const all = people.map((user) => ({ user, status: statuses[user.id], rank: rankOf(statuses[user.id], source) }));
        const fits = TABS.find(([id]) => id === tab)[2];
        const found = all.filter((x) => fits(x) && x.user.nickname.toLowerCase().includes(text));

        TABS.forEach(([id, , test], i) => {
            const { node, count } = chips[i];
            count.textContent = all.filter((x) => left.has(x.user.id) && test(x)).length;
            node.classList.toggle('-on', id === tab);
            node.setAttribute('aria-pressed', String(id === tab));
        });

        const groups = GROUPS.map((name, rank) => {
            const rows = found.filter((x) => x.rank === rank);
            if (rows.length === 0) return null;

            return el('section', {}, el('h3', {}, name, el('i', { textContent: rows.filter((x) => left.has(x.user.id)).length })),
                el('div', { className: 'fr-rows' }, rows.map((x) => friendRow(x.user, x.status, source, { side: buttonOf(x.user) }))));
        }).filter(Boolean);

        const none = !text ? 'Здесь пока никого нет.' : tab === 'all' ? 'Среди друзей никого с таким ником нет.' : 'На этой вкладке никого с таким ником нет.';
        list.replaceChildren(...groups.length > 0 ? groups : [p(none)]);
    }

    /** Свой список изменился в окне «Добавить друзей» */
    function follow() {
        const known = new Set(people.map((x) => x.id));
        const fresh = visible().filter((x) => !known.has(x.id));
        if (source.mine) people.push(...fresh);

        // Кнопку, которую сейчас нажали, не трогаем
        const mine = new Set(source.myFriends?.data?.map((x) => x.id));
        for (const [id, node] of buttons) {
            if (!node || !node.disabled && node.dataset.on && node.dataset.on !== String(mine.has(id))) buttons.delete(id);
        }

        draw();
        if (source.mine && fresh.length > 0) source.statuses.check({ force: true });
    }

    if (source.mine) main.addEventListener('click', () => import('./win.addfriend.js').then(({ openAddFriend }) => openAddFriend(source)));
    close.addEventListener('click', () => win.hide());
    win.on('hide', () => {
        dock.cancel();
        for (const off of offs) off();
        offs = [];
    });

    return {
        async open() {
            if (win.showed) return;

            people = visible();
            tab = 'all';
            dock.reset();
            buttons.clear();
            draw();

            // Свой список нужен для кнопок в чужом профиле и приходит позже
            offs = [
                source.statuses.watch(draw),
                source.details.watch(draw),
                ...source.myFriends ? [source.myFriends.watch(follow)] : []
            ];

            const shown = win.show();
            body.scrollTop = 0;
            await shown;
        }
    };
}
