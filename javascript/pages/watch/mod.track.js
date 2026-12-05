import { TEvents } from "./utils/util.event.js";

/** Длина отрезка покрытия, секунд */
const BUCKET = 10;
/** Секунд просмотра до события started */
const START_AFTER = 60;
/** Для коротких серий: доля длины вместо START_AFTER */
const START_SHARE = 0.25;
/** Доля позиции, с которой серия может быть засчитана */
const END_ZONE = 0.85;
/** Минимальная показанная доля серии */
const MIN_COVER = 0.6;
/** Шаг между тиками больше этого — перемотка или простой, секунд */
const MAX_STEP = 4;
/** За сколько секунд до конца серия считается закончившейся */
const END_TAIL = 45;

/**
 * @typedef {Object} TrackState
 * @property {number} episode
 * @property {number} position - текущая секунда серии
 * @property {number} duration - длина серии, секунд
 * @property {number} watched - секунд просмотра по часам
 * @property {number} covered - показанная доля серии, 0..1
 * @property {boolean} started - просмотр начат
 * @property {boolean} done - серия досмотрена
 * @property {boolean} ended - воспроизведение дошло до конца серии
 */

/**
 * @typedef {'started' | 'watched' | 'ended'} TrackEvent
 */

/** Просмотр одной серии */
class Session {
    /** @type {{position:number, at:number} | null} */
    #last = null;

    /** Показанные отрезки серии */
    #buckets = new Set();

    constructor(episode) {
        this.episode = episode;
        this.position = 0;
        this.duration = 0;
        this.watched = 0;
        this.started = false;
        this.done = false;
        this.ended = false;
    }

    get covered() {
        if (!this.duration) return 0;
        return Math.min(1, this.#buckets.size / Math.ceil(this.duration / BUCKET));
    }

    /**
     * Серия до этой секунды считается показанной
     * @param {number} position
     */
    seed(position) {
        for (let bucket = Math.floor(position / BUCKET); bucket >= 0; bucket--) {
            this.#buckets.add(bucket);
        }
    }

    /** @returns {TrackState} */
    get state() {
        return {
            episode: this.episode,
            position: this.position,
            duration: this.duration,
            watched: this.watched,
            covered: this.covered,
            started: this.started,
            done: this.done,
            ended: this.ended
        };
    }

    /**
     * @param {number} position - текущая секунда серии
     * @param {number} duration - длина серии
     * @returns {{started:boolean, done:boolean, ended:boolean}} что сработало на этом тике
     */
    tick(position, duration) {
        const fired = { started: false, done: false, ended: false };
        const now = performance.now();
        const last = this.#last;

        this.position = position;
        this.duration = duration;

        // Повтор той же секунды: ждём следующую, время не теряем
        if (last && position === last.position) return fired;

        this.#last = { position, at: now };

        if (!last) return fired;

        const step = position - last.position;
        const real = (now - last.at) / 1000;

        // Перемотка, пауза или простой вкладки
        if (step < 0 || step > MAX_STEP || real > MAX_STEP) return fired;

        this.watched += real;
        this.#buckets.add(Math.floor(position / BUCKET));

        if (!this.started && this.watched >= Math.min(START_AFTER, duration * START_SHARE)) {
            this.started = fired.started = true;
        }

        if (!this.done && position >= duration * END_ZONE && this.covered >= MIN_COVER) {
            this.done = fired.done = true;
        }

        if (!this.ended && position >= duration - END_TAIL) {
            this.ended = fired.ended = true;
        }

        return fired;
    }
}

export const Tracker = new class extends TEvents {
    /** @type {Session | null} */
    #session = null;

    /** @type {TrackState | null} */
    #previous = null;

    /**
     * Состояние просмотра текущей серии
     * @returns {TrackState | null}
     */
    get state() {
        return this.#session?.state ?? null;
    }

    /**
     * Состояние серии, которую смотрели перед текущей
     * @returns {TrackState | null}
     */
    get previous() {
        return this.#previous;
    }

    /** @param {number} episode */
    #select(episode) {
        if (this.#session?.episode === episode) return;

        this.#previous = this.#session?.state ?? null;
        this.#session = new Session(episode);
    }

    /**
     * Тик плеера. Смена серии начинает просмотр заново,
     * смена озвучки или плеера на той же серии — продолжает
     * @param {number} episode - выбранная серия
     * @param {number} position - текущая секунда серии
     * @param {number} duration - длина серии
     */
    tick(episode, position, duration) {
        position = Number(position);
        duration = Number(duration);

        if (!Number.isFinite(position) || !(duration > 0)) return;

        this.#select(episode);

        const session = this.#session;
        const { started, done, ended } = session.tick(position, duration);

        if (started) this.trigger('started', session.state);
        if (done) this.trigger('watched', session.state);
        if (ended) this.trigger('ended', session.state);
    }

    /**
     * Просмотр серии продолжается с сохранённого места.
     * Без этого досмотренная в два захода серия не набрала бы покрытие
     * @param {number} episode
     * @param {number} position - секунда, с которой продолжают
     */
    resume(episode, position) {
        position = Number(position);
        if (!(position > 0)) return;

        this.#select(episode);

        this.#session.seed(position);
    }

    /**
     * @override
     * @param {TrackEvent} event - Название события
     * @param {(state: TrackState) => void} callback - Обработчик
     * @param {object} [options]
     */
    on(event, callback, options) {
        return super.on(event, callback, options);
    }
}();
