// Плитка «Студия» в листе озвучки: сколько аниме у студии и обложки последних.
// Число — из API озвучек, обложки — из Shikimori.

import { getStudioTitles } from "../../../modules/dubs/api.dubs.js";
import { animesOf } from "./mod.seen.js";

const TAKE = 12; // с запасом: 18+ и аниме без обложки пропускаются

/** @typedef {{ n: number, aids: number[] }} StudioWork — aids: аниме с последними сериями, новые первыми */

/** @type {Map<string, Promise<StudioWork | null>>} */
const works = new Map();

/**
 * @param {number} studio
 * @param {number} [branch] id перевода — только его аниме (субтитры студии считаются отдельно от озвучек)
 * @returns {Promise<StudioWork | null>} null — запрос не прошёл
 */
export function studioWork(studio, branch) {
    const key = `${studio}:${branch ?? ''}`;
    if (works.has(key)) return works.get(key);

    const load = getStudioTitles(studio, { branch, limit: TAKE }).then(({ total, items }) => ({
        n: total,
        aids: items.filter((t) => t.shiki && !t.adult).map((t) => t.shiki),
    })).catch(() => {
        works.delete(key);
        return null;
    });

    works.set(key, load);
    return load;
}

/** Обложки аниме, у которых они есть @param {number[]} aids @returns {Promise<string[]>} */
export const coversOf = async (aids) => (await animesOf(aids)).flatMap((a) => a?.poster?.previewUrl ?? []);

/** Страница студии @param {number} studio @param {number} [branch] */
export const studioUrl = (studio, branch) => `/studio.html?id=${studio}${branch ? `&branch=${branch}` : ''}`;
