import { Tunime } from "../../modules/api.tunime.js";
import { $ID, Player } from "../watch.js";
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
 * @property {number} [dub]
 * @property {number} [pos] - секунда серии
 * @property {boolean} [manual] - серия отмечена вручную, а не досмотрена
 * @property {boolean} [final] - последняя серия вышедшего аниме
 * @property {boolean} [fresh] - до этого серий в списке не было
 */

const OUTBOX_KEY = 'watch-outbox';
const OUTBOX_MAX = 50;

/** Ответы, после которых событие остаётся в очереди */
const KEEP = new Set([0, 401, 429, 600]);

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

                const response = await Tunime.watch.event(event);
                const keep = !response.complete && (KEEP.has(response.status) || response.status >= 500);

                // Сервер недоступен — остальное тоже не дойдёт
                if (keep) break;

                const sent = JSON.stringify(event);
                this.save(this.list().filter(x => JSON.stringify(x) !== sent));
            }
        } finally {
            this.busy = false;
        }
    }
};

/**
 * @param {WatchEvent['type']} type
 * @param {number} ep
 * @param {Partial<WatchEvent>} [extra]
 */
function send(type, ep, extra = {}) {
    if (Private.INCOGNITO) return;

    Outbox.push({
        type,
        aid: Number($ID),
        ep,
        dub: Player.CTranslation.id,
        ...extra
    });
}

export const WatchLog = {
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

    init() {
        Outbox.flush();

        Tracker.on('started', (state) => {
            send('start', state.episode, { pos: Math.floor(state.position), fresh: this.fresh() });
        });

        Tracker.on('watched', (state) => {
            send('done', state.episode, { final: isLast(state.episode), fresh: this.fresh() });
        });

        // Где остановились — при уходе со страницы
        document.addEventListener('visibilitychange', () => {
            const state = Tracker.state;
            if (document.visibilityState !== 'hidden' || !state?.started) return;

            send('pos', state.episode, { pos: Math.floor(state.position) });
        });

        // Статус «просмотрено» поставили кнопкой
        URate.on('update', (rate, { changed, user_handler }) => {
            if (this.owned || !user_handler || !changed.includes('status') || rate?.status !== 'completed') return;

            send('done', rate.episodes, { manual: true, final: true });
        });
    }
};
