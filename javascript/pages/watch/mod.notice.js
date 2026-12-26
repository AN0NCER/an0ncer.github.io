import { Island } from "../../modules/tun.island.js";
import { $ID } from "../watch.js";
import { Detour } from "./mod.detour.js";
import { Tracker } from "./mod.track.js";
import { Trial } from "./mod.trial.js";
import { URate } from "./mod.urate.js";
import { WatchLog, isLast } from "./mod.watchlog.js";
import { ShowScoreWindow } from "./mod_wscore.js";

/**
 * @typedef {import("./mod.track.js").TrackState} TrackState
 * @typedef {import("../../modules/tun.island.js").IslandConfig} IslandConfig
 */

const MUTE_KEY = 'watch-notice-mute';
const MUTE_MAX = 300;

/** Сколько плашка на экране, мс. Вопросы — время плашки по умолчанию */
const TIMEOUT = {
    UNDO: 12000, // Автоотметка с отменой
    DONE: 5000   // Подтверждение
};

const STATUS = {
    planned: 'Посмотрю',
    watching: 'Смотрю',
    rewatching: 'Пересматриваю',
    on_hold: 'Отложено',
    dropped: 'Заброшено',
    completed: 'Просмотрел'
};

/** Аниме, для которых выбрано «Не спрашивать» */
const Mute = {
    list() {
        try {
            return JSON.parse(localStorage.getItem(MUTE_KEY)) ?? [];
        } catch {
            return [];
        }
    },

    has() {
        return this.list().includes($ID);
    },

    add() {
        const list = this.list().filter(id => id !== $ID);
        list.push($ID);
        localStorage.setItem(MUTE_KEY, JSON.stringify(list.slice(-MUTE_MAX)));
    }
};

const lost = (from, to) => from === to ? `Пропущена ${from}-я` : `Пропущены ${from}–${to}`;

/**
 * Тексты плашек; h — обработчики действий
 * @type {Record<string, (...args: any[]) => IslandConfig>}
 */
const N = {
    missing: (h) => ({
        tone: 'ask', icon: 'bookmark', title: 'Не в списке', info: 'Нажми, чтобы добавить',
        actions: [
            { label: 'Смотрю', icon: 'play', hint: 'Серии будут отмечаться сами', run: h.watch },
            { label: 'Посмотрю', icon: 'clock', hint: 'Добавить в планы', run: h.plan },
            { label: 'Не спрашивать', icon: 'x', hint: 'Для этого аниме', quiet: true, run: h.mute }
        ],
        onhide: h.hide
    }),
    missingDone: (ep, h) => ({
        tone: 'ask', icon: 'bookmark', title: `Сохранить серию ${ep}?`, info: 'Аниме не в списке',
        actions: [
            { label: 'Добавить в «Смотрю»', short: 'Да', icon: 'play', hint: 'Вместе с этой серией', run: h.save },
            { label: 'Не сейчас', icon: 'x', hint: 'Серия не сохранится', quiet: true }
        ]
    }),
    gap: (was, ep, upTo, h) => ({
        tone: 'ask', icon: 'gap', title: lost(was + 1, ep - 1),
        info: `В списке ${was}, ${upTo === ep ? 'досмотрена' : 'сейчас'} ${ep}-я`,
        actions: [
            { label: `Отметить до ${upTo}-й`, short: 'Отметить', icon: 'check', hint: 'Смотрел их не здесь', run: h.mark },
            { label: `Оставить ${was}`, icon: 'minus', hint: 'Список не меняется', quiet: true, run: h.keep }
        ]
    }),
    rewatch: (h) => ({
        tone: 'ask', icon: 'repeat', title: 'Пересматриваешь?', info: `Уже в «${STATUS.completed}»`,
        actions: [
            { label: 'Да, пересмотр', short: 'Да', icon: 'repeat', hint: 'Серии считаются заново', run: h.yes },
            { label: 'Нет, просто включил', icon: 'x', hint: 'Список не меняется', quiet: true }
        ]
    }),
    moved: (was, h) => ({
        tone: 'ok', icon: 'check', title: `Статус: ${STATUS.watching}`, info: `Было: ${STATUS[was]}`, timeout: TIMEOUT.UNDO,
        actions: [{ label: 'Отменить', quiet: true, run: h.undo }]
    }),
    episode: (ep, was, h) => ({
        tone: 'ok', icon: 'check', title: ep - was > 1 ? `Серии ${was + 1}–${ep} отмечены` : `Серия ${ep} отмечена`, info: `Было ${was}, стало ${ep}`, timeout: TIMEOUT.UNDO,
        actions: [{ label: 'Отменить', quiet: true, run: h.undo }]
    }),
    completed: (total, h) => ({
        tone: 'gold', icon: 'star', title: 'Аниме просмотрено', info: `${total} из ${total} серий`,
        actions: [
            { label: 'Оценить', icon: 'star', hint: 'Откроется окно оценки', run: h.rate },
            { label: 'Отменить', icon: 'undo', hint: 'Вернуть прежний статус', quiet: true, run: h.undo }
        ]
    }),
    skipped: (covered, h) => ({
        tone: 'warn', icon: 'alert', title: 'Не засчитана', info: `Показано ${Math.round(covered * 100)}% серии`,
        actions: [{ label: 'Отметить', run: h.mark }]
    }),
    done: (title, info) => ({ tone: 'ok', icon: 'check', title, info, timeout: TIMEOUT.DONE })
};

