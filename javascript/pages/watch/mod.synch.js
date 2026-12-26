import { DBAnime } from "./mod.db.js";
import { Detour } from "./mod.detour.js";
import { URate } from "./mod.urate.js";
import { WatchLog } from "./mod.watchlog.js";
import { Private } from "./mod_private.js";
import { TEvents } from "./utils/util.event.js";

/**
 * @typedef {'loaded' | 'update'} ASynchEvent
 */

/**
 * @typedef {import("./mod.watchlog.js").WatchLast} WatchLast
 */

/**
 * Что смотрели последним на этом устройстве
 * @typedef {Object} LocalData
 * @property {number} kodik_episode
 * @property {number} [kodik_dub]
 * @property {string | Date} date_update
 */

/** Метка синхронизации в заметке списка */
export const NOTE_TAG = /\[tunime-sync:(\d+):(\d+):"(.+?)"]/;

/** Сколько ждать место остановки перед запуском плеера, мс */
const WAIT = 1500;
/** С первых секунд серию продолжать незачем */
const RESUME_MIN = 15;
/** И с последних тоже, секунд до конца */
const RESUME_TAIL = 30;

export const ASynch = new class extends TEvents {
    difference = undefined;

    /**
     * Откуда продолжить серию
     * @type {{episode:number, position:number} | null}
     */
    #resume = null;

    /** Синхронизация идёт через заметку списка */
    get #byNote() {
        return $PARAMETERS.anime.syncnote;
    }

    /**
     * Выбирает, с какой серии и озвучки начать: локальная запись
     * или место остановки с другого устройства
     * @param {undefined | {text:string}} userRate
     * @returns Вызов событий **"loaded"** c сохранением replay = true
     */
    async synch(userRate = undefined) {
        let ldata = DBAnime.get('anime', 'ldata');

        if (ldata) {
            this.difference = ldata;
        }

        const synch = DBAnime.get('anime', 'synch') ?? $PARAMETERS.anime.syncdata;

        if (!synch) {
            return this.trigger("loaded", ldata, { replay: true });
        }

        const last = this.#byNote ? null : await WatchLog.last(WAIT);

        // После этой записи аниме убрали из списка на другом устройстве
        if (!this.#byNote && !last && ldata && WatchLog.removedAt() > new Date(ldata.date_update).getTime()) {
            this.forget();
            ldata = undefined;
        }

        const data = last
            ? this.#fromLast(last, ldata)
            : this.#fromNote(userRate, ldata);

        return this.trigger("loaded", data, { replay: true });
    }

    /**
     * @param {WatchLast} last
     * @param {LocalData | undefined} ldata
     * @returns {LocalData | undefined}
     */
    #fromLast(last, ldata) {
        // Неотправленное здесь новее того, что знает сервер
        if (WatchLog.pending()) return ldata;

        // Метка — версия места остановки, которую это устройство уже видело.
        // Пока её нет, сравнить можно только с локальной датой
        const known = DBAnime.get('anime', 'hub')
            ?? (ldata?.date_update ? new Date(ldata.date_update).getTime() : 0);

        let data = ldata;

        if (last.at > known) {
            data = {
                kodik_episode: last.done ? last.ep + 1 : last.ep,
                kodik_dub: last.dub ?? ldata?.kodik_dub,
                date_update: new Date(last.at)
            };

            DBAnime.set('anime', 'ldata', data);
            DBAnime.set('anime', 'hub', last.at);
        }

        const tail = last.dur ? last.pos > last.dur - RESUME_TAIL : false;

        if ($PARAMETERS.anime.synctime && !last.done && data?.kodik_episode === last.ep && last.pos >= RESUME_MIN && !tail) {
            this.#resume = { episode: last.ep, position: last.pos };
        }

        return data;
    }

    /**
     * @param {undefined | {text:string}} userRate
     * @param {LocalData | undefined} ldata
     * @returns {LocalData | undefined}
     */
    #fromNote(userRate, ldata) {
        const match = userRate?.text?.match(NOTE_TAG);
        if (!match) return ldata;

        const noted = {
            kodik_episode: parseInt(match[1], 10),
            kodik_dub: parseInt(match[2], 10),
            date_update: match[3]
        };

        if (ldata?.date_update && new Date(noted.date_update) <= new Date(ldata.date_update)) {
            return ldata;
        }

        DBAnime.set('anime', 'ldata', noted);
        return noted;
    }

    /**
     * Дописывает метку в конец заметки, прежнюю метку убирает
     * @param {LocalData} data
     */
    #toNote(data) {
        const rate = URate.uRate;
        const synch = DBAnime.get('anime', 'synch') ?? $PARAMETERS.anime.syncdata;

        if (!synch || !rate) return;

        const text = (rate.text ?? '').replace(NOTE_TAG, '').trim();
        const tag = `[tunime-sync:${data.kodik_episode}:${data.kodik_dub}:${JSON.stringify(data.date_update)}]`;

        URate.setNote(`${text}\r\n${tag}`);
    }

    /**
     * Секунда, с которой продолжить серию. Отдаётся один раз
     * @param {number} episode - серия, которая сейчас запускается
     * @returns {number | null}
     */
    resume(episode) {
        const resume = this.#resume;
        this.#resume = null;

        return resume?.episode === episode ? resume.position : null;
    }

    /**
     * Запоминает выбранные серию и озвучку
     * @param {number} episode - Номер эпизода
     * @param {number} dubId - ID озвучки
     * @param {{ep:number, pos:number, dur?:number} | null} [at] - секунда, если известна без плеера; null — неизвестна, в журнал не уходит
     */
    save(episode, dubId, at) {
        // Открыт момент из заметки: место остановки остаётся прежним
        if (Private.INCOGNITO || Detour.active)
            return;

        const data = {
            kodik_episode: episode,
            kodik_dub: dubId,
            date_update: new Date()
        }

        this.difference = DBAnime.get('anime', 'ldata');
        DBAnime.set('anime', 'ldata', data);

        if (at !== null) WatchLog.position({ select: true, at });
        if (this.#byNote) this.#toNote(data);
        this.trigger('update', data);
    }

    /**
     * Просмотр начался, а серию и озвучку никто не выбирал: запоминает их на устройстве
     * @param {number} episode
     * @param {number} dubId
     */
    begin(episode, dubId) {
        if (Private.INCOGNITO || Detour.active || !dubId || DBAnime.get('anime', 'ldata')) return;

        this.difference = { kodik_episode: episode, kodik_dub: dubId, date_update: new Date() };
        DBAnime.set('anime', 'ldata', this.difference);
    }

    /** Забывает, на чём остановились на этом устройстве */
    forget() {
        const synch = DBAnime.get('anime', 'synch') ?? $PARAMETERS.anime.syncdata;

        // Без синхронизации с сервером место хранится только здесь
        if (!synch || this.#byNote) return;

        this.difference = undefined;
        DBAnime.set('anime', 'ldata', undefined);
        DBAnime.set('anime', 'hub', undefined);
    }

    getDiff() {
        return [DBAnime.get('anime', 'ldata'), this.difference];
    }

    /**
     * @override
     * @param {ASynchEvent} event - Название события
     * @param {Function} callback - Обработчик
     * @param {object} [options]
     * @returns {this}
     */
    on(event, callback, options) {
        return super.on(event, callback, options);
    }
}();
