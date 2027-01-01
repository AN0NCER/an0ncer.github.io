// Аниме, которого нет на Shikimori: данные из запасного источника, статусы — из списка пользователя.

import { Rip } from "../../modules/api.rip.js";
import { ratesOf } from "../../modules/tun.hidden.js";

/**
 * @param {string} id
 * @param {Array<string|Object>} fields - поля, как в GraphQl.animes
 * @param {boolean} logged
 * @returns {Promise<Object | undefined>} undefined — не нашлось
 */
export async function hiddenAnime(id, fields, logged) {
    const [anime] = await Rip.animes([id], fields);
    if (!anime?.chronology?.length || !logged) return anime;

    const rates = await ratesOf(anime.chronology.map(x => x.id)).catch(() => []);
    const statuses = new Map(rates.map(x => [String(x.target_id), x.status]));

    for (const part of anime.chronology) {
        const status = statuses.get(part.id);
        part.userRate = status ? { status } : null;
    }

    return anime;
}
