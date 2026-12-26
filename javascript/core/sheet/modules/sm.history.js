// History — «назад» закрывает окно: кнопка Android, жест iOS, кнопка браузера.
// Открытое окно добавляет запись в историю (тот же адрес); «назад» убирает её и закрывает верхнее окно.
// Окно закрыли само — его запись убирается через history.back().

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";

const KEY = 'tsheet';

/** @type {{ win: TSheet, token: number }[]} */
const entries = [];
let seq = 0;
/** Сколько popstate от своих history.back() ещё придёт */
let ignore = 0;
/** Окна ждут, пока пройдут свои history.back(), чтобы pushState не попал перед ними
 * @type {Function[]} */
const waiting = [];

function current() {
    return history.state && typeof history.state === 'object' ? history.state[KEY] : undefined;
}

function onPop() {
    if (ignore > 0) {
        ignore--;
        while (ignore === 0 && waiting.length) waiting.shift()();
        if (ignore === 0 && entries.length === 0) listen(false);
        return;
    }

    // Ушли назад дальше своих записей: закрываются окна, чьих записей больше нет
    const now = current();
    const keep = entries.findIndex(e => e.token === now);
    const drop = entries.splice(keep + 1);
    drop.reverse().forEach(e => e.win.hide());
    if (entries.length === 0) listen(false);
}

function listen(on) {
    if (on) window.addEventListener('popstate', onPop);
    else window.removeEventListener('popstate', onPop);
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
            if (entries.length === 0) listen(true);
            entries.push({ win: this.win, token });
            history.pushState({ ...(history.state || {}), [KEY]: token }, '');
        };

        if (ignore > 0) waiting.push(add);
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
        if (entries.length === 0 && ignore === 0) listen(false);

        // Своя запись — текущая: убрать её из истории. Иначе (адрес меняли поверх) оставить как есть
        const back = () => {
            if (current() !== token) return;
            if (entries.length === 0) listen(true);
            ignore++;
            history.back();
        };

        // Вместе с этим закрыли окно сверху: его запись ещё убирается
        if (ignore > 0) waiting.push(back);
        else back();
    }
}

TSheet.register(History, { id: 'history' });
