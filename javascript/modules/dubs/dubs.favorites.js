/**
 * Избранные озвучки — один список для плеера, страниц озвучек и поиска (translation.id).
 *
 * Список хранится на устройстве, поэтому работает и без аккаунта. С аккаунтом Shikimori
 * он ещё и общий для устройств: изменения уходят на сервер, в ответ приходит весь список.
 *
 * Студия в избранном, если там есть любая её ветка. id студии из API — translation.id
 * её основной ветки: его и добавляем, убираем — все ветки студии.
 */

const KEY = 'save-translations';
/** Прежний отдельный список избранных студий — переносится в KEY один раз */
const OLD_KEY = 'tun-dubs-favorites';
/** Прежние отдельные списки аниме, save-translations-<id>, — тоже переносятся один раз */
const ANIME_KEY = /^save-translations-\d+$/;
/**
 * Что ещё не отправлено: { [id]: { on, t, u } }. t — когда, u — в чьём аккаунте
 * (null — без аккаунта, такое добавление уйдёт в первый же, в который войдут)
 */
const QUEUE_KEY = 'dubs-fav-queue';
/** Чей список лежит в KEY и когда сверялись: { uid, at } */
const SYNC_KEY = 'dubs-fav-sync';

/** Сверяемся не чаще, мс. Неотправленное уходит без этой паузы */
const SYNC_GAP = 60 * 1000;
/** Нажатия на звезду подряд уходят одним запросом, мс */
const SEND_DELAY = 800;
/** Сколько после загрузки страницы ждать входа в аккаунт, мс */
const LOGIN_WAIT = 20 * 1000;
/** Больше за один запрос не отправляем */
const SEND_MAX = 1000;

/** @typedef {{ on: boolean, t: number, u: string | null }} FavChange */

const read = (key, fallback) => {
    try {
        return JSON.parse(localStorage.getItem(key)) ?? fallback;
    } catch {
        return fallback;
    }
};

const write = (key, value) => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
        console.warn('[dubs] избранное не сохранилось', err);
    }
};

/** @param {string} key @returns {number[]} */
const readList = (key) => {
    const raw = read(key, []);
    return Array.isArray(raw) ? raw.filter(Number.isInteger) : [];
};

/** @returns {Record<string, FavChange>} */
const readQueue = () => read(QUEUE_KEY, {});

/** @returns {{ uid: string | null, at: number }} */
const readSync = () => read(SYNC_KEY, { uid: null, at: 0 });

/** Аккаунт, в который вошли на этом устройстве */
const account = () => {
    const id = read('hub-whoami', null)?.id;
    return id ? String(id) : null;
};

const ids = new Set(readList(KEY));

/** @type {Set<(changes: {id: number, on: boolean}[]) => void>} */
const listeners = new Set();

/** Заменить список и сообщить, что поменялось @param {number[]} list */
function replace(list) {
    const next = new Set(list);
    const changes = [
        ...[...ids].filter((id) => !next.has(id)).map((id) => ({ id, on: false })),
        ...[...next].filter((id) => !ids.has(id)).map((id) => ({ id, on: true })),
    ];

    ids.clear();
    next.forEach((id) => ids.add(id));

    if (changes.length) listeners.forEach((fn) => fn(changes));
}

(() => {
    const old = readList(OLD_KEY);
    if (!old.length) return;
    old.forEach((id) => ids.add(id));
    write(KEY, [...ids]);
    try { localStorage.removeItem(OLD_KEY); } catch { }
})();

// Избранное поменяли в другой вкладке
window.addEventListener('storage', (e) => {
    if (e.key === KEY) replace(readList(KEY));
});

// ─── Список ───────────────────────────────────────────────────

/**
 * @typedef {number | {id: number, members?: {id: number}[]}} TFavStudio
 *  студия из API (с ветками) или просто её id
 */

/** @param {TFavStudio} s */
const studioIds = (s) => (typeof s === 'object' && s
    ? [s.id, ...(s.members || []).map((m) => m.id)]
    : [s]);

/** @param {TFavStudio} s */
export const isFav = (s) => studioIds(s).some((id) => ids.has(id));

/** Все избранные translation.id — API озвучек сам находит по ним студии */
export const favIds = () => [...ids];

/**
 * Список изменился: здесь, в другой вкладке или на другом устройстве
 * @param {(changes: {id: number, on: boolean}[]) => void} fn
 */
export const onFav = (fn) => { listeners.add(fn); };

/**
 * Добавить или убрать озвучки
 * @param {number[]} list
 * @param {boolean} on
 */
