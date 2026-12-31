// History — «назад» закрывает окно: кнопка Android, жест iOS, кнопка браузера.
// Открытое окно добавляет запись в историю (тот же адрес); «назад» убирает её и закрывает верхнее окно.
// Окно закрыли само — его запись убирается через history.back().

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";

const KEY = 'tsheet';

/** @type {{ win: TSheet, token: number }[]} */
const entries = [];
let seq = 0;
/** Сколько popstate от своих history.back() и go() ещё придёт */
let ignore = 0;
/** Ждут, пока пройдут свои history.back(): убрать записи окон, потом добавить новые
 * @type {Function[]} */
const backs = [];
/** @type {Function[]} */
const adds = [];
/** @type {Function[]} */
const settled = [];

/** Сколько фреймов сейчас переходит — см. frameNavigate */
let holds = 0;
/** Записи открытых окон сняты на время перехода фрейма */
let detached = false;
/** @type {Promise<void> | null} */
let detaching = null;

function current() {
    return history.state && typeof history.state === 'object' ? history.state[KEY] : undefined;
}

const push = (token) => history.pushState({ ...(history.state || {}), [KEY]: token }, '');

/** Свои переходы закончились — выполнить то, что их ждало */
function flush() {
    while (ignore === 0 && backs.length) backs.shift()();
    if (ignore > 0) return;
    settled.splice(0).forEach((fn) => fn());
    while (ignore === 0 && holds === 0 && adds.length) adds.shift()();
}

function onPop() {
    if (ignore > 0) {
        ignore--;
        flush();
        return;
    }

    // Ушли назад дальше своих записей: закрываются окна, чьих записей больше нет
    const now = current();
    const keep = entries.findIndex(e => e.token === now);
    const drop = entries.splice(keep + 1);
    drop.reverse().forEach(e => e.win.hide());
}

window.addEventListener('popstate', onPop);

/** Снять записи открытых окон */
async function detach() {
    const settle = () => new Promise((resolve) => settled.push(resolve));

    while (ignore > 0) await settle();
    // Адрес меняли поверх записи окна — историю не трогаем
    if (!entries.length || current() !== entries[entries.length - 1].token) return;

    ignore++;
    history.go(-entries.length);
    await settle();
    detached = true;
}

/** Вернуть записи окон, которые ещё открыты */
function release() {
    if (--holds > 0) return;
    if (detached) {
        detached = false;
        entries.forEach((e) => push(e.token));
    }
    flush();
}

/**
 * Переход во фрейме страницы (location.replace). Адрес фрейма хранится в записи истории, и при закрытии окна
 * браузер вернул бы фрейму тот, что был до открытия. Поэтому переход — без записей окон,
 * а новые не добавляются, пока он не закончится. Окон нет — run вызывается сразу
 * @param {() => Promise<any> | void} run начинает переход; промис — когда фрейм открыл новый адрес
 */
export async function frameNavigate(run) {
    holds++;
    try {
        if (ignore > 0 || (entries.length && !detached)) {
            detaching ??= detach().finally(() => { detaching = null; });
            await detaching;
        }
        await run();
    } finally {
        release();
    }
}

export class History extends Module {
    /** @type {number | null} */
    #token = null;

    constructor(win, opts = {}) {
        super(win, { id: 'history', ...opts });
    }

    on() {
        this.listen('show', () => this.#push());
        this.listen('hide', () => this.#pop());
    }

    off() {
        this.#pop();
        super.off();
    }

    #push() {
        if (this.#token !== null) return;
        const token = ++seq;
        this.#token = token;

        const add = () => {
            // Окно успели закрыть, пока ждали
            if (this.#token !== token || !this.win?.showed) return;
            entries.push({ win: this.win, token });
            push(token);
        };

        if (ignore > 0 || holds > 0) adds.push(add);
        else add();
    }

    #pop() {
        const token = this.#token;
        if (token === null) return;
        this.#token = null;

        const i = entries.findIndex(e => e.token === token);
        // Записи нет: окно закрыли кнопкой «назад» (onPop уже убрал её) или pushState ещё ждёт
        if (i === -1) return;

        entries.splice(i, 1);

        // Своя запись — текущая: убрать её из истории. Иначе (адрес меняли поверх) оставить как есть
        const back = () => {
            if (current() !== token) return;
            ignore++;
            history.back();
        };

        // Вместе с этим закрыли окно сверху: его запись ещё убирается
        if (ignore > 0) backs.push(back);
        else back();
    }
}

TSheet.register(History, { id: 'history' });
