import { GraphQl } from "../../modules/api.shiki.js"
import { ACard } from "../../modules/AnimeCard.js";
import { Sleep } from "../../modules/functions.js";
import { fillHidden, hiddenRates } from "./mod.hidden.js";

/** Поля записи списка: их хватает, чтобы открыть окно «Аниме» без запросов */
export const RATE = ["id", "status", "score", "episodes", "rewatches", "text", "updatedAt"];
export const ANIME = ["id", "russian", "name", "score", { airedOn: ["year"] }, { poster: ["mainUrl"] }, "kind", "status", "episodes", "episodesAired", "nextEpisodeAt"];

/** Аниме нет в списке пользователя */
export const NO_RATE = { id: null, status: null, score: 0, episodes: 0, rewatches: 0, text: null, updatedAt: null };

/** Все записи, которые загрузила страница: списки, поиск и коллекции. Ключ — id аниме @type {Map<string, object>} */
export const Rates = new Map();

/** Запомнить запись @param {object} rate */
export const remember = (rate) => {
    Rates.set(String(rate.anime.id), rate);
    return rate;
}

/** Аниме, которые пользователь удалил из списка на этой странице @type {Set<string>} */
export const Removed = new Set();

/** Записи, аниме которых нет на Shikimori @returns {Promise<object[]>} */
export const hiddenList = async () => (await hiddenRates(ANIME))
    .map(rate => Rates.get(String(rate.anime.id)) ?? remember(rate))
    .filter(rate => !Removed.has(String(rate.anime.id)));

/** По чему упорядочен список, от большего к меньшему */
const PLACE = {
    year: (anime) => anime.airedOn?.year ?? Infinity,
    score: (anime) => Number(anime.score) || 0
};

/** Страница списка не загрузилась */
export const loadFailed = (err = '') => console.log('Не удалось загрузить список аниме', err);

export class AList {
    constructor({ core, status, limit = 10, dom } = {}) {
        this.page = 1;
        this.loaded = false;
        this.sort = undefined;

        this.list = [];

        /** Из списка убрали аниме: страницы сдвинулись, следующая загружается с повторами */
        this.shifted = false;
        /** Где стояли карточки убранных аниме @type {Map<string, {index: number, next: string | undefined}>} */
        this.places = new Map();
        /** Аниме, которых нет в ответах сервера: при подсчёте страниц не учитываются @type {Set<string>} */
        this.extra = new Set();
        /** Сортировка, при которой их добавляет Mix; null — они приходят вместе с остальными */
        this.mixed = null;

        this.core = core;
        this.status = status;
        this.limit = limit;
        this.$element = $(dom);

        this.inc = typeof inc !== "undefined" ? inc : [];

        this.history = {
            order: this.core.ORDER,
            sort: this.core.SORT
        }
    }

    /**
     * 
     * @param {{ins: "prepend" | "append", sort: {order: "year" | "score" | "serial"}, order: "asc" | "desc"}} param0 
     */
    Load({ ins, sort, order } = { ins: "prepend", order: "asc", sort: undefined }) {
        if (typeof sort === "undefined") {
            if (typeof this.sort !== "undefined") {
                this.sort = undefined;
                this.page = 1;
                this.loaded = false;
            }
            if (this.loaded) return this.Blank();
            return this.GetByUserRate(ins, order);
        } else {
            if (typeof this.sort === "undefined") {
                this.sort = { order: "none" };
            }
            if (this.sort.order !== sort.order) {
                this.sort = sort;
                this.page = 1;
                this.loaded = false;
            }
            if (this.loaded) return this.Blank();
            return this.GetByAnime(sort.order);
        }
    }

