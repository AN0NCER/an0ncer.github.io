import { TCache } from "./tun.cache.js";

/**
 * Данные, которые сразу показываются из памяти устройства и сами обновляются.
 *
 *   const friends = resource('profile:1:2:friends', { load: async () => ({ data: await … }) });
 *   const off = friends.watch(({ data, error }) => …);
 *
 * Подписчик вызывается, когда данные появились или изменились, а не на каждый ответ сервера.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Проверенное недавно не проверяется снова */
const FRESH = 60 * 1000;

/** Столько в фоне — и возврат считается новым открытием */
const AWAY = 30 * 60 * 1000;

/** Хранилище браузера иногда не отвечает вовсе: дольше его не ждём */
const STORE_WAIT = 1000;

const cache = new TCache();

const read = (key) => Promise.race([
    cache.get('requests', key),
    new Promise((resolve) => setTimeout(resolve, STORE_WAIT, null))
]);

const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** @type {Map<string, TResource>} */
const resources = new Map();

/**
 * @template T
 * @typedef {Object} TResourceOptions
 * @property {(known: { rev?: string }) => Promise<{ data: T, rev?: string } | { same: true }>} load
 *  запрос к серверу. `same` — с меткой `rev` ничего не изменилось. Не получилось — исключение
 * @property {number} [keep] - сколько хранить на устройстве, мс; 0 — только пока открыта страница
 * @property {boolean} [eager] - спрашивать сервер при каждом открытии страницы, даже если проверяли только что.
 *  Для своего сервера с меткой `rev`: ответ «то же самое» ничего не стоит
 * @property {number} [version] - поднять, если поменялся вид данных: прежняя запись не подойдёт
 */

/** @template T */
class TResource {
    /** @type {Set<(state: { data: T | undefined, error: any }) => void>} */
    #watchers = new Set();

    #data = undefined;
    #rev = undefined;
    #error = null;

    /** Когда сервер последний раз подтвердил данные */
    #at = 0;

    /** Номер изменения: ответ, отправленный до него, уже устарел */
    #turn = 0;

    /** Сколько своих изменений ещё не подтвердил сервер */
    #pending = 0;

    /** Отказано в изменении, поверх которого сделали следующее: каким всё стало, знает только сервер */
    #unsure = false;

    #opening = null;
    #checking = null;

    /** @param {string} key @param {TResourceOptions<T>} options */
    constructor(key, { load, keep = 7 * DAY, version = 1, eager = false }) {
        this.key = key;
        this.load = load;
        this.keep = keep;
        this.version = version;
        this.eager = eager;
    }

