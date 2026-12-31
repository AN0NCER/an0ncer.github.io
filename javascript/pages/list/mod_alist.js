import { GraphQl } from "../../modules/api.shiki.js"
import { ACard } from "../../modules/AnimeCard.js";
import { Sleep } from "../../modules/functions.js";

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

        const load = () => {
            return new Promise((resolve) => {
                GraphQl.user_rate(param, async (response) => {
                    if (response.failed) {
                        if (response.status == 429) {
                            await Sleep(1000);
                            return resolve(load());
                        }
                        resolve();
                        return console.log('Не удалось загрузить список аниме');
                    }

                    if (response.errors) {
                        resolve();
                        return console.log('Не удалось загрузить список аниме');
                    }

                    if (this.page === 1 && !this.shifted) {
                        this.Empty();
                    }

                    this.page++;

                    if (response.data.userRates.length < this.limit) {
                        this.loaded = true;
                    }

                    response.data.userRates = this.Fresh(response.data.userRates);

                    if (order == "asc" && ins == "prepend") {
                        if (ins == "prepend") {
                            response.data.userRates.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
                        } else {
                            response.data.userRates.sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt));
                        }
                    } else if (order == "desc") {
                        if (ins == "append") {
                            response.data.userRates.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
                        } else {
                            response.data.userRates.sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt));
                        }
                    }

                    if (ins == "prepend") {
                        for (let i = 0; i < response.data.userRates.length; i++) {
                            const anime = response.data.userRates[i].anime;
                            const userRate = response.data.userRates[i];

                            this.$element.prepend(ACard.GenV2({ anime, data: { score: userRate.score, kind: anime.kind }, exclude: ["score"] }));
                            this.list.unshift(remember(userRate));
                        }
                    } else if (ins == "append") {
                        for (let i = 0; i < response.data.userRates.length; i++) {
                            const anime = response.data.userRates[i].anime;
                            const userRate = response.data.userRates[i];

                            this.$element.append(ACard.GenV2({ anime, data: { score: userRate.score, kind: anime.kind }, exclude: ["score"] }));
                            this.list.push(remember(userRate));
                        }
                    }
                    resolve();
                }).POST([...RATE, { anime: ANIME }]);
            });
        }

        return load();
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

        const load = () => {
            return new Promise((resolve) => {
                GraphQl.animes(param, async (response) => {
                    if (response.failed) {
                        if (response.status == 429) {
                            await Sleep(1000);
                            return resolve(load());
                        }
                        resolve();
                        return console.log('Не удалось загрузить список аниме');
                    }

                    if (response.errors) {
                        resolve();
                        return console.log('Не удалось загрузить список аниме');
                    }

                    if (this.page === 1 && !this.shifted) {
                        this.Empty();
                    }

                    this.page++;

                    if (response.data.animes.length < this.limit) {
                        this.loaded = true;
                    }

                    response.data.animes = this.Fresh(response.data.animes);

                    for (let i = 0; i < response.data.animes.length; i++) {
                        const userRate = response.data.animes[i].userRate;
                        delete response.data.animes[i].userRate;
                        const anime = response.data.animes[i];
                        userRate.anime = anime;

                        this.list.push(remember(userRate));
                        this.$element.append(ACard.GenV2({ anime, data: { score: userRate.score, kind: anime.kind }, exclude: ["score"] }));

                    }

                    resolve();
                }).POST([...ANIME, { userRate: RATE }], true);
            });
        }

        return load();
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
        this.page = Math.floor(this.list.length / this.limit) + 1;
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