/** Серия, на которой пропущенные решено не отмечать */
let gapKept = null;

/** Плашки включены в настройках */
const asks = () => $PARAMETERS.watch.listnotice;

/** На начале просмотра будет вопрос, добавить ли аниме в список */
export const asksToAdd = () => URate.isLogged && URate.uRate === null && asks() && !Mute.has();

/** Запрос к списку прошёл */
const saved = (response) => response?.id !== undefined;

/** Статус, с которым серия ep уходит в список */
const statusFor = (ep, fallback) => isLast(ep) ? 'completed' : fallback;

/**
 * Запрос к списку по действию из плашки и подтверждение
 * @param {Promise<any>} request
 * @param {string} title
 * @param {string} info
 */
async function commit(request, title, info) {
    if (saved(await request)) Island.show(N.done(title, info));
}

/**
 * Отмечает серию вручную: в списке и в журнале просмотра
 * @param {number} ep
 * @param {string} [fallback] - статус, если серия не последняя
 * @param {string} title
 * @param {string} info
 */
async function markManually(ep, fallback, title, info) {
    const fresh = WatchLog.fresh();
    const was = URate.uRate;
    const response = await WatchLog.own(() => URate.setEpisode(ep, statusFor(ep, fallback), true));

    if (!saved(response)) return;

    WatchLog.manual(ep, fresh);
    finish(ep, was, title, info);
}

/**
 * Плашка после отметки серии: на последней серии — «Аниме просмотрено»
 * с оценкой, иначе обычное подтверждение
 * @param {number} ep
 * @param {{episodes:number, status:string} | null} was - запись до отметки, null — аниме не было в списке
 * @param {string} title
 * @param {string} info
 */
function finish(ep, was, title, info) {
    if (!isLast(ep)) return Island.show(N.done(title, info));

    Island.show(N.completed(ep, {
        rate: ShowScoreWindow,
        undo: async () => {
            if (was) await URate.setEpisode(was.episodes, was.status, true);
            else await WatchLog.own(() => URate.remove(true));

            if (URate.uRate?.status !== 'completed') WatchLog.reopen();
        }
    }));
}

/**
 * Предыдущая серия дошла до конца без отметки, сразу за ней идёт ep,
 * а в списке — позапрошлая: предыдущая отмечается вместе с ep
 * @param {number} ep
 * @param {{episodes:number}} rate
 */
function chained(ep, rate) {
    const prev = Tracker.previous;
    return rate.episodes === ep - 2 && prev?.episode === ep - 1 && prev.started && prev.ended && !prev.done;
}

/**
 * Серия идёт следующей по списку (или за незасчитанной, см. chained): отмечает и даёт отменить
 * @param {number} ep
 * @param {{episodes:number, status:string}} was
 */
