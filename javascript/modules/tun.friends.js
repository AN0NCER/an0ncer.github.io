import { Friends, Users } from "./api.shiki.js";
import { Tunime } from "./api.tunime.js";
import { shiki } from "./shiki.queue.js";
import { resource } from "./tun.resource.js";

/**
 * Друзья на Shikimori. Дружба там односторонняя: в списке — те, кого человек добавил сам.
 */

const DAY = 24 * 60 * 60 * 1000;

const PAGE = 100;
const PAGES_MAX = 10;

/** Сколько id помещается в один адрес */
const IDS = 300;

/**
 * @typedef {Object} TFriend
 * @property {number} id
 * @property {string} nickname
 * @property {string} avatar
 * @property {string | null} seen - когда был на Shikimori
 */

/**
 * @typedef {Object} TFriendStatus - есть только у тех, кто пользуется Tunime
 * @property {string} type
 * @property {string} tag
 * @property {boolean} state - в сети
 * @property {string} lastSeen
 * @property {{ aid: number, ep: number, pos: number, dur: number | null, done: boolean, at: number }} [now] - если открыл это всем
 */

const byName = (a, b) => a.nickname.localeCompare(b.nickname, 'ru') || a.id - b.id;

/** @returns {Promise<TFriend[]>} */
async function loadList(uid) {
    const found = new Map();

    for (let page = 1; page <= PAGES_MAX; page++) {
        const list = await shiki(() => Users.friends(uid, { limit: PAGE, page }).GET(), { priority: 1 });

        // Пока листаем, кто-то зашёл на сайт и сдвинул страницы: повторы убирает Map
        for (const x of list) {
            found.set(x.id, { id: x.id, nickname: x.nickname, avatar: x.image?.x80 ?? x.avatar, seen: x.last_online_at ?? null });
        }

        if (list.length < PAGE) break;
    }

    return [...found.values()].sort(byName);
}

/** Под каким ключом список лежит на устройстве */
export const friendsKey = (uid) => `friends:${uid}`;

/**
 * Список друзей, по нику
 * @param {string} uid
 */
export const friendsOf = (uid) => resource(friendsKey(uid), {
    keep: 30 * DAY,
    load: async () => ({ data: await loadList(uid) })
});

/**
 * Кто из друзей пользуется Tunime, в сети и что смотрит: `{ [id]: TFriendStatus }`. На устройстве не хранится
 * @param {string} uid
 */
export const friendsStatus = (uid) => resource(`${friendsKey(uid)}:status`, {
    keep: 0,
    load: async () => {
        const list = friendsOf(uid);
        await list.check();
        if (list.data === undefined) throw list.error;

        const ids = list.data.map((x) => x.id);
        const parts = [];

        for (let i = 0; i < ids.length; i += IDS) {
            parts.push(Tunime.api.users().GET(ids.slice(i, i + IDS), { now: true }));
        }

        const data = {};

        for (const response of await Promise.all(parts)) {
            if (!response.complete || !response.parsed) throw new Error(`Статусы друзей: ${response.status}`);
            Object.assign(data, response.value.data);
        }

        return { data };
    }
});

/**
 * Добавить в друзья или убрать. Свой список меняется сразу; отказ — исключение, и список как был
 * @param {string} viewer - кто добавляет
 * @param {TFriend} user - кого
 * @param {boolean} on
 */
export async function setFriend(viewer, user, on) {
    const list = friendsOf(viewer);
    const send = async () => {
        await shiki(() => {
            const request = Friends.friends(user.id);
            return on ? request.POST() : request.DELETE();
        }, { priority: 20 });
    };

    await list.ready();

    // Списка ещё нет: меняем только на сервере, загрузится он уже новым
    if (list.data === undefined) {
        await send();
        if (list.watched) list.check({ force: true });
        return;
    }

    const rest = list.data.filter((x) => x.id !== user.id);
    const { id, nickname, avatar, seen = null } = user;

    await list.edit(on ? [...rest, { id, nickname, avatar, seen }].sort(byName) : rest, send);
}
