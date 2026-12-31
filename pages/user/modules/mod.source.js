import { Achievements, UserRates, Users } from "/javascript/modules/api.shiki.js";
import { Collections, Tunime } from "/javascript/modules/api.tunime.js";
import { shiki } from "/javascript/modules/shiki.queue.js";
import { advicesOf, collectionsChanged } from "/javascript/modules/tun.advice.js";
import { favoritesOf, setFavorites } from "/javascript/modules/tun.favorites.js";
import { frames } from "/javascript/modules/tun.frames.js";
import { friendsKey, friendsOf, friendsStatus, setFriend } from "/javascript/modules/tun.friends.js";
import { answered, saveProfile } from "/javascript/modules/tun.profile.js";
import { keepRecent, resource } from "/javascript/modules/tun.resource.js";
import { people } from "./mod.character.js";
import { heroesOf } from "./mod.heroes.js";
import { toEvents } from "./mod.history.js";
import { packAchievements } from "./mod.level.js";
import { tasteOf } from "./mod.taste.js";
import { details, titles } from "./mod.titles.js";

/**
 * Откуда берётся каждая часть профиля и сколько хранится.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Сколько чужих профилей помнить */
const RECENT_MAX = 30;

/** Части, которые лежат на устройстве */
/** Оценок по id Shikimori отдаёт не больше за запрос; любимых больше MARKS_FEW — быстрее взять весь список */
const MARKS = 10;
const MARKS_FEW = 30;

const PARTS = ['head', 'hub', 'fav', 'marks', 'ach', 'hist', 'cols', 'recs', 'scores', 'heroes'];

/** Сколько событий истории в одной странице */
const HISTORY = 30;

/**
 * @typedef {Object} THead - то, что известно Shikimori
 * @property {number} id
 * @property {string} nickname
 * @property {string} avatar
 * @property {boolean} friend - в друзьях у того, кто смотрит
 * @property {{ planned: number, watching: number, completed: number, on_hold: number, dropped: number }} anime
 */

/** Только то, что показываем: «был в сети» меняется каждый раз и перерисовывал бы шапку */
function toHead(user) {
    const anime = { planned: 0, watching: 0, completed: 0, on_hold: 0, dropped: 0 };

    // watching здесь уже вместе с пересмотром
    for (const { name, size } of user.stats?.statuses?.anime ?? []) {
        if (name in anime) anime[name] = size;
    }

    return {
        id: user.id,
        nickname: user.nickname,
        avatar: user.image?.x160 ?? user.avatar,
        friend: user.in_friends === true,
        anime
    };
}

/** Страница истории. Shikimori присылает на одно событие больше, если есть следующая */
async function loadHistory(uid, page) {
    const list = await shiki(() => Users.history(uid, { target_type: 'Anime', limit: HISTORY, page }).GET());
    return { events: toEvents(list.slice(0, HISTORY)), more: list.length > HISTORY };
}

/**
 * @param {string} uid - чей профиль
 * @param {string | null} viewer - кто смотрит; null — без входа
 */