export function setFav(list, on) {
    // Другая вкладка могла изменить список только что
    const next = new Set(readList(KEY));
    const queue = readQueue();
    const { uid } = readSync();
    const t = Date.now();

    for (const id of list) {
        if (next.has(id) === on) continue;

        if (on) {
            next.add(id);
            queue[id] = { on, t, u: account() };
        } else {
            next.delete(id);
            // Список ещё ничей: на сервере озвучки нет, и убирать её там не нужно
            if (uid) queue[id] = { on, t, u: uid };
            else delete queue[id];
        }
    }

    write(QUEUE_KEY, queue);
    write(KEY, [...next]);
    replace([...next]);
    plan();
}

/**
 * Добавить или убрать студию.
 * @param {TFavStudio} s
 * @returns {boolean} в избранном ли теперь
 */
export function toggleFav(s) {
    const all = studioIds(s);
    if (isFav(s)) setFav(all, false);
    else setFav([all[0]], true);

    return isFav(s);
}

// ─── Аккаунт ──────────────────────────────────────────────────

let sending = 0;
/** @type {Promise<void> | null} */
let syncing = null;

/** Отправить после паузы @param {number} [delay] */
function plan(delay = SEND_DELAY) {
    clearTimeout(sending);
    sending = setTimeout(() => {
        sending = 0;
        sync();
    }, delay);
}

/** Неотправленное, которое относится к этому аккаунту @param {string} uid @returns {[string, FavChange][]} */
const queued = (uid) => Object.entries(readQueue()).filter(([, x]) => x.u === null || x.u === uid);

/**
 * Что отправить: изменения из очереди, а если список ещё ничей — его целиком.
 * У озвучек, добавленных раньше, время неизвестно — они уходят без age
 * @param {string} uid
 */
function changesFor(uid) {
    const now = Date.now();
    const queue = queued(uid).slice(0, SEND_MAX);
    const items = queue.map(([id, x]) => ({ id: Number(id), on: x.on, age: Math.max(0, now - x.t) }));

    if (!readSync().uid) {
        const known = new Set(items.map((x) => x.id));
        items.push(...readList(KEY).filter((id) => !known.has(id)).map((id) => ({ id, on: true })));
    }

    return { items: items.slice(0, SEND_MAX), sent: new Map(queue) };
}

/** Сервер ответил списком @param {string} uid @param {number[]} list @param {Map<string, FavChange>} sent */
function accept(uid, list, sent) {
    const queue = readQueue();
    for (const [id, x] of sent) {
        // Пока отправляли, на звезду могли нажать ещё раз
        if (queue[id]?.t === x.t) delete queue[id];
    }
    write(QUEUE_KEY, queue);
    write(SYNC_KEY, { uid, at: Date.now() });

    const next = new Set(list);
    for (const [id, x] of queued(uid)) next[x.on ? 'add' : 'delete'](Number(id));

    write(KEY, [...next]);
    replace([...next]);
}

/** Отправить изменения и забрать общий список. Без аккаунта ничего не делает */
export function sync() {
    syncing ??= exchange()
        .catch((err) => console.warn('[dubs] избранное не синхронизировалось', err))
        .finally(() => { syncing = null; });
    return syncing;
}

async function exchange() {
    if (!navigator.onLine) return;

    const [{ Hub }, { Tunime }] = await Promise.all([
        import('../../core/hub.core.js'),
        import('../api.tunime.js'),
    ]);

    if (!await Hub.access({ scope: 'acc', timeout: LOGIN_WAIT })) return;

    const uid = account();
    if (!uid) return;

    const { items, sent } = changesFor(uid);
    const last = readSync();
    if (!items.length && last.uid === uid && Date.now() - last.at < SYNC_GAP) return;

    const response = items.length
        ? await Tunime.dubs.favorites.update(items)
        : await Tunime.dubs.favorites.get();

    if (!response.complete || !Array.isArray(response.value?.data)) return;

    // Пока ждали ответ, могли войти в другой аккаунт
    if (response.value.uid !== uid || account() !== uid) return;

    accept(uid, response.value.data, sent);

    // Нажали, пока отправляли
    if (queued(uid).length) plan();
}

// Как обычное добавление: с аккаунтом озвучки попадут и на другие устройства
(() => {
    const keys = Object.keys(localStorage).filter((key) => ANIME_KEY.test(key));
    if (!keys.length) return;
    setFav([...new Set(keys.flatMap(readList))], true);
    // Не поместилось в хранилище — прежние списки остаются
    const saved = new Set(readList(KEY));
    keys.filter((key) => readList(key).every((id) => saved.has(id))).forEach((key) => localStorage.removeItem(key));
})();

/** Странице не мешаем: сверка — после загрузки */
const start = () => plan(1000);
if (document.readyState === 'complete') start();
else window.addEventListener('load', start, { once: true });

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') plan();
    // Уходят со страницы — паузу не ждём
    else if (sending) plan(0);
});

window.addEventListener('online', () => plan());
