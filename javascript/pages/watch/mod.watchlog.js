import { Tunime } from "../../modules/api.tunime.js";
import { $ID, Player } from "../watch.js";
import { DBAnime } from "./mod.db.js";
import { tAnime } from "./mod.resource.js";
import { Tracker } from "./mod.track.js";
import { URate } from "./mod.urate.js";
import { Private } from "./mod_private.js";

/**
 * @typedef {import("./mod.track.js").TrackState} TrackState
 */

/**
 * @typedef {Object} WatchEvent
 * @property {'start' | 'done' | 'pos' | 'reopen'} type
 * @property {number} aid
 * @property {number} ep
 * @property {number} t - когда событие произошло, по часам устройства
 * @property {number} [dub]
 * @property {number} [pos] - секунда серии
 * @property {number} [dur] - длина серии, секунд
 * @property {boolean} [manual] - серия отмечена вручную, а не досмотрена
 * @property {boolean} [final] - последняя серия вышедшего аниме
 * @property {boolean} [fresh] - до этого серий в списке не было
 */

/**
 * Место остановки
 * @typedef {Object} WatchLast
 * @property {number} ep - серия
 * @property {number} pos - секунда серии
 * @property {number} [dur] - длина серии, секунд
 * @property {number} [dub] - id озвучки
 * @property {boolean} done - серия досмотрена, продолжать со следующей
 * @property {number} at - метка версии: когда место записано
 */

const OUTBOX_KEY = 'watch-outbox';
const OUTBOX_MAX = 50;

/** Ответы, после которых событие остаётся в очереди */
const KEEP = new Set([0, 401, 429, 600]);

/** Позиция одной серии уходит не чаще, мс */
const POS_GAP = 15 * 1000;
/** Меньше этого просмотра — позицию ещё рано сохранять, секунд */
const POS_MIN_WATCHED = 5;

/** Id аниме числом */
const aid = () => Number($ID);

/** Последняя серия вышедшего аниме */
export const isLast = (ep) => tAnime?.status === 'released' && tAnime.episodes > 0 && ep === tAnime.episodes;

/**
 * Очередь отправки событий. Лежит в localStorage:
 * неотправленное уходит при следующем заходе на страницу
 */
const Outbox = {
    busy: false,

    /** @returns {WatchEvent[]} */
    list() {
        try {
            return JSON.parse(localStorage.getItem(OUTBOX_KEY)) ?? [];
        } catch {
            return [];
        }
    },

    save(list) {
        localStorage.setItem(OUTBOX_KEY, JSON.stringify(list.slice(-OUTBOX_MAX)));
    },

    /** Есть неотправленное по этому аниме */
    pending() {
        return this.list().some(x => x.aid === aid());
    },

    /** @param {WatchEvent} event */
    push(event) {
        let list = this.list();

        // Позиция нужна только последняя
        if (event.type === 'pos') {
            list = list.filter(x => !(x.type === 'pos' && x.aid === event.aid));
        }

        list.push(event);
        this.save(list);
        this.flush();
    },

    async flush() {
        if (this.busy) return;
        this.busy = true;

        try {
            // Очередь перечитывается на каждом шаге: за время запроса в неё могли добавить
            for (let i = 0; i < OUTBOX_MAX * 2; i++) {
                const [event] = this.list();
                if (!event) break;

                // Событие могло пролежать в очереди: сообщаем, как давно оно было
                const { t, ...body } = event;
                const response = await Tunime.watch.event({ ...body, age: Math.max(0, Date.now() - (t ?? Date.now())) });
                const keep = !response.complete && (KEEP.has(response.status) || response.status >= 500);

                // Сервер недоступен — остальное тоже не дойдёт
                if (keep) break;

                const sent = JSON.stringify(event);
                this.save(this.list().filter(x => JSON.stringify(x) !== sent));

                if (response.complete) acknowledge(event, response.value?.last);
            }
        } finally {
            this.busy = false;
        }
    }
};

/**
 * Запоминает метку версии, если в ответе лежит место остановки из этого события,
 * а не более свежее с другого устройства
 * @param {WatchEvent} event
 * @param {WatchLast | null | undefined} last
 */
function acknowledge(event, last) {
    if (!last || event.aid !== aid() || event.manual || event.type === 'reopen') return;

    const done = event.type === 'done';
    const own = last.ep === event.ep && last.done === done && last.pos === (done ? 0 : event.pos ?? 0);

    if (own) DBAnime.set('anime', 'hub', last.at);
}

