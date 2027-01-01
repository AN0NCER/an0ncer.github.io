import { ACard } from "../../modules/AnimeCard.js";
import { Sleep } from "../../modules/functions.js";
import { ShowInfo } from "../../modules/Popup.js";
import { Carousel } from "./mod_carousel.js";
import { CSearch } from "./mod.collections.js";
import { ASearch } from "./mod_core.js";
import { ISearch } from "./mod_html.js";
import { headHeight } from "./mod_ui.js";
/*
 * Поиск по списку аниме и в коллекциях
 */

/**
 * Типы статусов аниме, начиная с 4 - это типы аниме
 */
const TLIST = {
    "0": "watching",
    "1": "planned",
    "2": "completed",
    "3": ["dropped", "on_hold"],
    "4": "tv",
    "5": "movie"
}

// Поиск по аниме
const aSearch = ASearch();
// Поиск по коллекциям
const cSearch = CSearch();
// Карусель фильтрации
const eCarousel = Carousel.Init();
// Управление иконкой поиска
const iSearch = new ISearch();

/** Сколько ждать скрытые аниме, если больше ничего не нашлось, мс */
const HIDDEN_WAIT = 5000;

const Card = (anime) => ACard.GenV2({ type: 'a', anime, data: { status: anime.userRate.status, score: anime.userRate.score, kind: anime.kind } });

export const InitSearch = () => {
    let last = ""; // Последний поисковый запрос
    let clast = ""; // Последний поисковый запрос
    let count = 0; // Количество запросов
    let cci = '-1'; // ID текущего карусели
    let hci = '-1'; // ID предыдущего карусели
    let lst = 0; // Последний скролл
    let load = false; // Загрузка Fetch поиска
    let isSearch = false; // Флаг поиска

    $('#mainsearch').on(`keyup`, (e) => {
        const value = e.target.value.trim();

        if ((e.key === 'Enter' || e.which == 13) && value && last != value) {
            // Если нажата клавиша Enter
            $('#mainsearch').blur();
            last = value;
            $(`.anime-search-result`).append(`<div class="card-loader"><span class="loader"></span></div>`);

            Show();
            hci = eCarousel.id;
            const hidden = aSearch.Hidden(value);
            const actual = () => isSearch && last === value;

            aSearch.Search({ value }).then(async (animes) => {
                if (animes.length === 0) {
                    animes = await Promise.race([hidden, Sleep(HIDDEN_WAIT).then(() => [])]);
                    if (!actual()) return;
                } else {
                    hidden.then((found) => { if (actual()) Add(found); });
                }

                if (animes.length === 0) {
                    Hide();
                    return ShowInfo("Ничего не найдено", "info");
                }

                if ($('.app').scrollTop() >= 308) {
                    $('.app').scrollTop($('.app').scrollTop() + $(`.anime-content`).position().top - headHeight());
                }

                $(`.anime-search-result > .card-loader`).remove();
                count = animes.length;
                iSearch.Result(count);

                for (let i = 0; i < animes.length; i++) {
                    $('.anime-search-result').append(Card(animes[i]));
                }

                cSearch.Search({ title: value, animes });

                eCarousel.enabled = true;
                eCarousel.$Selector.hide();
                load = false;
            });
        } else if (!value && last != value && isSearch) {
            // Если нет значения, то сбрасываем поиск
            last = "";
            Hide();
        }

        if (value && clast != value) {
            clast = value;
            cSearch.Entry(clast);
        } else if (!value && clast != value) {
            cSearch.Clear();
        }
    });

    $('.app').on('scroll', function () {
        if ((cci !== '-1' || aSearch.loaded) || !isSearch) return;
        const $this = $(this);
        const scrollTop = $this.scrollTop();
        if (scrollTop < lst) return;
        lst = scrollTop <= 0 ? 0 : scrollTop;
        if ((scrollTop + 200 + $this.innerHeight()) >= $this[0].scrollHeight && !load) {
            load = true;
            eCarousel.enabled = false;
            $(`.anime-search-result`).append(`<div class="card-loader"><span class="loader"></span></div>`);
            aSearch.Load().then((animes) => {
                $(`.anime-search-result > .card-loader`).remove();
                count += animes.length;
                cSearch.Next(animes);
                iSearch.Result(count);
                for (let i = 0; i < animes.length; i++) {
                    $('.anime-search-result').append(Card(animes[i]));
                }
                eCarousel.enabled = true;
                load = false;
            });
        }
    });

    $('#active-icon').on('click', function () {
        if (!isSearch) {
            return $('#mainsearch')[0].dispatchEvent(new KeyboardEvent('keyup', { 'key': 'Enter' }));
        } else {
            if (iSearch.status !== 'empty') {
                if (cci !== '-1') {
                    eCarousel.Select($(`.carousel  > .item-wrapper[data-id="${cci}"]`));
                }
                iSearch.Empty();
            } else {
                last = "";
                Hide();
            }
        }
    });

    eCarousel.on('select', (c) => {
        if (!isSearch) return;
        ToTop();
        cci = c.id;
        eCarousel.$Selector.show();

        Filter();

        iSearch.Result(count);
    });

    eCarousel.on('click', (c) => {
        if (!isSearch) return;
        ToTop();

        if (cci === c.id) {
            cci = '-1';
            eCarousel.$Selector.hide();
            return $(`.anime-search-result > .card-anime`).removeClass("hide");
        }

        cci = c.id;
        eCarousel.$Selector.show();

        Filter();
    });

    cSearch.on('found', (c) => {
        if(c.length === 0){
            ToTop();
        }else{
            cSearch.Load(c);
        }
    });

    /** Показать результаты только выбранной вкладки */
    const Filter = () => {
        const key = ["4", "5"].includes(cci) ? "kind" : "status";
        const fits = [TLIST[cci]].flat().map(x => `[data-${key}="${x}"]`).join();

        $(`.anime-search-result > .card-anime`).addClass("hide").filter(fits).removeClass("hide");
    }

    /** Скрытые аниме нашлись позже остальных: ставим их первыми */
    const Add = (found) => {
        const $result = $('.anime-search-result');
        found = found.filter(x => !$result.children(`[data-id="${x.id}"]`).length);
        if (!found.length) return;

        $result.prepend(found.map(Card).join(''));
        if (cci !== '-1') Filter();

        count += found.length;
        if (iSearch.status === 'result') iSearch.Result(count);
        cSearch.Next(found);
    }

    const Hide = () => {
        cSearch.Clear();
        isSearch = false;
        eCarousel.$Selector.show();
        eCarousel.enabled = true;
        eCarousel.Select($(`.carousel  > .item-wrapper[data-id="${hci}"]`));
        $(`.anime-list`).removeClass("hide");
        $(`.anime-search-result`).addClass("hide");
        iSearch.Clear();

        if ($('.app').scrollTop() > 308) {
            $('.app').scrollTop(0);
        }

        aSearch.Complete();
    }

    const Show = () => {
        isSearch = true;
        eCarousel.enabled = false;
        $(`.anime-list`).addClass("hide");
        $(`.anime-search-result`).empty();
        $(`.anime-search-result`).removeClass("hide");
        iSearch.Search();
        cci = '-1';
        count = 0;
        lst = 0;
        load = true;
        aSearch.Reset();
    }

    const ToTop = () => {
        let top = 0;

        if ((top = $('.app').scrollTop()) >= 308) {
            $('.app').scrollTop(top + $(`.anime-content`).position().top - headHeight());
        } else {
            $(`.app`)[0].scrollTo({ top: top + $(`.anime-content`).position().top - headHeight(), behavior: 'smooth' });
        }
    }
}