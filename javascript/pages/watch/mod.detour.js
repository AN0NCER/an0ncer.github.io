import { Island } from "../../modules/tun.island.js";
import { IPlayer } from "./mod_player.js";
import { DBAnime } from "./mod.db.js";
import { formatTime } from "./mod.note.js";
import { Tracker } from "./mod.track.js";
import { WatchLog } from "./mod.watchlog.js";
import { TEvents } from "./utils/util.event.js";

/**
 * Момент из заметки: другая серия, открытая по метке.
 * Пока он открыт, место остановки не меняется ни на устройстве, ни на сервере,
 * а плашка и окно «Аниме» предлагают вернуться.
 */

/**
 * @typedef {Object} DetourPlace
 * @property {number} ep - серия
 * @property {number} pos - секунда серии
 * @property {number} [dur] - длина серии, секунд
 * @property {number} [dub] - id озвучки
 * @property {number} [at] - когда момент открыт
 * @property {boolean} [ahead] - серия момента дальше места
 */

/** Сколько помнить прежнее место после того, как момент стал обычным просмотром, мс */
const KEEP = 24 * 60 * 60 * 1000;
/** Плашка на паузе — не чаще, мс */
const REMIND_GAP = 60 * 1000;
/** Сколько на экране плашки-итоги, мс */
const TIMEOUT = { BACK: 3000, STAY: 12000 };

const Player = () => IPlayer.Init();
const events = new TEvents();

/** @type {DetourPlace | null} Место, к которому вернуться, пока открыт момент */
let place = null;
/** Серию выбирает сам момент или возврат: этот выбор не сохраняется */
let expect = null;
/** Возврат начат: серия выбрана, перемотка — на первом запуске */
let returning = false;
/** Когда плашка показывалась последний раз */
let remindAt = 0;
/** @type {object | null} Плашка момента: висит, пока её не скроют */
let sticky = null;

/** @type {(at: DetourPlace) => void} Сохраняет серию как место остановки */
let saveEpisode = () => { };

const selected = () => Number(Player().CEpisodes.selected) || 0;
const dubName = (id) => Player().resultsVoice?.get(id)?.translation?.title;

/** Прежнее место после «Остаться»: хранится на устройстве, пока не устарело */
function prev() {
    const value = DBAnime.get('anime', 'back');
    if (!value?.ep || Date.now() - (value.at ?? 0) > KEEP) return null;
    return value;
}

/** @param {DetourPlace | null} value */
function setPrev(value) {
    DBAnime.set('anime', 'back', value ? { ...value, at: Date.now() } : undefined);
}

/** Где сейчас пользователь: секунда плеера, иначе место с сервера для этой серии */
function current() {
    const ep = selected();
    const dub = Number(Player().CTranslation.id) || undefined;
    const state = Tracker.state;
    const last = $PARAMETERS.anime.syncnote ? null : WatchLog.journal?.last;

    if (state?.episode === ep && state.position > 0) {
        return { ep, pos: Math.floor(state.position), dur: Math.floor(state.duration) || undefined, dub };
    }

    if (last?.ep === ep && !last.done) return { ep, pos: last.pos ?? 0, dur: last.dur, dub: dub ?? last.dub };

    return { ep, pos: 0, dub };
}

/** @param {DetourPlace} p */
const info = (p) => `Место: ${p.ep}-я серия${p.pos > 0 ? `, ${formatTime(p.pos)}` : ''}`;

/** @param {DetourPlace} p */
function hint(p) {
    const dub = dubName(p.dub);
    return [p.pos > 0 ? `С ${formatTime(p.pos)}` : 'С начала серии', dub && `озвучка ${dub}`].filter(Boolean).join(', ');
}

/** Тексты плашек */
const N = {
    /** @param {DetourPlace} p */
    back: (p) => ({ label: `Вернуться к ${p.ep}-й серии`, short: 'Вернуться', icon: 'undo', hint: hint(p), run: back }),
    later: () => ({ label: 'Позже', icon: 'clock', hint: 'Напомню на паузе', quiet: true }),

    /** @param {DetourPlace} p @param {number} ep */
    open: (p, ep) => ({
        tone: 'ask', icon: 'undo', title: 'Момент из заметки', info: info(p), timeout: 0,
        actions: [
            N.back(p),
            { label: `Смотреть с ${ep}-й серии`, icon: 'play', hint: 'Место остановки будет здесь', run: stay },
            N.later()
        ]
    }),

    /** @param {DetourPlace} p @param {number | null} next */
    ended: (p, next) => ({
        tone: 'ask', icon: 'undo', title: 'Серия закончилась', info: info(p), timeout: 0,
        actions: [
            N.back(p),
            next && { label: `Смотреть ${next}-ю серию`, icon: 'play', hint: 'Место остановки будет там', run: () => watch(next) },
            N.later()
        ].filter(Boolean)
    }),

    /** @param {DetourPlace} p */
    returned: (p) => ({
        tone: 'ok', icon: 'check', title: `Вернулись на ${p.ep}-ю`,
        info: p.pos > 0 ? `Продолжаем с ${formatTime(p.pos)}` : 'С начала серии', timeout: TIMEOUT.BACK
    }),

    /** @param {number} ep */
    moved: (ep) => ({
        tone: 'ok', icon: 'play', title: `Смотрим ${ep}-ю серию`, info: 'Место остановки — здесь', timeout: TIMEOUT.STAY,
        actions: [{ label: 'Отменить', quiet: true, run: back }]
    })
};

/** Плашка момента: не уходит сама, только по кнопке или свайпу */
function pin(cfg) {
    remindAt = Date.now();
    Island.show(sticky = cfg);
}

