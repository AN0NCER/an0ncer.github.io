// Запись списка, открытая в окне «Аниме»: правила статуса и серий, отправка изменений.

import { OAuth } from "../../../core/main.core.js";
import { UserRates } from "../../../modules/api.shiki.js";
import { Sleep } from "../../../modules/functions.js";
import { TEvents } from "../../watch/utils/util.event.js";

/** Изменения уходят одним запросом через столько мс после последнего */
const DELAY = 500;
/** Сколько раз повторять запрос, если Shikimori просит подождать */
const TRIES = 5;

const FIELDS = ['status', 'episodes', 'rewatches', 'score', 'text'];

/**
 * @typedef {'watching' | 'planned' | 'completed' | 'rewatching' | 'on_hold' | 'dropped'} RateStatus
 *
 * @typedef {Object} RateData
 * @property {RateStatus | null} status null — аниме нет в списке
 * @property {number} episodes
 * @property {number} rewatches
 * @property {number} score 0 — без оценки
 * @property {string} text заметка вместе с меткой синхронизации
 */

/** @returns {RateData} */
const pick = (r) => ({
    status: r.status ?? null,
    episodes: r.episodes ?? 0,
    rewatches: r.rewatches ?? 0,
    score: r.score ?? 0,
    text: r.text ?? ''
});

/** @param {() => Promise<any>} request */
async function ask(request) {
    for (let i = 1; ; i++) {
        const response = await request();
        if (!response.failed || response.status !== 429 || i === TRIES) return response;
        await Sleep(1000);
    }
}

/** События: 'change' — данные изменились, 'saved' — сервер их принял, 'fail' — не принял, вернулись прежние */
export class Rate extends TEvents {
    /** Поля, которые изменил пользователь и ещё не отправлены @type {Set<string>} */
    #dirty = new Set();
    #timer = 0;
    /** @type {Promise<boolean> | null} */
    #sending = null;
    /** Записи ещё нет: её создаст первое изменение */
    #fresh = false;
    /** Серии до «Просмотрено», которое прибавило пересмотр: передумали — вернётся и то и другое @type {number | null} */
    #counted = null;
    /** Серии до «Пересматриваю», нажатого у просмотренного: передумали — пересмотра не было @type {number | null} */
    #restarted = null;

    /** @param {object} item запись из списка страницы, с полем anime */
    constructor(item) {
        super();
        this.anime = item.anime;
        /** null — записи в списке нет */
        this.id = item.id;
        this.#fresh = item.id === null;
        this.updatedAt = item.updatedAt;
        this.data = pick(item);
        this.saved = { ...this.data };
    }

    /** Сколько серий вышло; 0 — анонс */
    get aired() {
        const { status, episodes = 0, episodesAired = 0 } = this.anime;
        return Math.max(status === 'released' ? episodes : episodesAired, this.data.episodes);
    }

    /** Одна серия: считать нечего */
    get single() {
        return this.anime.episodes === 1 || (this.anime.kind === 'movie' && this.aired <= 1);
    }

    /** Есть неотправленное или ждём ответ */
    get waiting() {
        return this.#dirty.size > 0 || this.#sending !== null;
    }

    /** @param {Partial<RateData>} fields */
    change(fields) {
        // Оценили или написали заметку, не выбрав статус
        if (!this.data.status) fields = { status: 'planned', ...fields };

        // Счётчик поправили вручную
        if ('rewatches' in fields && !('status' in fields)) this.#counted = null;

        for (const key of Object.keys(fields)) {
            if (this.data[key] === fields[key]) continue;
            this.data[key] = fields[key];
            this.#dirty.add(key);
        }
        if (!this.#dirty.size) return;

        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => this.flush(), DELAY);
        this.trigger('change');
    }

