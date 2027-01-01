// Аниме, которых больше нет на Shikimori: запись в списке осталась, а данных об аниме в ней нет.

import { OAuth } from "../../core/main.core.js";
import { Rip } from "../../modules/api.rip.js";
import { GraphQl, UserRates } from "../../modules/api.shiki.js";
import { Sleep } from "../../modules/functions.js";
import { shiki } from "../../modules/shiki.queue.js";
import { TCache } from "../../modules/tun.cache.js";
import { ratesOf, toRate } from "../../modules/tun.hidden.js";

const DAY = 24 * 60 * 60 * 1000;
const cache = new TCache();

/** Остальные названия: по ним ищет поиск */
const NAMES = ["licenseNameRu", "english", "japanese", "synonyms"];

/** Больше аниме за раз Shikimori не отдаёт */
const CHUNK = 50;
/** Сколько не перепроверять аниме, которое на Shikimori есть */
const VISIBLE = 7 * DAY;
/** Первые пачки проверяются сразу, остальные — с паузой, чтобы не мешать загрузке списка */
const FAST = 10 * CHUNK;
const PAUSE = 1500;

/** Id скрытых аниме списка, найденные за последние сутки */
const known = {
    get key() {
        return `list-hidden-ids-${OAuth.user.id}`;
    },
    /** @returns {Promise<string[] | null>} null — ещё не искали */
    get: () => cache.get("metadata", known.key),
    /** @param {string[]} ids */
    set: (ids) => cache.put("metadata", known.key, ids, DAY)
};

/**
 * Какое аниме в записи
 * @param {string} id - id записи
 * @returns {Promise<string | null>}
 */
async function targetOf(id) {
    const key = `rate-target-${id}`;
    const cached = await cache.get("metadata", key);
    if (cached) return cached;

    const rate = await shiki(() => UserRates.show(id).GET()).catch(() => null);
    if (!rate?.target_id) return null;

    const target = String(rate.target_id);
    cache.put("metadata", key, target, 90 * DAY);
    return target;
}

/**
 * @param {string[]} ids
 * @param {Array<string|Object>} fields
 * @returns {Promise<Map<string, Object>>}
 */
async function animesOf(ids, fields) {
    const animes = new Map();

    await Promise.all(ids.map(async (id) => {
        const cached = await cache.get("metadata", `hidden-anime-${id}`);
        if (cached) animes.set(id, cached);
    }));

    const need = ids.filter(id => !animes.has(id));
    if (!need.length) return animes;

    for (const anime of await Rip.animes(need, [...fields, ...NAMES])) {
        const id = String(anime.id);
        animes.set(id, anime);
        cache.put("metadata", `hidden-anime-${id}`, anime, DAY);
    }

    return animes;
}

/**
 * Дополняет записи без аниме. Те, о которых ничего не нашлось, убирает
 * @param {Object[]} rates - записи из ответа
 * @param {Array<string|Object>} fields - поля аниме
 * @returns {Promise<Object[]>}
 */
export async function fillHidden(rates, fields) {
    const hidden = rates.filter(rate => !rate.anime);
    if (!hidden.length) return rates;

    const targets = new Map(await Promise.all(hidden.map(async (rate) => [rate.id, await targetOf(rate.id)])));
    const ids = [...new Set(targets.values())].filter(Boolean);
    const animes = await animesOf(ids, fields);

    known.get().then((was) => {
        if (was && ids.some(id => !was.includes(id))) known.set([...new Set([...was, ...ids])]);
    });

    return rates
        .map(rate => rate.anime ? rate : { ...rate, anime: animes.get(targets.get(rate.id)) })
        .filter(rate => rate.anime);
}

/**
 * Каких аниме на Shikimori нет
 * @param {string[]} ids
 * @returns {Promise<string[]>}
 */
async function missing(ids) {
    const key = `list-visible-${OAuth.user.id}`;
    const visible = await cache.get("metadata", key) ?? {};
    const now = Date.now();
    const need = ids.filter(id => !(now - visible[id] < VISIBLE));
    const hidden = [];

    for (let i = 0; i < need.length; i += CHUNK) {
        if (i >= FAST) await Sleep(PAUSE);

        const chunk = need.slice(i, i + CHUNK);
        const { data } = await shiki(() => GraphQl.animes({ ids: `"${chunk}"`, limit: chunk.length, censored: false }).POST(["id"], true));
        const found = new Set(data.animes.map(x => String(x.id)));

        for (const id of chunk) {
            if (found.has(id)) visible[id] = now;
            else hidden.push(id);
        }

        // Страницу могут закрыть раньше, чем проверка закончится
        await cache.put("metadata", key, visible, VISIBLE);
    }

    return hidden;
}

/**
 * Записи скрытых аниме. Весь список нужен, только когда их ищут заново
 * @returns {Promise<Object[]>}
 */
async function findHidden() {
    const ids = await known.get();

    if (ids) return ratesOf(ids);

    const rates = await shiki(() => UserRates.list({ user_id: OAuth.user.id, target_type: "Anime" }).GET(true));
    const hidden = new Set(await missing(rates.map(x => String(x.target_id))));
    await known.set([...hidden]);
    return rates.filter(x => hidden.has(String(x.target_id)));
}

/** Без регистра, «ё» и знаков */
const plain = (text) => text.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/**
 * Подходит ли аниме под запрос: начала слов или часть названия от трёх знаков
 * @param {Object} anime
 * @param {string} title
 */
export function matches(anime, title) {
    const query = plain(title);
    if (!query) return false;

    return [anime.russian, anime.name, ...NAMES.flatMap(key => anime[key])].filter(Boolean).some((name) => {
        name = plain(name);
        if (query.length > 2 && name.includes(query)) return true;

        const words = name.split(" ");
        return query.split(" ").every(part => words.some(word => word.startsWith(part)));
    });
}

/** @type {Promise<Object[]> | null} */
let all = null;

/**
 * Все записи списка, аниме которых нет на Shikimori. Ищет один раз за открытие страницы
 * @param {Array<string|Object>} fields - поля аниме
 * @returns {Promise<Object[]>} не получилось — пусто
 */
export function hiddenRates(fields) {
    all ??= (async () => {
        const rates = await findHidden();
        const animes = await animesOf(rates.map(x => String(x.target_id)), fields);

        return rates.filter(x => animes.has(String(x.target_id))).map(x => ({
            ...toRate(x),
            anime: animes.get(String(x.target_id))
        }));
    })().catch((err) => {
        console.log('Не удалось найти скрытые аниме', err);
        return [];
    });

    return all;
}