/** Убирает плашку момента, если она ещё на экране */
function unpin() {
    if (sticky) Island.hide(sticky);
    sticky = null;
}

/** Плашка-итог вместо плашки момента */
function say(cfg) {
    sticky = null;
    Island.show(cfg);
}

/** @param {number} [ep] - серия момента, если плеер ещё не переключился */
function remind(ep = selected()) {
    if (!place || returning) return;
    pin(N.open(place, ep));
}

/** Серия, с которой прежнее место уже не нужно */
const reached = (p, ep) => p.ahead ? ep === p.ep : ep >= p.ep;

/** Выбирает серию и озвучку в плеере так же, как нажатие на них */
function open(ep, dub) {
    const player = Player();

    if (dub && player.resultsVoice?.has(dub) && Number(player.CTranslation.id) !== dub) {
        player.CTranslation.Select({ id: dub, user_handler: true });
    }

    if (selected() === ep) return;

    expect = ep;
    document.querySelector(`.episode[data-index="${ep}"]`)?.click();
}

/**
 * Момент становится обычным просмотром: дальше место остановки идёт за плеером
 * @param {number} [ep] - серия, на которой продолжают; плашка с отменой
 */
function leave(ep) {
    if (!place) return;

    // Из момента раньше места ушли дальше него — возвращаться некуда
    const passed = !!ep && reached(place, ep);
    setPrev(returning || passed ? null : place);

    place = null;
    expect = null;
    returning = false;
    events.trigger('update');

    if (ep && !passed) say(N.moved(ep));
    else if (ep) unpin();
}

/** Остаться на серии момента */
function stay() {
    if (!place || returning) return;

    const ep = selected();
    leave();
    saveEpisode(current());
    say(N.moved(ep));
}

/** Включить другую серию из плашки «Серия закончилась» */
function watch(ep) {
    if (!place) return;

    leave();
    open(ep);
    say(N.moved(ep));
}

/** Вернуться к месту остановки: из момента или к прежнему месту после «Остаться» */
function back() {
    const to = place ?? prev();
    if (!to) return;

    // Место уже сдвинулось: прежнее записывается сразу, до запуска серии
    if (!place) saveEpisode(to);

    setPrev(null);
    place = { ...to };
    returning = true;

    say(N.returned(to));
    events.trigger('update');

    open(to.ep, to.dub);
}

export const Detour = {
    /** Момент открыт: выбор серии и позиция не сохраняются */
    get active() {
        return !!place;
    },

    /**
     * Что показать в окне «Аниме»: место момента или прежнее место после «Остаться»
     * @returns {(DetourPlace & {quiet: boolean}) | null}
     */
    view() {
        if (place) return returning ? null : { ...place, quiet: false };

        const p = prev();
        return p && !reached(p, selected()) ? { ...p, quiet: true } : null;
    },

    /**
     * Метка из заметки открывает другую серию. Перед выбором серии в плеере
     * @param {number} ep
     * @returns {boolean} открыт момент
     */
    start(ep) {
        if (place) {
            // Метка на серию места — дальше обычный просмотр
            if (ep === place.ep) {
                leave();
                unpin();
                return false;
            }

            place.ahead = ep > place.ep;
            expect = ep;
            returning = false;

            remind(ep);
            return true;
        }

        const here = current();
        if (!here.ep || ep === here.ep) return false;

        place = { ...here, at: Date.now(), ahead: ep > here.ep };
        expect = ep;
        returning = false;

        remind(ep);
        events.trigger('update');
        return true;
    },

    /**
     * Пользователь выбрал серию
     * @param {number} ep
     * @returns {boolean} выбор сделал момент — сохранять его не нужно
     */
    selected(ep) {
        if (place && ep === expect) {
            expect = null;
            return true;
        }

        // Сами выбрали серию, на которой остановились: продолжаем с места
        if (place && ep === place.ep) {
            expect = null;
            returning = true;
            setPrev(null);
            say(N.returned(place));
            events.trigger('update');
            return true;
        }

        if (place) {
            leave(ep);
            return false;
        }

        // Дошли до прежнего места сами
        const p = prev();
        if (p && reached(p, ep)) {
            setPrev(null);
            events.trigger('update');
        }

        return false;
    },

    /**
     * Автопереход на следующую серию: момент становится обычным просмотром
     * @param {number} ep
     */
    next(ep) {
        leave(ep);
    },

    back,

    /** @param {() => void} callback */
    onUpdate(callback) {
        events.on('update', callback);
    },

    /**
     * @param {{save: (at: DetourPlace) => void}} options
     *  save — записать серию с секундой как место остановки
     */
    init({ save }) {
        saveEpisode = save;

        const player = Player();

        player.CMessage.on('play', () => {
            if (!returning || selected() !== place.ep) return;

            const to = place;
            place = null;
            returning = false;
            expect = null;

            if (to.pos > 0) {
                player.PControl.Exec('seek', { seconds: to.pos });
                Tracker.resume(to.ep, to.pos);
            }

            events.trigger('update');
        });

        player.CMessage.on('pause', () => {
            if (sticky && Island.shows(sticky)) return;
            if (Date.now() - remindAt >= REMIND_GAP) remind();
        });

        Tracker.on('ended', (state) => {
            if (!place || returning || $PARAMETERS.player.autonekst) return;

            const next = state.episode + 1;
            pin(N.ended(place, next !== place.ep && next <= player.CEpisodes.count ? next : null));
        });

        // Новую серию досмотрели — к прежнему месту уже не вернутся
        Tracker.on('watched', () => {
            if (place || !prev()) return;

            setPrev(null);
            events.trigger('update');
        });
    }
};
