// Озвучка для всех частей франшизы: что выбрано в окне «Озвучки» и что предложено в каждой части.

import { getAnimeDubs } from "../../../modules/dubs/api.dubs.js";

const KEY = 'anime-db';
/** Где выбор лежал раньше */
const OLD_KEY = 'dub-franchise';
/** Сколько ждать студии тайтла перед запуском плеера, мс */
const WAIT = 1500;

/**
 * Выбор для всех частей франшизы
 * @typedef {object} FranDub
 * @property {number} studio выбранная студия
 * @property {string} name
 * @property {Record<string, [number, string] | null>} parts shikimori id части → [студия, название]; null — озвучки нет
 */

/**
 * Поле fplay у аниме: с какой озвучкой предложено смотреть. Включается, только если аниме ещё не начали
 * @typedef {object} FPlay
 * @property {number | null} studio студия, которая включится в этой части; null — озвучки нет
 * @property {string} [name]
 * @property {{ studio: number, name: string }} all что выбрано для всех частей
 * @property {number} at когда выбрали; одинаково у всех частей одного выбора
 */

const load = (key) => {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
};

/** @returns {Record<string, { ldata?: object, fplay?: FPlay }>} */
const read = () => load(KEY) ?? {};

/** @type {Set<() => void>} */
const subs = new Set();

/** Выбор для франшизы изменился @param {() => void} fn */
export const onFranDub = (fn) => subs.add(fn);

/**
 * Что предложено смотреть в этом аниме
 * @param {string | number} id
 * @returns {FPlay | null}
 */
export const fplayOf = (id) => read()[id]?.fplay ?? null;

/**
 * Выбор для франшизы, в которой есть этот тайтл
 * @param {string | number} id
 * @returns {FranDub | null}
 */
export function franDub(id) {
    const db = read();
    const own = db[id]?.fplay;
    if (!own) return null;

    const parts = Object.entries(db)
        .filter(([, x]) => x?.fplay?.at === own.at)
        .map(([k, { fplay }]) => [k, fplay.studio == null ? null : [fplay.studio, fplay.name]]);
    return { ...own.all, parts: Object.fromEntries(parts) };
}

/**
 * Записать выбор частям; прежний выбор этой франшизы заменяется, остальные данные аниме не меняются
 * @param {ReturnType<typeof read>} db
 * @param {string | number} id тайтл франшизы
 * @param {FranDub | null} rec null — забыть
 * @param {number} at
 */
function put(db, id, rec, at) {
    const ids = [String(id), ...Object.keys(rec?.parts ?? {})];
    const was = new Set(ids.map((k) => db[k]?.fplay?.at).filter(Boolean));

    for (const [k, x] of Object.entries(db)) {
        if (!was.has(x?.fplay?.at)) continue;
        delete x.fplay;
        if (!Object.keys(x).length) delete db[k];
    }
    if (!rec) return;

    const all = { studio: rec.studio, name: rec.name };
    for (const [k, part] of Object.entries(rec.parts)) {
        db[k] = { ...db[k], fplay: { studio: part?.[0] ?? null, name: part?.[1], all, at } };
    }
}

/**
 * Запомнить выбор
 * @param {string | number} id тайтл франшизы
 * @param {FranDub | null} rec null — забыть
 */
export function setFranDub(id, rec) {
    const db = read();
    put(db, id, rec, Date.now());
    try {
        localStorage.setItem(KEY, JSON.stringify(db));
    } catch (err) {
        console.warn(`[mod.frandub] - ${err.message}`);
    }
    subs.forEach((fn) => fn());
}

/** Перенести выбор из прежнего ключа */
function migrate() {
    const old = load(OLD_KEY);
    if (!Array.isArray(old)) return;

    const db = read();
    const now = Date.now();
    old.filter((x) => x?.parts).forEach((rec, i) => {
        const ids = Object.keys(rec.parts);
        if (ids.length && !ids.some((k) => db[k]?.fplay)) put(db, ids[0], rec, now - i);
    });
    try {
        localStorage.setItem(KEY, JSON.stringify(db));
        localStorage.removeItem(OLD_KEY);
    } catch (err) {
        console.warn(`[mod.frandub] - ${err.message}`);
    }
}
migrate();

/** @type {Map<string, ReturnType<typeof getAnimeDubs>>} */
const dubs = new Map();

/** Озвучки тайтла: один запрос на страницу @param {string | number} id */
export function animeDubs(id) {
    const key = String(id);
    if (!dubs.has(key)) dubs.set(key, getAnimeDubs(key));
    return dubs.get(key);
}

/**
 * Чем начать тайтл по выбору для франшизы: ветки нужной студии на нём
 * @param {string | number} id
 * @returns {Promise<number[]>} translation.id; пусто — выбора нет или студии неизвестны
 */
export async function franDubStart(id) {
    const studio = fplayOf(id)?.studio;
    if (studio == null) return [];

    try {
        const res = await Promise.race([
            animeDubs(id),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), WAIT)),
        ]);
        return Object.entries(res.translations)
            .filter(([, b]) => b.studio === studio && !b.subs)
            .map(([tr]) => Number(tr));
    } catch (err) {
        console.warn(`[mod.frandub] - ${err.message}`);
        return [];
    }
}

/**
 * Части, которые уже начали смотреть на этом устройстве: у них своя озвучка
 * @param {string[]} ids
 * @returns {Set<string>}
 */
export function startedParts(ids) {
    const db = read();
    const last = new Set((load('last-watch') ?? []).map((x) => String(x.id)));
    return new Set(ids.filter((id) => db[id]?.ldata || last.has(id)));
}
