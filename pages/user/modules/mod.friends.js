import { Island } from "/javascript/modules/tun.island.js";
import { dayOf, placeOf } from "../blocks/now.place.js";
import { icon } from "../header/header.icons.js";
import { el } from "./mod.dom.js";
import { tasteMark } from "./mod.taste.js";

/**
 * Друг в списке: аватар, что делает сейчас и кнопка. Общее для блока и окон.
 *
 * @typedef {import('/javascript/modules/tun.friends.js').TFriend} TFriend
 * @typedef {import('/javascript/modules/tun.friends.js').TFriendStatus} TFriendStatus
 */

/** Обычная подпись, выделять её незачем */
const PLAIN_TAG = 'Пользователь';

/** «сегодня в 18:00», «5 декабря» */
function when(at) {
    const day = dayOf(at);
    if (day !== 'сегодня' && day !== 'вчера') return day;
    return `${day} в ${new Date(at).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}`;
}

/** Что смотрит прямо сейчас, если открыл это всем @param {TFriendStatus} [status] */
export function watching(status, source) {
    if (!status?.state || !status.now?.live) return null;

    const anime = source.details.of(status.now.aid);
    const place = placeOf({ pos: null, dur: null, at: null, done: false, ...status.now }, anime, Date.now());

    return place.playing ? { anime, place } : null;
}

/** 0 — смотрит, 1 — онлайн, 2 — оффлайн, 3 — не пользуется Tunime */
export function rankOf(status, source) {
    if (!status) return 3;
    if (!status.state) return 2;
    return watching(status, source) ? 0 : 1;
}

/** @param {TFriend} user @param {TFriendStatus} [status] */
export function stateOf(user, status, source) {
    const now = watching(status, source);
    if (now) return `Смотрит «${now.anime.title}»`;
    if (status?.state) return 'Онлайн';

    const seen = status ? status.lastSeen : user.seen;
    return seen ? `Визит: ${when(seen)}` : 'Оффлайн';
}

/** Аватар, у тех, кто в сети, — с зелёной точкой */
export function face(user, status) {
    const img = el('img', { src: user.avatar, alt: '', loading: 'lazy', decoding: 'async' });
    img.addEventListener('error', () => img.remove());
    return el('span', { className: `fr-face${status?.state ? ' -on' : ''}` }, img);
}

/** Логотип Tunime: человек им пользуется */
export const tunimeMark = () => el('img', { className: 'fr-mark', src: '/images/icon-web.png', alt: 'Пользуется Tunime', title: 'Пользуется Tunime' });

/** Ник, логотип и подпись, если она особая */
export function nameOf(user, status) {
    const tag = status?.tag && status.tag !== PLAIN_TAG ? el('em', { textContent: status.tag }) : null;
    return el('b', {}, el('span', { textContent: user.nickname }), status ? tunimeMark() : null, tag);
}

export const profileUrl = (user) => `/user.html?id=${user.id}`;

/**
 * Строка: нажатие открывает профиль
 * @param {TFriend} user
 * @param {TFriendStatus} [status]
 * @param {{ about?: string, side?: Node | null, taste?: boolean }} [options] - about: своя подпись; side: справа; taste: показать совпадение вкусов
 */
export function friendRow(user, status, source, { about, side = null, taste = false } = {}) {
    return el('div', { className: 'fr-row' },
        el('a', { href: profileUrl(user) }, face(user, status),
            el('span', {}, nameOf(user, status), el('small', { textContent: about ?? stateOf(user, status, source) }))),
        taste ? tasteMark(user, source) : null,
        side);
}

/**
 * «Добавить» или «Убрать». «Убрать» переспрашивает. Меняется сразу, отказ возвращает как было
 * @param {TFriend} user
 * @param {(user: TFriend) => Promise<boolean>} ask - точно ли убрать
 */
export function friendButton(user, source, ask) {
    if (String(user.id) === source.viewer) return el('small', { className: 'fr-me', textContent: 'Это вы' });
    if (!source.myFriends?.data) return null;

    const node = el('button', { type: 'button' });
    let on = source.myFriends.data.some((x) => x.id === user.id);
    let removed = false;

    const draw = () => {
        node.dataset.on = String(on);
        const text = on ? 'Убрать' : removed ? 'Вернуть' : 'Добавить';
        node.className = `fr-do${on ? '' : ' -add'}`;
        node.textContent = text;
        node.setAttribute('aria-label', `${text}: ${user.nickname}`);
    };

    node.addEventListener('click', async () => {
        if (on && !await ask(user)) return;

        on = !on;
        removed = !on;
        node.disabled = true;
        draw();

        try {
            await source.setFriend(user, on);
        } catch (err) {
            console.error('[friends]', err);
            on = !on;
            removed = false;
            draw();
            Island.show({ tone: 'warn', icon: 'alert', title: 'Не получилось', info: user.nickname.slice(0, 24), timeout: 4000 });
        } finally {
            node.disabled = false;
        }
    });

    draw();
    return node;
}
