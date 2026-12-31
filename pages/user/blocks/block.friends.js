import { plural } from "/javascript/modules/dubs/dubs.format.js";
import { icon } from "../header/header.icons.js";
import { el } from "../modules/mod.dom.js";
import { face, friendRow, nameOf, profileUrl, rankOf, watching } from "../modules/mod.friends.js";
import { tasteMark } from "../modules/mod.taste.js";
import { watchUrl } from "./now.place.js";

/**
 * «Друзья»: кто смотрит прямо сейчас — карточками, остальные строками, под ними — вход в окно со всеми.
 */

/** Сколько карточек и строк. На телефоне строк вдвое меньше */
const LIVE = 8;
const ROWS = 8;
const ROWS_PHONE = 4;
/** Сколько аватаров у строки «Ещё 8 друзей» */
const PEEK = 4;

const openAll = (source) => import('../windows/win.friends.js').then(({ openFriends }) => openFriends(source));
const openAdd = (source) => import('../windows/win.addfriend.js').then(({ openAddFriend }) => openAddFriend(source));

/** Кто смотрит: кадр ведёт к аниме, подпись — в профиль */
function live(user, status, { anime, place }, source) {
    const src = anime.shot ?? anime.poster;
    const frame = el('a', { className: 'now-frame', href: watchUrl(anime.id) },
        src ? el('img', { className: 'now-pic', src, alt: '', loading: 'lazy', decoding: 'async' }) : null,
        el('span', { className: 'now-top' }, el('span', { className: 'now-pill' }, icon('play'), 'Смотрит сейчас')),
        el('span', { className: 'now-line' }, el('span', { textContent: anime.episodes === 1 ? '' : `${status.now.ep}-я серия` }), el('span', { textContent: place.side })));

    frame.setAttribute('aria-label', `Открыть аниме «${anime.title}»`);

    return el('div', { className: 'card fr-live' }, frame,
        el('div', {},
            el('a', { href: profileUrl(user) }, face(user, status), el('span', {}, nameOf(user, { ...status, tag: null }), el('small', { textContent: anime.title }))),
            tasteMark(user, source)));
}

/** Сколько друзей не поместилось и кто это. Никого — просто вход в список */
function more(hidden, total, source, className) {
    if (hidden.length === 0) {
        return el('span', { className }, el('span', {}, el('b', { textContent: 'Все друзья' }), el('small', { textContent: source.mine ? 'Добавить, найти или убрать' : `Всего: ${total}` })));
    }

    return el('span', { className },
        el('span', { className: 'fr-peek' }, hidden.slice(0, PEEK).map((x) => face(x.user))),
        el('span', {}, el('b', { textContent: `Ещё ${hidden.length} ${plural(hidden.length, ['друг', 'друга', 'друзей'])}` }), el('small', { textContent: `Показать всех: ${total}` })));
}

export const friends = {
    id: 'friends',
    title: 'Друзья',
    empty: 'С друзьями видно, кто что смотрит прямо сейчас.',
    start: { text: 'Найти друзей', run: openAdd },
    parts: ({ friends, statuses, details }) => ({ friends, statuses, details }),
    // Список виден сразу, а кто в сети, появится, когда узнаем
    optional: ['statuses', 'details'],

    wait: () => el('div', { className: 'card fr-list' }, Array.from({ length: ROWS }, () => el('div', { className: 'fr-row' },
        el('span', {}, el('span', { className: 'fr-face' }), el('span', {}, el('b', { className: 'blank' }), el('small', { className: 'blank' })))))),

    body({ friends, statuses }, source) {
        // На Shikimori можно оказаться в друзьях у самого себя
        const list = friends.filter((x) => !source.mine || String(x.id) !== source.viewer);
        if (list.length === 0) return null;

        const sorted = list.map((user) => ({ user, status: statuses?.[user.id], rank: rankOf(statuses?.[user.id], source) }))
            .sort((a, b) => a.rank - b.rank || (b.user.seen ?? '').localeCompare(a.user.seen ?? ''));

        const now = sorted.filter((x) => x.rank === 0).slice(0, LIVE);
        const rest = sorted.filter((x) => !now.includes(x));
        const rows = rest.slice(0, ROWS);

        const all = el('button', { type: 'button', className: 'fr-all' },
            more(rest.slice(ROWS_PHONE), list.length, source, '-phone'),
            more(rest.slice(ROWS), list.length, source, '-wide'),
            icon('next'));
        all.setAttribute('aria-label', `Показать всех друзей: ${list.length}`);
        all.addEventListener('click', () => openAll(source));

        // Без входа в окне делать нечего, если все и так видны
        if (!source.viewer && rest.length <= ROWS) all.classList.add(rest.length <= ROWS_PHONE ? '-none' : '-tight');

        return [el('div', { className: 'fr' },
            now.length > 0 ? el('div', { className: 'fr-lives' }, now.map((x) => live(x.user, x.status, watching(x.status, source), source))) : null,
            rest.length === 0 && !source.viewer ? null : el('div', { className: 'card fr-list' }, rows.map((x) => friendRow(x.user, x.status, source, { taste: true })), all))];
    }
};
