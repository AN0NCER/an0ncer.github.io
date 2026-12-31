import { Tunime } from "../../modules/api.tunime.js";
import { $ID, Player } from "../watch.js";
import { DBAnime } from "./mod.db.js";
import { Detour } from "./mod.detour.js";
import { tAnime } from "./mod.resource.js";
import { Tracker } from "./mod.track.js";
import { Trial } from "./mod.trial.js";
import { URate } from "./mod.urate.js";
import { Private } from "./mod_private.js";
import { TEvents } from "./utils/util.event.js";

/**
 * @typedef {import("./mod.track.js").TrackState} TrackState
 */

/**
 * @typedef {Object} WatchEvent
 * @property {'start' | 'done' | 'pos' | 'reopen' | 'remove' | 'restore' | 'dismiss'} type
 * @property {number} aid
 * @property {number} ep
 * @property {number} t - когда событие произошло, по часам устройства
 * @property {number} [dub]
 * @property {number} [pos] - секунда серии
 * @property {number} [dur] - длина серии, секунд
 * @property {boolean} [live] - видео идёт; нет — остановилось
 * @property {boolean} [manual] - серия отмечена вручную, а не досмотрена
 * @property {boolean} [final] - последняя серия вышедшего аниме
 * @property {boolean} [fresh] - до этого серий в списке не было
 * @property {number} [from] - какой прошлый просмотр вернуть или больше не предлагать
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

/**
 * Прошлый просмотр: что было в журнале, когда аниме убрали из списка
 * @typedef {Object} WatchPast
 * @property {number} [started_at]
 * @property {number} [finished_at]
 * @property {WatchLast} [last]
 */

/**
 * Журнал просмотра аниме
 * @typedef {Object} WatchJournal
 * @property {number} [started_at] - когда начали смотреть
 * @property {number} [finished_at] - когда досмотрели последнюю серию
 * @property {WatchLast} [last]
 * @property {Record<string, WatchPast>} [archive] - прошлые просмотры, ключ — когда аниме убрали из списка
 * @property {number} [asked] - прошлые просмотры до этого времени больше не предлагать
 */

const OUTBOX_KEY = 'watch-outbox';
const OUTBOX_MAX = 50;

/** Ответы, после которых событие остаётся в очереди */
const KEEP = new Set([0, 401, 429, 600]);

/** Позиция одной серии уходит не чаще, мс */
const POS_GAP = 15 * 1000;
/** Меньше этого просмотра — позицию ещё рано сохранять, секунд */
const POS_MIN_WATCHED = 5;

/** Пока видео идёт, это подтверждается с таким шагом, мс */
const LIVE_EVERY = 5 * 60 * 1000;
/** Столько видео должно идти после остановки, чтобы просмотр считался продолженным, мс */
const LIVE_AFTER = 10 * 1000;
/** То же на скрытой странице: видео может остановиться сразу вслед за ней */
const LIVE_AFTER_HIDDEN = 30 * 1000;
/** Плеер молчит дольше — видео не идёт, мс */
const TICK_GAP = 5 * 1000;

/** События: 'update' — журнал или очередь отправки изменились, 'remove' — аниме убрали из списка */
const events = new TEvents();

