// «Вы смотрели»: аниме, которые пользователь смотрит с переводом, — по журналу просмотра.
// Только с привязанным аккаунтом; обложки и названия — из Shikimori.

import { Hub } from "../../../core/hub.core.js";
import { GraphQl } from "../../../modules/api.shiki.js";
import { Tunime } from "../../../modules/api.tunime.js";

const PAGE = 50; // аниме за один запрос к Shikimori

/**
 * @typedef {{ aid: number, at: number, eps: number }} SeenItem — eps: сколько серий досмотрено
 * @typedef {{ n: number, eps: number, items: SeenItem[] }} Seen
 * @typedef {{ id: string, russian?: string, name: string, kind?: string, airedOn?: { year?: number }, poster?: { previewUrl?: string } }} SeenAnime
 */

/** @type {Map<number, Promise<Seen | null>>} */
const seen = new Map();
/** @type {Map<number, SeenAnime | null>} null — в Shikimori не нашлось */
const animes = new Map();

export const canSeen = () => !!Hub.snapshot?.state?.permissions?.includes('acc');

/**
 * @param {number} tr id перевода
 * @param {boolean} [fresh] не брать из памяти: с этим переводом смотрят сейчас
 * @returns {Promise<Seen | null>} null — гость или запрос не прошёл
 */
export function seenOf(tr, fresh = false) {
    if (!canSeen() || !tr) return Promise.resolve(null);
    if (!fresh && seen.has(tr)) return seen.get(tr);

    const load = Tunime.dubs.seen(tr).then((res) => {
        if (!res?.complete || !res.parsed) throw new Error(`seen: ${res?.status}`);
        /** @type {SeenItem[]} */
        const items = (res.value?.data?.items || []).map((x) => ({
            aid: x.aid,
            at: x.at,
            eps: x.done ? x.ep : Math.max(0, x.ep - 1),
        }));
        return { n: items.length, eps: items.reduce((a, x) => a + x.eps, 0), items };
    }).catch(() => {
        seen.delete(tr);
        return null;
    });

    seen.set(tr, load);
    return load;
}

/** @param {number[]} ids @returns {Promise<SeenAnime[] | null>} */
function shiki(ids, retry = true) {
    return new Promise((resolve) => {
        GraphQl.animes({ ids: `"${ids}"`, limit: ids.length }, async (res) => {
            if (!res.failed) return resolve(res.data?.animes || []);
            if (res.status === 429 && retry) {
                await new Promise((r) => setTimeout(r, 1000));
                return resolve(shiki(ids, false));
            }
            resolve(null);
        }).POST(['id', 'russian', 'name', 'kind', { airedOn: ['year'] }, { poster: ['previewUrl'] }]);
    });
}

/**
 * Аниме по id в том же порядке; не загрузилось — null на его месте
 * @param {number[]} aids
 * @returns {Promise<(SeenAnime | null)[]>}
 */
export async function animesOf(aids) {
    const need = aids.filter((id) => !animes.has(id));

    for (let i = 0; i < need.length; i += PAGE) {
        const ids = need.slice(i, i + PAGE);
        const list = await shiki(ids);
        if (!list) break;
        for (const id of ids) animes.set(id, null);
        for (const a of list) animes.set(Number(a.id), a);
    }

    return aids.map((id) => animes.get(id) ?? null);
}
