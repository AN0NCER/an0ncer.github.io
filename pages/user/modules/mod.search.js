import { Users } from "/javascript/modules/api.shiki.js";
import { Tunime } from "/javascript/modules/api.tunime.js";
import { shiki } from "/javascript/modules/shiki.queue.js";

/**
 * Найти человека: по нику, по ссылке на профиль и среди друзей друзей.
 */

/** Скольких друзей спросить об их друзьях */
const ASK = 5;

const SHOW = 12;

const toUser = (x) => ({ id: x.id, nickname: x.nickname, avatar: x.image?.x80 ?? x.avatar, seen: x.last_online_at ?? null });

/** Что написали: ссылка на профиль Tunime или Shikimori либо просто ник @returns {{ id?: string, nickname?: string }} */
export function parseUser(text) {
    const id = text.match(/user\.html\?(?:.*&)?id=(\d+)/)?.[1];
    if (id) return { id };

    const link = text.match(/^(?:https?:\/\/)?(?:www\.)?shikimori\.[a-z]+\/([^/?#]+)/i)?.[1];
    if (!link) return { nickname: text.replace(/^@/, '') };

    try {
        return { nickname: decodeURIComponent(link).replaceAll('+', ' ') };
    } catch {
        return { nickname: link };
    }
}

/** @param {string} text */
export async function findUsers(text) {
    const { id, nickname } = parseUser(text);

    if (id) {
        try {
            return [toUser(await shiki(() => Users.show(id).GET(), { priority: 9 }))];
        } catch (err) {
            if (err?.status === 404) return [];
            throw err;
        }
    }

    const list = await shiki(() => Users.list({ search: nickname, limit: 20 }).GET(), { priority: 9 });
    const exact = (x) => x.nickname.toLowerCase() === nickname.toLowerCase();

    return list.map(toUser).sort((a, b) => exact(b) - exact(a));
}

/**
 * Друзья друзей: у кого больше общих, тот первый
 * @param {object[]} mine - мои друзья
 * @param {string} viewer
 */
export async function friendsOfFriends(mine, viewer) {
    const known = new Set([...mine.map((x) => x.id), Number(viewer)]);
    const lately = [...mine].sort((a, b) => (b.seen ?? '').localeCompare(a.seen ?? '')).filter((x) => String(x.id) !== viewer).slice(0, ASK);

    const lists = await Promise.allSettled(lately.map((x) => shiki(() => Users.friends(x.id, { limit: 100, page: 1 }).GET(), { priority: 3 })));
    if (lately.length > 0 && lists.every((x) => x.status === 'rejected')) throw lists[0].reason;

    const found = new Map();

    lists.forEach(({ value = [] }, i) => {
        for (const x of value) {
            if (known.has(x.id)) continue;
            if (!found.has(x.id)) found.set(x.id, { ...toUser(x), via: [] });
            found.get(x.id).via.push(lately[i].nickname);
        }
    });

    return [...found.values()].sort((a, b) => b.via.length - a.via.length || (b.seen ?? '').localeCompare(a.seen ?? '')).slice(0, SHOW);
}

/** Кто из них пользуется Tunime. Не узнали — отметок просто не будет */
export async function tunimeStatus(users) {
    if (users.length === 0) return {};

    try {
        const response = await Tunime.api.users().GET(users.map((x) => x.id));
        return response.complete && response.parsed ? response.value.data : {};
    } catch {
        return {};
    }
}
