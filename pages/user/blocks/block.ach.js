import { withArrows } from "/javascript/modules/tun.lane.js";
import { coin } from "../coins/coin.js";
import { icon } from "../header/header.icons.js";
import { el } from "../modules/mod.dom.js";
import { achievementsOf } from "../modules/mod.level.js";

/**
 * «Достижения»: сверху франшизы или авторы одной строкой, ниже — жанры с монетами уровней.
 */

/** Сколько начатых франшиз и авторов в строке, остальные — в окне */
const LANE = 12;

/** Сколько жанров видно; на узком месте лишние прячет _ach.scss */
const ROWS = 8;
const ROWS_NARROW = 5;

/** Что открыто, пока открыта страница */
const now = { part: null, left: 0 };

export const openLevels = (source, id) => import('../windows/win.ach.js').then(({ openAchievement }) => openAchievement(source, id));
export const openSet = (source, id) => import('../windows/win.set.js').then((x) => x.openSet(source, id));
const openAll = (source, kind) => import('../windows/win.achs.js').then((x) => x.openAll(source, kind));

export function bar(percent) {
    const node = el('span', { className: 'ach-bar' }, el('i'));
    node.firstChild.style.width = `${percent}%`;
    return node;
}

/* ---------- франшизы и авторы ---------- */

/** Картинка франшизы или автора; нет — первая буква */
function pictureOf({ image, title }) {
    if (!image) return el('em', { textContent: title[0] });

    const node = el('img', { src: image, alt: '', loading: 'lazy', decoding: 'async' });
    node.addEventListener('error', () => node.remove());
    return node;
}

function set(x, source) {

    const button = el('button', { type: 'button', className: `ach-set${x.done ? '' : ' -off'}` },
        el('span', { className: 'ach-pic' }, pictureOf(x), x.done ? el('i', {}, icon('check')) : bar(x.progress)),
        el('b', { textContent: x.title, title: x.title }),
        el('small', { textContent: x.done ? 'Собрано' : `${x.progress}% просмотрено` }));

    button.addEventListener('click', () => openSet(source, x.id));
    return button;
}

function sets(found, source) {
    const parts = [['franchises', 'Франшизы'], ['authors', 'Авторы']]
        .map(([id, name]) => ({ id, name, done: found[id].done.length, total: found[id].total, list: [...found[id].done, ...found[id].going] }))
        .filter((x) => x.list.length > 0);
    if (parts.length === 0) return null;

    const tabs = el('div', { className: 'ach-seg', role: 'group', ariaLabel: 'Франшизы или авторы' });
    const place = el('div', {});

    const draw = () => {
        const part = parts.find((x) => x.id === now.part) ?? parts[0];
        for (const x of tabs.children) x.setAttribute('aria-pressed', String(x.dataset.part === part.id));

        const cards = part.list.slice(0, LANE).map((x) => set(x, source));
        const rest = part.total - cards.length;
        if (rest > 0) {
            const next = el('button', { type: 'button', className: 'ach-set -rest' },
                el('span', { className: 'ach-pic' }, `+${rest}`), el('b', { textContent: 'Показать все' }));
            next.addEventListener('click', () => openAll(source, part.id));
            cards.push(next);
        }

        // Блок перерисовали — строка остаётся там, где её оставили
        const lane = el('div', { className: 'ach-sets' }, cards);
        const { left } = now;
        queueMicrotask(() => { lane.scrollLeft = left; });
        lane.addEventListener('scroll', () => { now.left = lane.scrollLeft; }, { passive: true });
        place.replaceChildren(withArrows(lane));
    };

    for (const { id, name, done, total } of parts) {
        const tab = el('button', { type: 'button', title: `Собрано ${done} из ${total}` }, `${name} `, el('span', { textContent: `${done} из ${total}` }));
        tab.dataset.part = id;
        tab.addEventListener('click', () => {
            Object.assign(now, { part: id, left: 0 });
            draw();
        });
        tabs.append(tab);
    }

    draw();
    return el('div', { className: 'ach-top' }, tabs, place);
}

/* ---------- жанры ---------- */

function row(x, source) {
    const { id, name, level, levels, title, next, progress } = x;
    const goal = next ? levels[level][0] : 0;

    const button = el('button', { type: 'button', className: 'ach-row' },
        coin(id, Math.max(0, level - 1), { off: level === 0, rare: true }),
        el('span', { className: 'ach-name' }, el('b', { textContent: name }), el('span', { textContent: level ? `«${title}»` : `Нужно ${next.left} аниме` })),
        // До первого уровня пройденное неизвестно
        level ? el('span', { className: 'ach-far' },
            el('b', { textContent: `${level}-й уровень` }),
            el('span', { textContent: next ? `${goal - next.left} из ${goal}` : 'Все уровни' }), bar(progress)) : null);

    button.addEventListener('click', () => openLevels(source, id));
    return button;
}

function genres(found, source) {
    // Чего ещё нет, видит только владелец
    const list = [...found.genres, ...source.mine ? found.locked : []];
    if (list.length + found.other.length === 0) return null;

    const part = (name, text, items) => [
        el('p', { className: 'ach-h' }, el('b', { textContent: name }), el('span', { textContent: text })),
        el('div', { className: 'ach-rows' }, items.slice(0, ROWS).map((x) => row(x, source)))
    ];

    if (list.length === 0) return el('div', { className: 'ach-genres' }, part('Особые', String(found.other.length), found.other));

    const button = el('button', { type: 'button', className: 'button -plain ach-more', textContent: `Показать все ${list.length} жанров` });
    button.addEventListener('click', () => openAll(source, 'genres'));
    // На широком месте и так видно всё
    button.classList.toggle('-narrow', list.length <= ROWS);

    return el('div', { className: 'ach-genres' },
        part('Жанры', `${found.genres.length} из ${found.genres.length + found.locked.length}`, list),
        list.length > ROWS_NARROW ? button : null);
}

/** Достижений ещё нет: с чего проще начать */
const first = ([easy]) => el('p', {
    className: 'ach-first',
    textContent: `Достижения появятся, когда вы посмотрите больше аниме. Быстрее всего получить «${easy.name}»: хватит ${easy.next.left} аниме.`
});

export const ach = {
    id: 'ach',
    title: 'Достижения',
    empty: 'Достижения появятся, когда вы посмотрите больше аниме.',
    parts: ({ ach }) => ({ ach }),

    link(source) {
        if (!source.ach.data) return null;

        const button = el('button', { type: 'button', className: 'block-link', textContent: 'Все достижения' });
        button.addEventListener('click', () => openAll(source));
        return button;
    },

    wait: () => el('div', { className: 'card ach' }, el('div', { className: 'ach-genres' },
        el('p', { className: 'ach-h' }, el('b', { className: 'blank' })),
        el('div', { className: 'ach-rows' }, Array.from({ length: 4 }, () => el('span', { className: 'ach-row' },
            el('i', { className: 'coin -flat -off' }), el('span', { className: 'ach-name' }, el('b', { className: 'blank' }), el('span', { className: 'blank' }))))))),

    body({ ach }, source) {
        const found = achievementsOf(ach);
        const none = [found.genres, found.other, found.franchises.done, found.franchises.going, found.authors.done, found.authors.going].every((x) => x.length === 0);
        if (none && !source.mine) return null;

        return [el('div', { className: 'card ach' }, none ? first(found.locked) : sets(found, source), genres(found, source))];
    }
};
