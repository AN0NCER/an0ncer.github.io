import { Rip } from "/javascript/modules/api.rip.js";
import { GraphQl } from "/javascript/modules/api.shiki.js";
import { shiki } from "/javascript/modules/shiki.queue.js";
import { TCache } from "/javascript/modules/tun.cache.js";

/**
 * Аниме и персонажи по id: хаб присылает только id. Несколько блоков спрашивают порознь, а запрос уходит один.
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MAX = 500;
const LIMIT = 50;

/** Не загрузилось — столько не спрашиваем снова */
const PAUSE = 60 * 1000;

const cache = new TCache();

/**
 * @template T
 * @param {{ key: string, ask: (ids: number[]) => Promise<any[]>, rest?: (ids: number[]) => Promise<any[]>, pick: (item: any) => T, blank: object, name?: string, stale?: (entry: T) => boolean }} options
 *  ask — запрос, до 50 id; rest — где искать то, чего в ответе нет; pick — что запомнить, blank — чем заменить, пока неизвестно, stale — запись пора спросить заново (показывается прежняя)
 */
export function lookup({ key, ask, rest, pick, blank, name = 'Аниме', stale = () => false }) {
    /** @type {Map<number, T>} */
    const known = new Map();
    const asked = new Set();
    const failed = new Set();
    const watchers = new Set();

    let wanted = new Set();
    let opening = null;

    const emit = () => { for (const callback of [...watchers]) callback({ data: known, error: null }); };

    const open = () => opening ??= Promise.race([cache.get('requests', key), new Promise((resolve) => setTimeout(resolve, 1000, null))])
        .catch(() => null)
        .then((saved) => { for (const x of saved?.list ?? []) if (!known.has(x.id)) known.set(x.id, x); });

    const need = (id) => !known.has(id) || stale(known.get(id));

    /** @returns {number[]} чего в списке не было */
    const keep = (list, ids) => {
        const found = new Set(list.map((x) => Number(x.id)));
        for (const x of list) known.set(Number(x.id), { id: Number(x.id), ...pick(x) });
        return ids.filter((id) => !found.has(id));
    };

    async function load() {
        await open();

        const ids = [...wanted].filter(need);
        const found = [...wanted].some((id) => known.has(id));
        wanted = new Set();

        if (found) emit();

        for (let i = 0; i < ids.length; i += LIMIT) {
            const part = ids.slice(i, i + LIMIT);

            try {
                const missing = keep(await ask(part), part);

                if (rest && missing.length > 0) {
                    // Найденное показываем, не дожидаясь остального
                    emit();
                    keep(await rest(missing), missing);
                }

                for (const id of part) if (!known.has(id)) failed.add(id);

                cache.put('requests', key, { list: [...known.values()].slice(-MAX) }, 30 * DAY);
            } catch (err) {
                // Без названия блок показывает номер; спросим снова, когда он перерисуется
                for (const id of part) {
                    failed.add(id);
                    setTimeout(() => asked.delete(id), PAUSE);
                }
                console.log('[titles]', err);
            }

            emit();
        }
    }

    return {
        /**
         * Запись, если известна; если нет — загрузится, и подписчики узнают
         * @param {number} id
         * @returns {T & { id: number, loading?: boolean }}
         */
        of(id) {
            const found = known.get(id);

            if (need(id) && !asked.has(id)) {
                asked.add(id);
                if (wanted.size === 0) queueMicrotask(load);
                wanted.add(id);
            }

            return found ?? { ...blank, id, title: `${name} ${id}`, loading: !failed.has(id) };
        },

        watch(callback) {
            watchers.add(callback);
            return () => watchers.delete(callback);
        }
    };
}

const titleOf = (x) => x.russian || x.name;

const animes = (fields) => async (ids) => {
    const { data } = await shiki(() => GraphQl.animes({ ids: `"${ids.join(',')}"`, limit: LIMIT }).POST(fields), { priority: 5 });
    return data.animes;
};

/** Чего нет на Shikimori, ищем в запасном источнике */
const source = (fields) => ({ ask: animes(fields), rest: (ids) => Rip.animes(ids, fields) });

/** Названия: для списков */
export const titles = lookup({
    key: 'anime:titles',
    ...source(['id', 'russian', 'name', 'kind', 'score', 'episodes', 'episodesAired', { airedOn: ['year'] }, { poster: ['mainUrl'] }]),
    blank: { kind: null, episodes: 0, year: null, score: null, poster: null },
    // Запомненные раньше — без оценки или вида
    stale: (x) => x.score === undefined || x.kind === undefined,
    pick: (x) => ({
        title: titleOf(x), kind: x.kind ?? null, episodes: x.episodes || x.episodesAired || 0,
        year: x.airedOn?.year ?? null, score: x.score || null, poster: x.poster?.mainUrl ?? null
    })
});

/** Подробнее: кадр и вышедшие серии. episodes 0 — сколько будет серий, неизвестно */
export const details = lookup({
    key: 'anime:details',
    ...source(['id', 'russian', 'name', 'kind', 'status', 'episodes', 'episodesAired', { poster: ['mainUrl'] }, { screenshots: ['originalUrl', 'x332Url'] }]),
    blank: { episodes: 0, aired: 0, kind: null, poster: null, shot: null, thumb: null },
    pick: (x) => ({
        title: titleOf(x), kind: x.kind ?? null, episodes: x.episodes || 0, aired: x.status === 'released' ? x.episodes : x.episodesAired,
        poster: x.poster?.mainUrl ?? null, shot: x.screenshots[0]?.originalUrl ?? null, thumb: x.screenshots[0]?.x332Url ?? null,
        final: x.status === 'released', at: Date.now()
    }),
    // У выходящего аниме прибавляются серии; запомненные раньше — без вида
    stale: (x) => x.kind === undefined || !x.final && Date.now() - x.at > 6 * HOUR
});