    /**
     * Число серий. Последняя ставит «Просмотрено», первая у «Посмотрю» — «Смотрю»
     * @param {number} n
     * @returns {boolean} изменилось
     */
    setEpisodes(n) {
        const { status, episodes } = this.data;
        const total = this.anime.episodes ?? 0;

        n = Math.max(0, Math.min(this.aired, n));
        if (n === episodes) return false;

        const fields = { episodes: n };
        if (total && n === total) {
            fields.status = 'completed';
            if (status === 'rewatching') Object.assign(fields, this.#count());
        } else if (status === 'completed' && this.#counted !== null) {
            Object.assign(fields, this.#uncount(), { status: 'rewatching' });
        } else if (status === 'completed' || ((status === 'planned' || !status) && n > 0)) {
            fields.status = 'watching';
        }

        this.change(fields);
        return true;
    }

    /** @param {RateStatus} status */
    setStatus(status) {
        const was = this.data.status;
        if (was === status) return;

        const fields = { status };
        if (status === 'completed') {
            fields.episodes = this.aired;
            if (was === 'rewatching') Object.assign(fields, this.#count());
        } else if (was === 'completed') {
            const back = this.#counted;
            if (back !== null) Object.assign(fields, this.#uncount(), { episodes: back });
            else if (status === 'rewatching') {
                this.#restarted = this.data.episodes;
                fields.episodes = 0;
            }
        }

        this.change(fields);
    }

    /** Пересмотр закончен. Вместе со статусом сервер счётчик не меняет, поэтому отправляем сами */
    #count() {
        const { episodes, rewatches } = this.data;
        const undone = this.#restarted !== null && episodes === 0;
        this.#restarted = null;
        if (undone) return {};

        this.#counted = episodes;
        return { rewatches: rewatches + 1 };
    }

    #uncount() {
        this.#counted = null;
        return { rewatches: Math.max(0, this.data.rewatches - 1) };
    }

    /**
     * Отправить изменения сейчас
     * @returns {Promise<boolean>} всё сохранено
     */
    flush() {
        clearTimeout(this.#timer);
        this.#sending ??= this.#send().finally(() => { this.#sending = null; });
        return this.#sending;
    }

    async #send() {
        let ok = true;

        // Пока ждали ответ, могли изменить ещё что-то
        while (this.#dirty.size && (this.id !== null || this.#fresh)) {
            const body = {};
            for (const key of this.#dirty) {
                if (this.data[key] !== this.saved[key]) body[key] = this.data[key];
            }
            this.#dirty.clear();

            if (!Object.keys(body).length) {
                this.#settle();
                this.trigger('saved');
                continue;
            }

            if (await (this.id === null ? this.#create(body) : this.#patch(body))) continue;

            ok = false;
            this.#settle();
            this.trigger('fail');
        }

        return ok;
    }

    async #patch(fields) {
        const response = await ask(() => UserRates.show(this.id).PATCH({ user_rate: fields }));
        return this.#accept(response);
    }

    async #create(fields) {
        const response = await ask(() => UserRates.list().POST({
            user_rate: {
                user_id: OAuth.user.id,
                target_id: this.anime.id,
                target_type: 'Anime',
                ...fields
            }
        }));
        return this.#accept(response);
    }

    /** Ответ сервера точнее: вслед за статусом он сам меняет серии и пересмотры */
    #accept(response) {
        if (response.failed || !response.id) return false;

        this.id = response.id;
        this.updatedAt = response.updated_at;
        this.saved = pick(response);
        this.#settle();
        this.trigger('saved');
        return true;
    }

    /** Привести показанное к сохранённому, кроме того, что изменили после отправки */
    #settle() {
        for (const key of FIELDS) {
            if (!this.#dirty.has(key)) this.data[key] = this.saved[key];
        }
    }

    /** Взять запись с сервера: её могли изменить на другом устройстве */
    async refresh() {
        if (this.id === null) return;

        const response = await ask(() => UserRates.show(this.id).GET());
        if (!this.waiting && this.id !== null) this.#accept(response);
    }

    /** @returns {Promise<boolean>} удалено */
    async remove() {
        clearTimeout(this.#timer);
        this.#dirty.clear();
        this.#fresh = false;
        await this.#sending;
        if (this.id === null) return true;

        const response = await ask(() => UserRates.show(this.id).DELETE());
        if (response.failed) return false;

        this.id = null;
        return true;
    }

    /**
     * Вернуть прежние значения; удалённая запись создаётся заново
     * @param {Partial<RateData>} fields
     * @returns {Promise<boolean>}
     */
    async restore(fields) {
        const ok = await (this.id === null ? this.#create(fields) : this.#patch(fields));
        if (!ok) return false;

        // Вслед за статусом сервер мог поменять остальное
        const rest = Object.fromEntries(Object.entries(fields).filter(([key, value]) => this.saved[key] !== value));
        return Object.keys(rest).length ? this.#patch(rest) : true;
    }
}
