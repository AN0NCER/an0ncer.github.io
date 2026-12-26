// Проба первой серии: аниме ещё не смотрели, серию включили посмотреть, что это, или подобрать озвучку.
// Пока идёт проба, место остановки не запоминается. Заканчивается, когда серию смотрят подряд
// (порог — в mod.track.js), аниме отметили как «Смотрю» или включили другую серию.

import { $ID, Player } from "../watch.js";
import { Detour } from "./mod.detour.js";
import { ASynch } from "./mod.synch.js";
import { Tracker } from "./mod.track.js";
import { URate } from "./mod.urate.js";
import { WatchLog } from "./mod.watchlog.js";
import { History } from "./mod_history.js";
import { markVoice } from "./utils/util.voice.js";

/** Озвучка, подобранная за время пробы: живёт, пока открыта вкладка */
const dubKey = () => `trial-dub-${$ID}`;

/** Аниме уже начато по списку @param {{status:string, episodes:number} | null} rate */
const listed = (rate) => rate?.episodes > 0 || ['watching', 'rewatching', 'completed'].includes(rate?.status);

/** Серия в плеере: у фильма — 0 */
const episode = () => Number(Player.CEpisodes.selected);

let armed = false;
/** На экране или в очереди плашка «Не в списке»: ждём, что ответят */
let asking = false;

export const Trial = {
    /** Идёт проба: место остановки не запоминать. В комнате серию и озвучку выбирает владелец */
    get active() {
        return armed && Player.isOwner && episode() <= 1 && !WatchLog.journal?.last;
    },

    /** @returns {number | undefined} */
    get dub() {
        return Number(sessionStorage.getItem(dubKey())) || undefined;
    },

    /** @param {number | undefined} id */
    set dub(id) {
        if (id) sessionStorage.setItem(dubKey(), String(id));
        else sessionStorage.removeItem(dubKey());
    },

    /**
     * Перед запуском плеера: пробовать можно только то, что ещё не смотрели
     * @param {object | undefined} place - сохранённое место
     */
    arm(place) {
        armed = !place && !listed(URate.uRate) && !History().get().some((x) => x.id == $ID);
        if (!armed) this.dub = undefined;
    },

    /** Проба закончилась, место уже записано или записывать нечего */
    end() {
        armed = asking = false;
        this.dub = undefined;
    },

    /** Это просмотр: запоминает серию, озвучку и секунду */
    commit() {
        if (!armed) return;

        const chosen = !!this.dub;
        const ep = episode();
        const state = Tracker.state?.episode === ep ? Tracker.state : null;
        this.end();

        if (Detour.active) return;

        if (state?.started) WatchLog.start(state);
        if (chosen) ASynch.save(ep, Player.CTranslation.id);
        else if (state?.started) ASynch.begin(ep, Player.CTranslation.id);
        if (state?.watched) History().add(true, state.position);

        // Озвучку засчитывает запуск плеера, а он был ещё во время пробы
        if (state?.watched) markVoice();
    },

    /** Спросили, добавить ли в список: до ответа не запоминаем */
    ask() {
        if (this.active) asking = true;
    },

    /** Отложили на потом: место не нужно, пока серию не досмотрят */
    later() {
        asking = false;
    },

    /** Плашка ушла, «Посмотрю» не выбрали */
    answered() {
        if (asking) this.commit();
    },

    init() {
        // Раньше WatchLog: начало серии уходит в журнал до её конца
        Tracker.on('watched', () => {
            if (this.active) this.commit();
        });

        // Закрывают страницу, не ответив
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') this.answered();
        });

        // Место записали: включили другую серию
        ASynch.on('update', () => this.end());

        URate.on('update', (rate) => {
            if (!armed) return;
            if (rate?.status === 'watching' || rate?.status === 'rewatching') this.commit();
            else if (listed(rate)) this.end();
        });
    }
};