    get data() { return this.#data; }

    /** Почему не удалась последняя проверка; данные при этом могут быть */
    get error() { return this.#error; }

    get watched() { return this.#watchers.size > 0; }

    /**
     * Подписаться. Первая подписка загружает данные
     * @param {(state: { data: T | undefined, error: any }) => void} callback
     * @returns {() => void} отписаться
     */
    watch(callback) {
        this.#watchers.add(callback);

        if (this.#data !== undefined || this.#error) callback({ data: this.#data, error: this.#error });
        this.check();

        return () => this.#watchers.delete(callback);
    }

    /**
     * Спросить сервер, не изменилось ли что-нибудь. Не бросает исключений: ошибка — в `error`
     * @param {{ force?: boolean }} [options] - force: даже если проверяли только что
     */
    async check({ force = false } = {}) {
        await this.#open();

        // Проверка, начатая до своего изменения, ответит старым: такую не ждём
        if (this.#checking && this.#checking.turn === this.#turn) return this.#checking.task;
        if (!force && Date.now() - this.#at < FRESH) return;

        const checking = { turn: this.#turn };
        checking.task = this.#request(checking.turn).finally(() => {
            if (this.#checking === checking) this.#checking = null;
        });

        this.#checking = checking;
        return checking.task;
    }

    /** Сохранённое на устройстве прочитано: оно в `data`, если было. Сервер не спрашивается */
    ready() { return this.#open(); }

    /** Кнопка «Повторить» */
    retry() { return this.check({ force: true }); }

    /**
     * Своё изменение: видно сразу, а если сервер отказал — возвращается как было
     * @param {T} next
     * @param {() => Promise<{ data: T, rev?: string } | void>} send - ответ с данными заменит `next`
     * @returns {Promise<void>} исключение — то, что бросил `send`
     */
    async edit(next, send) {
        await this.#open();

        const before = { data: this.#data, rev: this.#rev, at: this.#at };
        const turn = ++this.#turn;

        this.#pending++;
        this.#show(next);

        try {
            const answer = await send();
            if (turn !== this.#turn) return;

            this.#show(answer ? answer.data : next);
            // Без метки сервера следующая проверка загрузит данные целиком
            this.#rev = answer?.rev;
            this.#at = answer ? Date.now() : 0;
            this.#save();
        } catch (err) {
            this.#unsure = true;

            if (turn === this.#turn) {
                this.#turn++;
                this.#rev = before.rev;
                this.#at = before.at;
                this.#show(before.data);
            }

            throw err;
        } finally {
            if (--this.#pending === 0 && this.#unsure) {
                this.#unsure = false;
                this.check({ force: true });
            }
        }
    }

    /** Показать сохранённое на устройстве: один раз */
    #open() {
        return this.#opening ??= (this.keep ? read(this.key) : Promise.resolve(null)).then((saved) => {
            if (saved?.v !== this.version || this.#data !== undefined) return;

            this.#rev = saved.rev;
            this.#at = this.eager ? 0 : saved.at;
            this.#show(saved.data);
        });
    }

    async #request(turn) {
        const actual = () => turn === this.#turn && this.#pending === 0;

        try {
            const answer = await this.load({ rev: this.#data === undefined ? undefined : this.#rev });
            if (!actual()) return;

            if (!answer.same) {
                this.#rev = answer.rev;
                this.#show(answer.data);
            }

            this.#error = null;
            this.#at = Date.now();
            this.#save();
        } catch (err) {
            if (!actual()) return;

            this.#error = err;
            // Есть что показать — страница остаётся как есть
            if (this.#data === undefined) this.#emit();
        }
    }

    #show(data) {
        if (this.#data !== undefined && same(this.#data, data)) return;

        this.#data = data;
        this.#error = null;
        this.#emit();
    }

    #emit() {
        for (const callback of [...this.#watchers]) {
            // Ошибка в одном блоке не должна мешать остальным
            try {
                callback({ data: this.#data, error: this.#error });
            } catch (err) {
                console.error(`[resource] ${this.key}`, err);
            }
        }
    }

    #save() {
        if (!this.keep) return;
        cache.put('requests', this.key, { v: this.version, at: this.#at, rev: this.#rev, data: this.#data }, this.keep);
    }
}

/**
 * Данные по ключу: у одного ключа они общие для всех блоков страницы
 * @template T
 * @param {string} key - если сервер отдаёт разным людям разное, в ключе должно быть, кто смотрит
 * @param {TResourceOptions<T>} options - нужны при первом обращении
 * @returns {TResource<T>}
 */
export function resource(key, options) {
    if (!resources.has(key)) resources.set(key, new TResource(key, options));
    return resources.get(key);
}

let recentQueue = Promise.resolve();

/**
 * Хранить на устройстве только последние открытые: лишние удаляются целиком
 * @param {string} list - название списка
 * @param {string} id - что открыли
 * @param {{ max: number, keys: (id: string) => string[] }} options - keys: под какими ключами лежит открытое
 */
export function keepRecent(list, id, { max, keys }) {
    const name = `${list}:recent`;

    recentQueue = recentQueue.then(async () => {
        const known = await read(name) ?? [];
        const next = [id, ...known.filter((x) => x !== id)];

        for (const old of next.splice(max)) {
            for (const key of keys(old)) await cache.delete('requests', key);
        }

        await cache.put('requests', name, next, 365 * DAY);
    }).catch((err) => console.log('[resource] recent', err));

    return recentQueue;
}

/* ---------- возврат на страницу ---------- */

const checkAll = () => {
    for (const item of resources.values()) if (item.watched) item.check();
};

let hiddenAt = document.hidden ? Date.now() : 0;

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        hiddenAt = Date.now();
        return;
    }

    if (hiddenAt && Date.now() - hiddenAt >= AWAY) checkAll();
    hiddenAt = 0;
});

// Кнопка «Назад»: браузер вернул страницу такой, какой её оставили
window.addEventListener('pageshow', (e) => { if (e.persisted) checkAll(); });

window.addEventListener('online', checkAll);