    GetByUserRate(ins, order) {
        const param = {
            page: this.page,
            limit: this.limit,
            targetType: "Anime",
            status: this.status,
            order: `{ field: updated_at, order: ${order} }`
        };

        this.history.sort = this.core.SORT;
        this.history.order = order;
        this.mixed = null;

        const load = async () => {
            const response = await GraphQl.user_rate(param).POST([...RATE, { anime: ANIME }]);

            if (response.failed && response.status == 429) {
                await Sleep(1000);
                return load();
            }
            if (response.failed || response.errors) return loadFailed();

            const { userRates } = response.data;
            const filled = await fillHidden(userRates, ANIME);

            if (this.page === 1 && !this.shifted) {
                this.Empty();
            }

            this.page++;

            if (userRates.length < this.limit) {
                this.loaded = true;
            }

            const rates = this.Fresh(filled);

            if (order == "asc" && ins == "prepend") {
                rates.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
            } else if (order == "desc") {
                if (ins == "append") {
                    rates.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
                } else {
                    rates.sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt));
                }
            }

            for (const rate of rates) {
                if (ins == "prepend") this.list.unshift(remember(rate));
                else this.list.push(remember(rate));

                this.Draw(rate, ins);
            }
        }

        return load().catch(loadFailed);
    }

    GetByAnime(order) {
        const param = {
            page: this.page,
            limit: this.limit,
            mylist: `"${this.status}"`,
            order: "ranked"
        };

        this.history.sort = { order };
        this.history.order = this.core.ORDER;

        if (order == "year") {
            param.order = "aired_on";
        } else if (order == "popul") {
            param.order = "popularity";
        }

        return this.LoadAnimes(param, order);
    }

    /**
     * Страница списка из поиска по аниме
     * @param {object} param - аргументы запроса
     * @param {"year" | "score" | "popul"} [order] - сортировка
     */
    LoadAnimes(param, order = "score") {
        this.mixed = order;

        const load = async () => {
            const response = await GraphQl.animes(param).POST([...ANIME, { userRate: RATE }], true);

            if (response.failed && response.status == 429) {
                await Sleep(1000);
                return load();
            }
            if (response.failed || response.errors) return loadFailed();

            const { animes } = response.data;

            if (this.page === 1 && !this.shifted) {
                this.Empty();
            }

            this.page++;

            if (animes.length < this.limit) {
                this.loaded = true;
            }

            for (const { userRate, ...anime } of this.Fresh(animes)) {
                const rate = remember({ ...userRate, anime });
                this.list.push(rate);
                this.Draw(rate, "append");
            }

            hiddenList().then(rates => this.Mix(rates, order)).catch(loadFailed);
        }

        return load().catch(loadFailed);
    }

    /**
     * Добавить аниме, которых нет на Shikimori: каждое на своё место, остальные — когда список загружен до конца
     * @param {object[]} rates
     * @param {"year" | "score" | "popul"} order
     */
    Mix(rates, order) {
        // Пока искали, список отсортировали иначе
        if (this.mixed !== order) return;

        const place = PLACE[order];

        for (const rate of rates) {
            const id = String(rate.anime.id);
            if (this.Has(id) || !this.Fits(rate)) continue;

            const index = place ? this.list.findIndex(x => place(x.anime) < place(rate.anime)) : -1;
            if (index === -1 && !this.loaded) continue;

            this.extra.add(id);
            if (index === -1) {
                this.list.push(rate);
                this.Draw(rate, "append");
            } else {
                const next = this.list[index].anime.id;
                this.list.splice(index, 0, rate);
                this.Draw(rate, "before", this.$element.children(`.card-anime[data-id="${next}"]`));
            }
        }
    }

    /**
     * Карточка записи. Пока страница загружалась, могли открыть другую вкладку: тогда её нарисует Show
     * @param {object} rate
     * @param {"prepend" | "append" | "before"} ins
     * @param {JQuery} [$at] - куда; по умолчанию весь список
     */
    Draw(rate, ins, $at = this.$element) {
        if (this.core.alist !== this) return;
        $at[ins](ACard.GenV2({ anime: rate.anime, data: { score: rate.score, kind: rate.anime.kind }, exclude: ["score"] }));
    }

    Empty() {
        for (let i = 0; i < this.list.length; i++) {
            $(`.card-anime[data-id="${this.list[i].anime.id}"]`).remove();
        }
        this.Reset();
    }

    /** Забыть загруженное: список загрузится заново, когда его откроют */
    Reset() {
        this.page = 1;
        this.loaded = false;
        this.shifted = false;
        this.list = [];
        this.places.clear();
        this.extra.clear();
    }

    /**
     * Место ли аниме в этом списке
     * @param {object} rate
     */
    Fits(rate) {
        return rate.status === this.status;
    }

    /** @param {string} id - id аниме */
    Has(id) {
        return this.list.some(x => String(x.anime.id) === id);
    }

    /**
     * Убрать аниме из открытого списка
     * @param {string} id - id аниме
     */
    Drop(id) {
        const index = this.list.findIndex(x => String(x.anime.id) === id);
        const card = this.$element.children(`.card-anime[data-id="${id}"]`);

        this.places.set(id, { index, next: card.next('.card-anime').attr('data-id') });
        this.list.splice(index, 1);
        card.remove();

        if (this.loaded) return;
        this.page = Math.floor(this.list.filter(x => !this.extra.has(String(x.anime.id))).length / this.limit) + 1;
        this.shifted = true;
    }

    /**
     * Вернуть аниме в открытый список: на прежнее место, новое — первым
     * @param {object} rate
     */
    Put(rate) {
        const id = String(rate.anime.id);
        const { index, next } = this.places.get(id) ?? { index: 0, next: this.$element.children('.card-anime').attr('data-id') };
        const card = ACard.GenV2({ anime: rate.anime, data: { score: rate.score, kind: rate.anime.kind }, exclude: ["score"] });
        const $next = this.$element.children(`.card-anime[data-id="${next}"]`);

        this.places.delete(id);
        this.list.splice(index, 0, rate);

        if ($next.length) $next.before(card);
        else this.$element.append(card);
    }

    /**
     * Записи новой страницы без тех, что уже в списке
     * @template T
     * @param {T[]} items - записи или аниме из ответа
     * @returns {T[]}
     */
    Fresh(items) {
        this.shifted = false;
        return items.filter(x => !this.Has(String((x.anime ?? x).id)));
    }

    Hide() {
        for (let i = 0; i < this.list.length; i++) {
            $(`.card-anime[data-id="${this.list[i].anime.id}"]`).remove();
        }

        // Осталось меньше страницы — проще загрузить заново
        if (this.shifted && this.page === 1) this.Reset();
    }

    Show(ins = "prepend") {
        if (this.core.SORT?.order !== this.history.sort?.order) {
            return this.Update({ order: this.core.ORDER, sort: this.core.SORT });
        } else if (this.core.ORDER !== this.history.order) {
            return this.Update({ order: this.core.ORDER, sort: this.core.SORT });
        }

        if (ins == "prepend") {
            for (let i = 0; i < this.list.length; i++) {
                this.$element.prepend(ACard.GenV2({ anime: this.list[i].anime, data: { score: this.list[i].score, kind: this.list[i].anime.kind }, exclude: ["score"] }));
            }
        } else {
            for (let i = 0; i < this.list.length; i++) {
                this.$element.append(ACard.GenV2({ anime: this.list[i].anime, data: { score: this.list[i].score, kind: this.list[i].anime.kind }, exclude: ["score"] }));
            }
        }
    }

    Blank() {
        return new Promise((resolve) => {
            resolve();
        });
    }

    Update({ sort, order } = {}) {
        if (this.loaded) {
            this.Hide();

            if (typeof sort !== "undefined") {
                if (sort.order == "year") {
                    this.list.sort((a, b) => new Date(a.anime.airedOn.year) - new Date(b.anime.airedOn.year));
                } else {
                    this.list.sort((a, b) => a.anime.score - b.anime.score);
                }
            } else {
                if (order == "asc") {
                    this.list.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
                } else {
                    this.list.sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt));
                }
            }

            this.history.sort = sort;
            this.history.order = order;

            this.Show();
            return this.Blank();
        } else {
            this.Empty();
            return this.Load({ ins: "prepend", sort, order });
        }
    }
}