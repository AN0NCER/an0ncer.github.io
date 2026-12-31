import { Favorites, Users } from "./api.shiki.js";
import { shiki } from "./shiki.queue.js";
import { resource } from "./tun.resource.js";

/**
 * Избранное на Shikimori: аниме и персонажи.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Картинки маленькие, большие собираются по id */
function toFavorites({ animes = [], characters = [] }) {
    const short = (x) => ({ id: x.id, title: x.russian || x.name, image: x.image ?? null });
    return { animes: animes.map(short), characters: characters.map(short) };
}

/**
 * @param {string} uid - чьё
 * @param {{ viewer?: string, keep?: number }} [options] - viewer: кто смотрит
 */
export const favoritesOf = (uid, { viewer = uid, keep = 30 * DAY } = {}) => resource(`profile:${viewer}:${uid}:fav`, {
    keep,
    load: async () => ({ data: toFavorites(await shiki(() => Users.favourites(uid).GET(), { priority: 5 })) })
});

/**
 * Добавить персонажей в свои любимые или убрать: видно сразу
 * @param {string} viewer
 * @param {{ id: number, title: string }[]} list
 * @param {boolean} on
 * @returns {Promise<void>} отказ — исключение, и список как был
 */
export async function setFavorites(viewer, list, on) {
    const favorites = favoritesOf(viewer);

    if (!favorites.data) await favorites.retry();
    if (!favorites.data) throw favorites.error;

    const ids = new Set(list.map((x) => x.id));
    const rest = favorites.data.characters.filter((x) => !ids.has(x.id));
    const next = on ? [...rest, ...list.map(({ id, title }) => ({ id, title, image: null }))] : rest;

    await favorites.edit({ ...favorites.data, characters: next }, async () => {
        for (const { id } of list) {
            await shiki(() => {
                const request = Favorites.favorites('Character', id);
                return on ? request.POST() : request.DELETE();
            }, { priority: 10 });
        }
    });
}
