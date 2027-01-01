import { Fetch } from "../core/main.core.js";
import { BodyGraphQl } from "./shiki.query.js";

/**
 * Запасной источник данных об аниме, которых нет на Shikimori.
 * Только чтение и без авторизации: списки пользователя живут на Shikimori.
 */

const HOST = 'https://shikimori.rip';

/** Сколько ждать ответа, мс */
const TIMEOUT = 6000;
/** Поиск дольше, но показывается отдельно от остального */
const SEARCH_TIMEOUT = 10000;

/** Не ответил — столько не спрашиваем, мс */
const PAUSE = 60 * 1000;
let downTill = 0;

/** Больше записей за раз не отдаёт */
const CHUNK = 50;

/** Ссылки на картинки приходят без домена */
function absolute(value) {
    if (Array.isArray(value)) return value.map(absolute);
    if (!value || typeof value !== 'object') return value;

    return Object.fromEntries(Object.entries(value).map(([key, x]) => [
        key,
        key.endsWith('Url') && typeof x === 'string' && x.startsWith('/') ? HOST + x : absolute(x)
    ]));
}

/** У завершённых аниме вышедших серий бывает 0 */
function normalize(anime) {
    anime = absolute(anime);
    if (anime.status === 'released' && anime.episodesAired < anime.episodes) anime.episodesAired = anime.episodes;
    return anime;
}

/** @param {Fetch} request */
async function ask(request, timeout = TIMEOUT) {
    if (Rip.down) return { failed: true };

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeout);
    const response = await request.fetch(ctrl.signal);

    clearTimeout(timer);
    if (response.error || response.status === 429 || response.status >= 500) downTill = Date.now() + PAUSE;
    return response;
}

export const Rip = {
    /** Недавно не ответил: чего не нашлось, могло и быть */
    get down() {
        return Date.now() < downTill;
    },

    /**
     * Аниме по id
     * @param {Array<string|number>} ids
     * @param {Array<string|Object>} fields - поля, как в GraphQl.animes
     * @returns {Promise<Object[]>} только найденные; не ответил — пусто
     */
    async animes(ids, fields) {
        const found = [];

        for (let i = 0; i < ids.length; i += CHUNK) {
            const chunk = ids.slice(i, i + CHUNK);
            const body = BodyGraphQl('animes', { ids: `"${chunk}"`, limit: chunk.length }, fields);
            const response = await ask(Fetch.post(`${HOST}/api/graphql`, body));

            if (!response.data?.animes) break;
            found.push(...response.data.animes.map(normalize));
        }

        return found;
    },

    /**
     * Поиск: до 50 id в порядке выдачи
     * @param {Object} params - условия, как в GraphQl.animes
     * @returns {Promise<string[]>} не ответил — пусто
     */
    async find(params) {
        const body = BodyGraphQl('animes', { ...params, limit: CHUNK }, ['id']);
        const response = await ask(Fetch.post(`${HOST}/api/graphql`, body), SEARCH_TIMEOUT);
        return (response.data?.animes ?? []).map(x => String(x.id));
    },

    /**
     * Id похожих аниме
     * @param {string|number} id
     * @returns {Promise<number[] | null>} null — не ответил
     */
    async similar(id) {
        const response = await ask(Fetch.get(`${HOST}/api/animes/${id}/similar`));
        return Array.isArray(response) ? response.map(x => x.id) : null;
    }
};