export function profileSource(uid, viewer) {
    const mine = uid === viewer;
    const prefix = `profile:${viewer ?? 'guest'}`;
    const key = (id, part) => `${prefix}:${id}:${part}`;
    const keep = mine ? 30 * DAY : 7 * DAY;

    if (!mine) keepRecent(prefix, uid, { max: RECENT_MAX, keys: (id) => [...PARTS.map((part) => key(id, part)), friendsKey(id)] });

    const head = resource(key(uid, 'head'), {
        keep,
        load: async () => ({ data: toHead(await shiki(() => Users.show(uid).GET(viewer !== null), { priority: 10 })) })
    });

    const live = liveState();

    const hub = resource(key(uid, 'hub'), {
        keep,
        // Профиль могли изменить с другого устройства только что
        eager: true,
        load: async ({ rev }) => {
            try {
                const value = answered(await Tunime.api.profile(uid).GET(rev));
                live.set(value.live);

                return value.modified ? { data: value.data, rev: value.rev } : { same: true };
            } catch (err) {
                live.forget(err);
                throw err;
            }
        }
    });

    const shikimori = (part, load, version) => resource(key(uid, part), { keep, version, load: async () => ({ data: await load() }) });

    const fav = favoritesOf(uid, { viewer: viewer ?? 'guest', keep });

    /** Записи этих аниме в списке хозяина профиля @param {number[]} ids */
    const ratesOf = async (ids) => {
        const ask = (query) => shiki(() => UserRates.list({ user_id: uid, target_type: 'Anime', ...query }).GET(viewer !== null), { priority: 4 });

        const parts = [];
        for (let i = 0; i < ids.length; i += MARKS) parts.push({ target_id: ids.slice(i, i + MARKS).join(',') });

        const rates = (await Promise.all((ids.length > MARKS_FEW ? [{}] : parts).map(ask))).flat();
        const wanted = new Set(ids);
        return rates.filter((x) => wanted.has(x.target_id));
    };

    /** Его оценки этим аниме: { id: оценка } @param {number[]} ids */
    const scoresOf = async (ids) => Object.fromEntries((await ratesOf(ids)).filter((x) => x.score > 0).map((x) => [x.target_id, x.score]));

    /** Оценки любимых аниме */
    const marks = shikimori('marks', async () => {
        // Сохранённый список мог устареть: оценки нужны и у только что добавленных
        await fav.check();
        if (!fav.data) throw fav.error;
        return scoresOf(fav.data.animes.map((x) => x.id));
    });

    const hist = shikimori('hist', () => loadHistory(uid, 1));

    const card = (x) => ({ id: x.cid, title: x.title, count: x.count, cover: x.cover ?? [], open: x.visibility === 'public', at: x.updatedAt });

    const cols = resource(key(uid, 'cols'), {
        keep,
        version: 2,
        // Свои могли изменить на другой странице; чужие метки не имеют
        eager: mine,
        load: async ({ rev }) => {
            const value = answered(mine
                ? await Collections.list({ preview: true, rev })
                : await Collections.user(uid).collections());

            if (value.modified === false) return { same: true };

            const data = value.data.filter((x) => x.kind === 'custom').map(card);

            // Пустому списку метку не верим: в следующий раз спросим заново
            return { data, rev: data.length > 0 ? value.rev : undefined };
        }
    });

    const recs = advicesOf(uid, { viewer: viewer ?? 'guest', keep });

    /** Оценки аниме, которые советует хозяин профиля */
    const scores = shikimori('scores', async () => {
        await recs.check();
        if (!recs.data) throw recs.error;

        const ids = recs.data.map((x) => x.id);
        const found = await scoresOf(ids);
        // Без оценки — null: видно, что про это аниме уже спрашивали
        return Object.fromEntries(ids.map((id) => [id, found[id] ?? null]));
    });
    const rescored = new Set();

    return {
        uid, mine, viewer, head, hub, fav, hist, titles, details, frames, people, marks,

        /** Любимые персонажи вместе с их аниме, пока персонажей немного */
        heroes: heroesOf(uid, { viewer, key: key(uid, 'heroes'), keep, fav, ratesOf }),

        /** Оценка хозяина профиля; null — не ставил или ещё неизвестна */
        markOf: (id) => marks.data?.[id] ?? null,

        live: Object.assign(live, { retry: () => hub.retry() }),
        older: olderHistory(uid, hist),

        ach: shikimori('ach', async () => packAchievements(await shiki(() => Achievements.achievements({ user_id: uid }).GET(), { priority: 5 })), 2),

        cols,

        /** Состав коллекции: id аниме, добавленные последними — первые */
        collection: (cid) => resource(key(uid, `col:${cid}`), {
            keep: 0,
            load: async () => {
                const { items = {} } = answered(await Collections.entity(cid).GET()).data;
                return { data: Object.entries(items).sort((a, b) => b[1] - a[1]).map(([id]) => Number(id)) };
            }
        }),

        /** Завести себе такую же коллекцию: закрытую, пока человек не откроет её сам */
        async copyCollection(title, anime) {
            answered(await Collections.create({ title, anime }));
            collectionsChanged();
        },

        recs, scores,

        /** Оценка к совету; null — не ставил или ещё неизвестна */
        scoreOf(id) {
            // Посоветовали после того, как оценки загрузились
            if (scores.data && !(id in scores.data) && !rescored.has(id)) {
                rescored.add(id);
                scores.retry();
            }
            return scores.data?.[id] ?? null;
        },

        /** Совпадение вкусов с тем, кто смотрит; null — без входа */
        taste: viewer ? tasteOf(viewer) : null,

        friends: friendsOf(uid),
        statuses: friendsStatus(uid),

        /** Мои друзья: кого из чужого списка уже добавили. null — без входа */
        myFriends: viewer ? friendsOf(viewer) : null,

        /** Добавить или убрать любого человека из списка */
        setFriend: (user, on) => setFriend(viewer, user, on),

        /** Добавить или убрать того, чей профиль открыт: кнопка меняется сразу */
        befriend: (on) => {
            const { id, nickname, avatar } = head.data;
            return head.edit({ ...head.data, friend: on }, () => setFriend(viewer, { id, nickname, avatar }, on));
        },

        /**
         * Добавить персонажей в свои любимые или убрать: видно сразу
         * @param {{ id: number, title: string }[]} list
         * @param {boolean} on
         */
        like: (list, on) => setFavorites(viewer, list, on),

        /**
         * Сохранить части профиля: `{ look, blocks, watch, status, about, hero }`. Видно сразу
         * @param {Record<string, any>} parts
         * @returns {Promise<void>} отказ — ProfileError (tun.profile.js), на странице всё как было
         */
        save: (parts) => saveProfile(uid, parts),

        /**
         * Поставить свою картинку или удалить. Ответ приходит после проверки, до этого всё как было
         * @param {'header' | 'avatar'} kind
         * @param {Blob | null} image - null: удалить
         * @returns {Promise<void>} не прошла проверку — ProfileError
         */
        picture: (kind, image) => hub.edit(hub.data, async () => {
            const request = Tunime.api.profile(uid).image(kind);
            const { data, rev } = answered(await (image ? request.POST(image) : request.DELETE()));
            return { data, rev };
        }),

        /**
         * Пожаловаться на этот профиль
         * @param {{ part: string, reason: string, text: string }} complaint
         * @returns {Promise<boolean>} false — такая жалоба сегодня уже была
         */
        report: async (complaint) => !answered(await Tunime.api.profile(uid).report(complaint)).again
    };
}