async function mark(ep, was) {
    const last = isLast(ep);
    const response = await URate.setEpisode(ep, last ? 'completed' : undefined);

    if (!saved(response) || !asks()) return;

    if (last) return finish(ep, was);

    Island.show(N.episode(ep, was.episodes, {
        undo: () => URate.setEpisode(was.episodes, was.status, true)
    }));
}

/**
 * Спрашивает про серии между списком и текущей
 * @param {number} ep - текущая серия
 * @param {number} was - серий в списке
 * @param {number} upTo - до какой серии отметить
 */
function askGap(ep, was, upTo) {
    Island.show(N.gap(was, ep, upTo, {
        mark: () => markManually(upTo, 'watching', `Серий: ${upTo}`, upTo === ep ? 'Список обновлён' : 'Эта засчитается сама'),
        keep: () => { gapKept = ep; }
    }));
}

/**
 * Приводит список к досмотренной серии
 * @param {TrackState | null} state
 */
function sync(state) {
    const rate = URate.uRate;
    if (!state?.done || rate === null) return;

    const ep = state.episode;
    if (rate.status === 'completed' || ep <= rate.episodes) return;

    if (ep === rate.episodes + 1 || chained(ep, rate)) return mark(ep, rate);

    // Без плашек спросить нечем — в список уходит текущая серия
    if (!asks()) return URate.setEpisode(ep, statusFor(ep));

    if (gapKept !== ep) askGap(ep, rate.episodes, ep);
}

/** @param {TrackState} state */
async function onStarted(state) {
    if (!URate.isLogged) return;

    const rate = URate.uRate;
    const ep = state.episode;

    if (rate === null) {
        if (!asksToAdd()) return;

        Trial.ask();
        return Island.show(N.missing({
            watch: () => commit(URate.setStatus('watching', true), `Добавлено: ${STATUS.watching}`, 'Серии отметятся сами'),
            plan: () => {
                Trial.later();
                return commit(URate.setStatus('planned', true), `Добавлено: ${STATUS.planned}`, 'Аниме в планах');
            },
            mute: () => Mute.add(),
            hide: () => Trial.answered()
        }));
    }

    if (rate.status === 'completed') {
        if (!asks()) return;

        return Island.show(N.rewatch({
            yes: () => commit(URate.setEpisode(0, 'rewatching', true), 'Пересмотр начат', 'Серии считаются заново')
        }));
    }

    const gap = ep > rate.episodes + 1 && !chained(ep, rate);

    if (['planned', 'on_hold', 'dropped'].includes(rate.status)) {
        const was = rate.status;
        const response = await URate.setStatus('watching');

        if (saved(response) && asks() && !gap) {
            Island.show(N.moved(was, { undo: () => URate.setStatus(was, true) }));
        }
    }

    if (gap && asks()) askGap(ep, rate.episodes, ep - 1);
}

/** @param {TrackState} state */
function onWatched(state) {
    if (!URate.isLogged) return;

    const ep = state.episode;

    if (URate.uRate === null) {
        if (!asks() || Mute.has()) return;

        return Island.show(N.missingDone(ep, {
            save: async () => {
                const response = await URate.setEpisode(ep, statusFor(ep, 'watching'), true);
                if (saved(response)) finish(ep, null, `Добавлено: ${STATUS.watching}`, `Серий: ${ep}`);
            }
        }));
    }

    sync(state);
}

/** @param {TrackState} state */
function onEnded(state) {
    if (state.done || !URate.isLogged || !asks()) return;

    const rate = URate.uRate;
    const ep = state.episode;

    if (rate === null || rate.status === 'completed' || ep <= rate.episodes) return;

    Island.show(N.skipped(state.covered, {
        mark: () => markManually(ep, undefined, `Серия ${ep} отмечена`, 'Вручную')
    }));
}

/**
 * Автоотметка серий в списке и плашки вокруг неё
 */
export function InitNotices() {
    // Серия из момента заметки список не трогает
    Tracker.on('started', (state) => Detour.active || onStarted(state));
    Tracker.on('watched', (state) => Detour.active || onWatched(state));
    Tracker.on('ended', (state) => Detour.active || onEnded(state));

    // Аниме добавили в список после того, как серия досмотрена
    URate.on('update', (rate, { changed }) => {
        if (changed.includes('created')) sync(Tracker.state);
    });
}
