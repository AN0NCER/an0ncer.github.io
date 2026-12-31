import { sUrl } from "/javascript/core/main.core.js";
import { AUTHORS, BARE, FRANCHISES, GENRES, LEVELS, OTHER, PNG } from "./data.achievements.js";

/**
 * Уровень профиля и достижения: из ответа Shikimori — то, что показываем.
 */

/** @param {number} completed - сколько просмотрено */
export function levelOf(completed) {
    const level = LEVELS.filter(([at]) => at <= completed).length;
    const next = LEVELS[level];

    return { level, title: LEVELS[level - 1]?.[1] ?? null, next: next ? { title: next[1], left: next[0] - completed } : null };
}

/**
 * Shikimori присылает по записи на каждый уровень; нужна последняя.
 * В ней `level` — взятый уровень, `progress` — сколько процентов пройдено до следующего, `created_at` — когда уровень получен
 * @returns {Record<string, [level: number, progress: number, at: string]>}
 */
export function packAchievements(list) {
    const best = {};

    for (const { neko_id: id, level, progress, created_at: at } of list) {
        if (!best[id] || level > best[id][0]) best[id] = [level, progress, at];
    }

    return best;
}

const picture = (name) => `${sUrl}/assets/achievements/anime/${name}`;

/** Картинка уровня из `levels` */
export const levelPicture = ([, , image]) => picture(image);

/** Достижение с уровнями: взятый уровень, когда получен, и сколько аниме до следующего (примерно: проценты у Shikimori целые) */
function leveled(id, { name, levels }, [level, progress, at] = [0, 0, null]) {
    const from = levels[level - 1]?.[0] ?? 0;
    const next = levels[level];

    return {
        id, name, level, levels, at, title: levels[level - 1]?.[1] ?? null,
        progress: next ? progress : 100,
        image: picture(levels[Math.max(0, level - 1)][2]),
        next: next ? { title: next[1], image: picture(next[2]), left: Math.max(1, Math.round((next[0] - from) * (1 - progress / 100))) } : null
    };
}

/** Сколько осталось до следующего уровня */
export const leftOf = ({ level, next }) => next ? `${level ? 'Ещё' : 'Нужно'} ${next.left} аниме` : 'Все уровни получены';

/** @param {ReturnType<typeof packAchievements>} best */
export function achievementsOf(best) {
    const pick = (rules) => Object.entries(rules)
        .filter(([id]) => best[id])
        .map(([id, rule]) => leveled(id, rule, best[id]))
        .filter((x) => x.level > 0)
        .sort((a, b) => b.level - a.level || b.progress - a.progress || a.name.localeCompare(b.name, 'ru'));

    // Собранные — недавние первыми, остальные — ближе к концу первыми
    const pickNamed = (names, folder) => {
        const list = Object.entries(names).map(([id, title]) => {
            const [level, progress, at] = best[id] ?? [0, 0, null];
            return {
                id, title, folder, done: level > 0, progress, at,
                image: BARE.includes(id) ? null : picture(`${folder}/${id}.${PNG.includes(id) ? 'png' : 'jpg'}`)
            };
        });
        return {
            done: list.filter((x) => x.done).sort((a, b) => new Date(b.at) - new Date(a.at)),
            going: list.filter((x) => !x.done && x.progress > 0).sort((a, b) => b.progress - a.progress),
            fresh: list.filter((x) => !x.done && !(x.progress > 0)).sort((a, b) => a.title.localeCompare(b.title, 'ru')),
            total: list.length
        };
    };

    // Без первого уровня: сколько уже посмотрено, неизвестно
    const without = (rules) => Object.entries(rules).filter(([id]) => !(best[id]?.[0] > 0)).map(([id, rule]) => leveled(id, rule)).sort((a, b) => a.next.left - b.next.left);

    const genres = pick(GENRES);
    const other = pick(OTHER);

    return {
        nearest: [...genres, ...other].filter((x) => x.next).sort((a, b) => a.next.left - b.next.left)[0] ?? null,
        genres, other, franchises: pickNamed(FRANCHISES, 'franchise'), authors: pickNamed(AUTHORS, 'author'),
        locked: without(GENRES), otherLocked: without(OTHER)
    };
}