/** История дальше первой страницы: по кнопке, на устройстве не хранится */
function olderHistory(uid, first) {
    const watchers = new Set();
    let page = 1;
    let value = undefined;

    const show = () => { for (const callback of [...watchers]) callback({ data: value, error: null }); };

    // Первая страница обновилась — остальные сдвинулись. Подписка вместе с блоком: закрытый историю не загружает
    let top = undefined;
    let following = false;

    const follow = () => first.watch(({ data }) => {
        if (!data) return;
        if (top !== undefined && top !== data.events[0]?.id && value) { page = 1; value = undefined; show(); }
        top = data.events[0]?.id;
    });

    return {
        get data() { return value; },

        async next() {
            const { events, more } = await loadHistory(uid, page + 1);
            const known = new Set([...first.data.events, ...value?.events ?? []].map((x) => x.id));

            page++;
            value = { events: [...value?.events ?? [], ...events.filter((x) => !known.has(x.id))], more };
            show();
        },

        watch(callback) {
            watchers.add(callback);
            if (!following) { following = true; follow(); }
            if (value !== undefined) callback({ data: value, error: null });
            return () => watchers.delete(callback);
        }
    };
}

/**
 * «В сети» и «Сейчас смотрю». На устройстве не хранится: через день это неправда
 */
function liveState() {
    /** @type {Set<(value: any) => void>} */
    const watchers = new Set();
    /** undefined — неизвестно, null — не пользуется Tunime */
    let value = undefined;
    let error = null;

    const show = () => { for (const callback of [...watchers]) callback({ data: value, error }); };

    return {
        get data() { return value; },

        /** got — когда пришёл ответ: часы устройства могут не совпадать с серверными */
        set(next) {
            value = next && { ...next, got: Date.now() };
            error = null;
            show();
        },

        /** Хаб не ответил: что сейчас, неизвестно */
        forget(err) {
            value = undefined;
            error = err;
            show();
        },

        /** @param {(state: { data: { online: boolean, lastSeen: string | null, now: any, recent: any[], got: number } | null | undefined, error: any }) => void} callback */
        watch(callback) {
            watchers.add(callback);
            if (value !== undefined || error) callback({ data: value, error });
            return () => watchers.delete(callback);
        }
    };
}
