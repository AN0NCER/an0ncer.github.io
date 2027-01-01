import { OAuth } from "../core/main.core.js";
import { Rip } from "./api.rip.js";
import { GraphQl, UserRates } from "./api.shiki.js";
import { shiki } from "./shiki.queue.js";

/**
 * Аниме, которых нет на Shikimori: данные из запасного источника, записи списка — с Shikimori.
 */

/** Записей списка за раз по id аниме */
const CHUNK = 10;

/** Запись списка в том виде, в каком её отдаёт GraphQL */
export const toRate = (x) => ({
    id: x.id,
    status: x.status,
    score: x.score,
    episodes: x.episodes,
    rewatches: x.rewatches,
    text: x.text,
    updatedAt: x.updated_at
});

/**
 * Записи списка пользователя по id аниме
 * @param {Array<string|number>} ids
 * @returns {Promise<Object[]>} как в ответе user_rates
 */
export async function ratesOf(ids) {
    const parts = [];
    for (let i = 0; i < ids.length; i += CHUNK) parts.push(ids.slice(i, i + CHUNK));

    const rates = await Promise.all(parts.map(part => shiki(() => UserRates.list({
        user_id: OAuth.user.id,
        target_type: "Anime",
        target_id: part.join(",")
    }).GET(true))));

    return rates.flat();
}

/**
 * Дописывает в ответ GraphQl.animes аниме, которых в нём не хватает
 * @template T
 * @param {T} response
 * @param {Array<string|number>} ids - что запрашивали
 * @param {Array<string|Object>} fields - поля запроса
 * @param {boolean} [logged] - запрос от имени пользователя: нужен и userRate
 * @returns {Promise<T>} тот же ответ
 */
export async function withHidden(response, ids, fields, logged = false) {
    const animes = response?.data?.animes;
    if (!animes) return response;

    const found = new Set(animes.map(x => String(x.id)));
    const need = ids.map(String).filter(id => !found.has(id));
    if (!need.length) return response;

    const hidden = await Rip.animes(need, fields);

    if (logged && hidden.length) {
        const rates = await ratesOf(hidden.map(x => x.id)).catch(() => []);
        for (const anime of hidden) {
            const rate = rates.find(x => String(x.target_id) === String(anime.id));
            anime.userRate = rate ? toRate(rate) : null;
        }
    }

    animes.push(...hidden);
    return response;
}

/**
 * Оставляет только те аниме, которых нет на Shikimori
 * @param {string[]} ids - не больше 50
 * @param {Array<string|Object>} fields
 * @param {boolean} [logged]
 * @returns {Promise<Object[]>}
 */
export async function onlyHidden(ids, fields, logged = false) {
    if (!ids.length) return [];

    const response = await shiki(() => GraphQl.animes({ ids: `"${ids}"`, limit: ids.length, censored: false }).POST(['id'], logged));
    const visible = response.data.animes.length;

    await withHidden(response, ids, fields, logged);
    return response.data.animes.slice(visible);
}