/** Журнал из ответа не применён: в очереди были ещё события */
let stale = false;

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

                if (response.complete) {
                    acknowledge(event, response.value?.last);
                    remember(event, response.value);
                }
            }
        } finally {
            this.busy = false;
            events.trigger('update');

            if (stale && !this.pending()) WatchLog.reload();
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
 * Повторяет в загруженном журнале то, что событие изменило на сервере
 * @param {WatchEvent} event
 * @param {{last?: WatchLast | null, journal?: WatchJournal | null} | undefined} value - ответ на событие
 */
function remember(event, value) {
    if (event.aid !== aid()) return;

    // Журнал пришёл целиком. Пока в очереди есть ещё события, он их не учитывает
    if (value?.journal) {
        stale = Outbox.pending();
        if (!stale) WatchLog.journal = value.journal;
        return;
    }

    if (!WatchLog.journal || PAST.has(event.type)) return;

    const last = value?.last;
    const journal = { ...WatchLog.journal };

    if (event.type === 'reopen') delete journal.finished_at;
    if (event.fresh) journal.started_at ??= event.t;
    if (event.type === 'done' && event.final) journal.finished_at ??= event.t;
    if (last) journal.last = last;

    WatchLog.journal = journal;
}

/** События о прошлых просмотрах. Список меняется и в инкогнито, поэтому уходят всегда */
const PAST = new Set(['remove', 'restore', 'dismiss']);

/**
 * @param {'remove' | 'restore' | 'dismiss'} type
 * @param {number} [from]
 */
function sendPast(type, from) {
    Outbox.push({ type, aid: aid(), ep: 0, t: Date.now(), from });
    events.trigger('update');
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
    /** @type {Promise<WatchJournal | undefined> | null} */
    loading: null,

    /**
     * Загруженный журнал; undefined — не загружен, пустой объект — аниме ещё не смотрели
     * @type {WatchJournal | undefined}
     */
    journal: undefined,

    /** Какая позиция ушла последней и шло ли тогда видео */
    sent: { ep: 0, at: 0, live: false },

    /** Воспроизведение без остановок: с какого времени, последний тик и его секунда серии */
    run: { since: 0, at: 0, time: -1 },

    /** Серия шла, когда аниме убрали из списка: её позиция больше не нужна */
    muted: 0,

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

    /**
     * Аниме убрали из списка: даты и место остановки уходят в прошлые просмотры,
     * отсчёт начнётся заново
     */
    removed() {
        // Запись прошлого просмотра придёт с ответом
        if (this.journal) {
            const { started_at, finished_at, last, ...rest } = this.journal;
            this.journal = rest;
        }

        this.muted = Tracker.state?.episode ?? 0;

        sendPast('remove');
        events.trigger('remove');
    },

    /**
     * Возвращает даты прошлого просмотра
     * @param {number} from - ключ в archive
     */
    restore(from) {
        const past = this.journal?.archive?.[from];
        if (!past) return;

        const { [from]: _, ...archive } = this.journal.archive;
        const journal = { ...this.journal, archive, asked: from };

        if (past.started_at) journal.started_at = past.started_at;
        if (past.finished_at) journal.finished_at = past.finished_at;

        // Заново ещё не начинали — возвращается и место остановки
        if (past.last && !this.journal.started_at) {
            journal.last = past.last;
            DBAnime.set('anime', 'hub', 0);
        }

        this.journal = journal;
        sendPast('restore', from);
    },

    /**
     * Больше не предлагать прошлый просмотр
     * @param {number} from - ключ в archive
     */
    dismiss(from) {
        if (this.journal) this.journal = { ...this.journal, asked: from };
        sendPast('dismiss', from);
    },

    /** Когда аниме последний раз убрали из списка, 0 — не убирали */
    removedAt() {
        return Math.max(0, ...Object.keys(this.journal?.archive ?? {}).map(Number));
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
     * Запрашивает журнал. Вызывается заранее, чтобы место остановки
     * успело прийти к запуску плеера. После неудачи запрос можно повторить
     * @returns {Promise<WatchJournal | undefined>}
     */
    preload() {
        this.loading ??= Tunime.watch.get(aid()).then((response) => {
            if (!response.complete || !response.parsed) throw new Error(`watch: ${response.status}`);

            this.journal = response.value?.data ?? {};
            return this.journal;
        }).catch(() => {
            this.loading = null;
            return undefined;
        });

        return this.loading;
    },

    async reload() {
        stale = false;
        this.loading = null;

        await this.preload();
        events.trigger('update');
    },

    /**
     * Место остановки, если ответ успел прийти
     * @param {number} wait - сколько ждать ответа, мс
     * @returns {Promise<WatchLast | null>}
     */
    last(wait) {
        if (!this.loading) return Promise.resolve(null);

        return Promise.race([
            this.loading.then((journal) => journal?.last ?? null),
            new Promise((resolve) => setTimeout(resolve, wait, null))
        ]);
    },

    /** Аниме уже начали на любом устройстве. Журнал не загружен — неизвестно, считаем, что начали */
    begun() {
        if (this.journal) return !!this.journal.last;
        return URate.isLogged && !$PARAMETERS.anime.syncnote;
    },

    /**
     * Журнал обновился или изменилась очередь отправки
     * @param {() => void} callback
     */
    onUpdate(callback) {
        events.on('update', callback);
    },

    /**
     * Аниме убрали из списка
     * @param {() => void} callback
     */
    onRemove(callback) {
        events.on('remove', callback);
    },

    /** Есть неотправленные события по этому аниме */
    pending() {
        return Outbox.pending();
    },

    /**
     * Сообщает, на какой серии и секунде остановились
     * @param {{select?: boolean, force?: boolean, live?: boolean, at?: {ep:number, pos:number, dur?:number}}} [options]
     *  select — серию или озвучку только что выбрали, позиция может быть нулевой;
     *  force — отправить, даже если позиция недавно уходила;
     *  live — видео идёт;
     *  at — серия и секунда, известные без плеера: возврат к прежнему месту
     */
    position({ select = false, force = false, live = false, at } = {}) {
        if (!URate.isLogged || Private.INCOGNITO || Detour.active || Trial.active) return;

        if (at) {
            this.sent = { ep: at.ep, at: Date.now(), live: false };
            send('pos', at.ep, { pos: Math.floor(at.pos) || 0, dur: seconds(at.dur) });
            return;
        }

        const ep = Player.CEpisodes.selected;
        const state = Tracker.state;
        const playing = state?.episode === ep;

        // Без просмотра позиции нет: ноль затёр бы сохранённое место
        if (!select && !(playing && state.watched >= POS_MIN_WATCHED)) return;

        if (!select && this.muted === ep && !URate.uRate) return;

        // Остановку после «видео идёт» сообщаем всегда
        const now = Date.now();
        if (!select && !force && !this.sent.live && this.sent.ep === ep && now - this.sent.at < POS_GAP) return;

        // Следующая серия включилась сама — просмотр не прерывался
        if (select) live = this.sent.live && this.playing();

        this.sent = { ep, at: now, live };

        send('pos', ep, {
            pos: playing ? Math.floor(state.position) : 0,
            dur: playing ? seconds(state.duration) : undefined,
            live: live || undefined
        });
    },

    /** Видео идёт прямо сейчас */
    playing() {
        return this.run.since > 0 && Date.now() - this.run.at < TICK_GAP;
    },

    /**
     * Тик плеера: сообщает, что видео снова идёт, и подтверждает это во время просмотра.
     * Заблокированный телефон останавливает страницу, и подтверждения прекращаются сами
     * @param {number} time - секунда серии
     */
    tick(time) {
        const now = Date.now();
        const { run, sent } = this;
        if (time === run.time) return;

        // Перемотка или простой — отсчёт заново
        if (!run.since || now - run.at > TICK_GAP || Math.abs(time - run.time) > TICK_GAP / 1000) run.since = now;
        run.at = now;
        run.time = time;

        // Досмотренную серию отмечает done: позиция его затёрла бы
        const state = Tracker.state;
        if (!state?.started || state.done || state.episode !== Player.CEpisodes.selected) return;

        const after = document.visibilityState === 'hidden' ? LIVE_AFTER_HIDDEN : LIVE_AFTER;
        if (sent.live ? now - sent.at >= LIVE_EVERY : now - run.since >= after) this.position({ force: true, live: true });
    },

    /** Видео остановилось или может остановиться вместе со страницей */
    halt() {
        this.run.since = 0;
    },

    /**
     * Серию начали смотреть
     * @param {TrackState} state
     */
    start(state) {
        const live = this.playing();
        this.sent = { ep: state.episode, at: Date.now(), live };

        send('start', state.episode, {
            pos: Math.floor(state.position),
            dur: seconds(state.duration),
            live: live || undefined,
            fresh: this.fresh()
        });
    },

    /**
     * Место этой серии, если на странице её ещё не включали: выбор озвучки не должен обнулить секунду
     * @param {number} ep
     * @returns {{ep:number, pos:number, dur?:number} | null | undefined} undefined — секунду знает плеер, null — неизвестна
     */
    place(ep) {
        const state = Tracker.state;
        const last = this.journal?.last;

        if (state?.episode === ep && state.watched > 0) return undefined;
        if (!this.journal) return null;
        return last?.ep === ep && !last.done && last.pos > 0 ? { ep, pos: last.pos, dur: last.dur } : undefined;
    },

    init() {
        Outbox.flush();

        // Серия из момента заметки не двигает место остановки и не идёт в счётчики
        Tracker.on('started', (state) => {
            if (!Detour.active && !Trial.active) this.start(state);
        });

        Tracker.on('watched', (state) => {
            if (Detour.active) return;

            const live = this.playing();
            this.sent.live = live;
            send('done', state.episode, { final: isLast(state.episode), fresh: this.fresh(), live: live || undefined });
        });

        Player.CMessage.on('tick', ({ time }) => this.tick(Number(time)));
        Player.CMessage.on('pause', () => this.halt());

        // Где остановились — при уходе со страницы
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState !== 'hidden') return;

            this.halt();
            this.position({ force: true });
        });

        URate.on('update', (rate, { changed, user_handler }) => {
            if (this.owned || !user_handler) return;

            if (changed.includes('removed')) this.removed();

            // Статус «просмотрено» поставили кнопкой
            if (changed.includes('status') && rate?.status === 'completed') {
                send('done', rate.episodes, { manual: true, final: true });
            }
        });
    }
};