/**
 * @param {WatchEvent['type']} type
 * @param {number} ep
 * @param {Partial<WatchEvent>} [extra]
 */
function send(type, ep, extra = {}) {
    if (Private.INCOGNITO) return;

    Outbox.push({
        type,
        aid: aid(),
        ep,
        dub: Player.CTranslation.id,
        t: Date.now(),
        ...extra
    });
}

/** Целые секунды или undefined, если значения нет */
const seconds = (value) => value > 0 ? Math.floor(value) : undefined;

export const WatchLog = {
    /** @type {Promise<WatchLast | null> | null} */
    loading: null,

    /** Какая позиция ушла последней */
    sent: { ep: 0, at: 0 },

    /**
     * Серий в списке ещё нет: с этого события аниме считается начатым.
     * Проверять до запроса, который меняет список
     */
    fresh() {
        const rate = URate.uRate;
        if (!URate.isLogged || rate?.episodes > 0) return false;

        // Просмотренное и пересмотр начаты раньше
        return rate?.status !== 'completed' && rate?.status !== 'rewatching';
    },

    /**
     * Серия отмечена вручную, без просмотра
     * @param {number} ep
     * @param {boolean} fresh - значение fresh() до изменения списка
     */
    manual(ep, fresh) {
        send('done', ep, { manual: true, final: isLast(ep), fresh });
    },

    /** Статус «просмотрено» отменён */
    reopen() {
        send('reopen', 0);
    },

    /** Идёт запрос к списку, о котором журналу сообщат отдельно */
    owned: 0,

    /**
     * Выполняет запрос к списку, не считая смену статуса нажатием кнопки
     * @template T
     * @param {() => Promise<T>} request
     * @returns {Promise<T>}
     */
    async own(request) {
        this.owned++;
        try {
            return await request();
        } finally {
            this.owned--;
        }
    },

    /**
     * Запрашивает место остановки. Вызывается заранее, чтобы ответ
     * успел прийти к запуску плеера
     */
    preload() {
        this.loading ??= Tunime.watch.get(aid()).then((response) => {
            if (!response.complete || !response.parsed) return null;
            return response.value?.data?.last ?? null;
        }).catch(() => null);
    },

    /**
     * Место остановки, если ответ успел прийти
     * @param {number} wait - сколько ждать ответа, мс
     * @returns {Promise<WatchLast | null>}
     */
    last(wait) {
        if (!this.loading) return Promise.resolve(null);

        return Promise.race([
            this.loading,
            new Promise((resolve) => setTimeout(resolve, wait, null))
        ]);
    },

    /** Есть неотправленные события по этому аниме */
    pending() {
        return Outbox.pending();
    },

    /**
     * Сообщает, на какой серии и секунде остановились
     * @param {{select?: boolean, force?: boolean}} [options]
     *  select — серию или озвучку только что выбрали, позиция может быть нулевой;
     *  force — отправить, даже если позиция недавно уходила
     */
    position({ select = false, force = false } = {}) {
        if (!URate.isLogged || Private.INCOGNITO) return;

        const ep = Player.CEpisodes.selected;
        const state = Tracker.state;
        const playing = state?.episode === ep;

        // Без просмотра позиции нет: ноль затёр бы сохранённое место
        if (!select && !(playing && state.watched >= POS_MIN_WATCHED)) return;

        const now = Date.now();
        if (!select && !force && this.sent.ep === ep && now - this.sent.at < POS_GAP) return;

        this.sent = { ep, at: now };

        send('pos', ep, {
            pos: playing ? Math.floor(state.position) : 0,
            dur: playing ? seconds(state.duration) : undefined
        });
    },

    init() {
        Outbox.flush();

        Tracker.on('started', (state) => {
            this.sent = { ep: state.episode, at: Date.now() };

            send('start', state.episode, {
                pos: Math.floor(state.position),
                dur: seconds(state.duration),
                fresh: this.fresh()
            });
        });

        Tracker.on('watched', (state) => {
            send('done', state.episode, { final: isLast(state.episode), fresh: this.fresh() });
        });

        // Где остановились — при уходе со страницы
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') this.position({ force: true });
        });

        // Статус «просмотрено» поставили кнопкой
        URate.on('update', (rate, { changed, user_handler }) => {
            if (this.owned || !user_handler || !changed.includes('status') || rate?.status !== 'completed') return;

            send('done', rate.episodes, { manual: true, final: true });
        });
    }
};
