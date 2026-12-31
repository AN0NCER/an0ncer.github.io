import { UserRates } from "/javascript/modules/api.shiki.js";
import { shiki } from "/javascript/modules/shiki.queue.js";
import { resource } from "/javascript/modules/tun.resource.js";
import { aboutCharacter, castOfAnime } from "./mod.character.js";
import { titles } from "./mod.titles.js";

/**
 * Любимых персонажей немного: из каких они аниме, как эти аниме смотрит хозяин профиля и кого ещё оттуда добавить.
 */

/** Больше — показываем самих персонажей, без аниме */
export const FEW = 4;

/** Сколько героев предлагать */
const OFFER = 12;

const isFew = (list) => list.length > 0 && list.length <= FEW;

/** Видел хотя бы одну серию */
const isStarted = (rate) => !!rate && (rate.status !== 'planned' || rate.episodes > 0);

const pick = ({ id, status, score, episodes, text }) => ({ id, status, score: score || 0, episodes: episodes ?? 0, ...(text && { text }) });

/**
 * Персонажи по аниме. Из всех аниме персонажа берётся первое, которое хозяин смотрел, а если такого нет — главное
 * @param {{ id: number }[]} list - главный герой первый
 * @param {{ homes: Record<number, { id: number, title: string }[]>, rates: Record<number, any> | null } | undefined} data
 * @returns {{ anime: { id: number, title: string } | null | undefined, heroes: any[] }[]} anime: undefined — ещё неизвестно, null — не из аниме
 */
export function groupHeroes(list, data) {
    const groups = [];

    for (const hero of list) {
        const homes = data?.homes[hero.id];
        const same = groups.find((x) => x.anime && homes?.some(({ id }) => id === x.anime.id));

        if (same) same.heroes.push(hero);
        else groups.push({ anime: homes && (homes.find((x) => isStarted(data.rates?.[x.id])) ?? homes[0] ?? null), heroes: [hero] });
    }

    return groups;
}

/**
 * @param {string} uid - чей профиль
 * @param {{ viewer: string | null, key: string, keep: number, fav: any, ratesOf: (ids: number[]) => Promise<any[]> }} options
 *  ratesOf — записи этих аниме в списке хозяина профиля
 */
export function heroesOf(uid, { viewer, key, keep, fav, ratesOf }) {
    const watchers = new Set();
    /** null — загружается @type {Map<number, any[] | null>} */
    const casts = new Map();
    const asked = new Set();

    const favorites = () => fav.data?.characters ?? [];

    const state = resource(key, {
        keep,
        load: async () => {
            await fav.check();
            if (!fav.data) throw fav.error;

            const list = favorites();
            if (!isFew(list)) return { data: { homes: {}, rates: {} } };

            const before = state.data;
            const homes = Object.fromEntries(await Promise.all(list.map(async ({ id }) => {
                const about = aboutCharacter(id);
                await about.ready();
                if (!about.data) await about.check();
                return [id, about.data?.animes ?? before?.homes[id] ?? []];
            })));

            return { data: { homes, rates: await rated([...new Set(Object.values(homes).flat().map((x) => x.id))], before) } };
        }
    });

    /** null — список закрыт или не ответил: как смотрят, неизвестно */
    async function rated(ids, before) {
        if (ids.length === 0) return {};

        try {
            return Object.fromEntries((await ratesOf(ids)).map((x) => [x.target_id, pick(x)]));
        } catch (err) {
            console.log('[heroes]', err);
            return err?.status === 403 ? null : before?.rates ?? null;
        }
    }

    const show = () => { for (const callback of [...watchers]) callback({ data: state.data, error: state.error }); };

    async function loadCast(id) {
        casts.set(id, null);

        const cast = await castOfAnime(id).catch((err) => { console.log('[heroes] cast', err); return []; });
        casts.set(id, cast);
        show();
    }

    return {
        watch(callback) {
            watchers.add(callback);

            const offs = [
                state.watch(callback),
                // Постер, год и число серий приходят позже
                titles.watch(() => { if (isFew(favorites())) callback({ data: state.data, error: state.error }); }),
                () => watchers.delete(callback)
            ];
            return () => { for (const off of offs) off(); };
        },

        retry: () => state.retry(),

        /** @param {any[]} list - любимые, главный герой первый; null — их слишком много или нет */
        groups(list) {
            if (!isFew(list)) return null;

            // Персонажа добавили после загрузки
            const fresh = state.data ? list.filter((x) => !state.data.homes[x.id] && !asked.has(x.id)) : [];
            if (fresh.length > 0) {
                for (const { id } of fresh) asked.add(id);
                queueMicrotask(() => state.retry());
            }

            return groupHeroes(list, state.data).map(({ anime, heroes }) => {
                if (!anime) return { anime: anime === undefined && !state.error ? undefined : null, heroes };

                const known = titles.of(anime.id);
                return {
                    heroes,
                    anime: { ...known, title: anime.title },
                    rate: state.data.rates?.[anime.id] ?? null,
                    started: isStarted(state.data.rates?.[anime.id]),
                    /** Известно ли, как хозяин смотрит */
                    open: state.data.rates !== null
                };
            });
        },

        /** Кого ещё добавить: по очереди из каждого начатого аниме, в незнакомом герои — спойлер. undefined — ещё неизвестно */
        others(groups, list) {
            if (groups.some((x) => x.anime === undefined)) return undefined;

            const have = new Set(list.map((x) => x.id));
            const from = groups.filter((x) => x.started).map((x) => x.anime.id);

            for (const id of from) if (!casts.has(id)) loadCast(id);

            if (from.some((id) => casts.get(id) === null)) return undefined;

            const rows = from.map((id) => casts.get(id).filter((x) => !have.has(x.id)));
            const found = new Map();
            for (let i = 0; rows.some((x) => i < x.length); i++) for (const row of rows) if (row[i]) found.set(row[i].id, row[i]);

            return [...found.values()].slice(0, OFFER);
        },

        /**
         * Своё аниме в планы или обратно: видно сразу
         * @param {number} aid
         * @param {object | null} rate - что записать; null — убрать из списка
         */
        plan(aid, rate) {
            const old = state.data.rates[aid];
            const put = (value) => {
                const rates = { ...state.data.rates, [aid]: value };
                if (!value) delete rates[aid];
                return { ...state.data, rates };
            };

            return state.edit(put(rate), async () => {
                if (!rate) {
                    await shiki(() => UserRates.show(old.id).DELETE(), { priority: 10 });
                    return;
                }

                const { score, text } = rate;
                const saved = await shiki(() => UserRates.list().POST({
                    user_rate: { user_id: viewer, target_id: aid, target_type: 'Anime', status: 'planned', ...(score && { score }), ...(text && { text }) }
                }), { priority: 10 });

                return { data: put(pick(saved)) };
            });
        }
    };
}
