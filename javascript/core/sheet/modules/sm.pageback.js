// PageBack — страница за окном уходит назад: уменьшается, опускается и скругляется сверху.
// Двигается контейнер страницы [data-ts-page]; фиксированные элементы вне него остаются на месте.
// Нет контейнера — эффекта нет. Только на телефоне, с эффектом pageBack (облегчённые окна его выключают).
// Страницу двигает одно окно — нижнее из открытых; окна над ним её не трогают.

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";

/** Насколько уменьшается страница, когда окно во весь экран */
const SCALE = 0.08;
/** Скругление верхних углов страницы, px */
const RADIUS = 18;
/** Сдвиг вниз, px: не меньше MIN_SHIFT и половины отступа под строку состояния */
const MIN_SHIFT = 10;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** @type {TSheet | null} */
let owner = null;

export class PageBack extends Module {
    /** @type {HTMLElement | null} */
    #page = null;
    /** Верх экрана в координатах контейнера */
    #top = 0;
    #k = -1;
    /** Цвет фона страницы: под контейнером на время эффекта чёрный */
    #bg = '';

    constructor(win, opts = {}) {
        super(win, { id: 'pageback', ...opts });
    }

    on() {
        this.listen('show', () => this.#start());
        this.listen('move', ({ y }) => this.#paint(y));
        this.listen('view', () => this.#paint(this.win.y));
        this.listen('animhide', () => this.#stop());
    }

    off() {
        this.#stop();
        super.off();
    }

    get #enabled() {
        const win = this.win;
        return win.view === 'phone' && win.cfg.fx.has('pageBack');
    }

    #start() {
        if (owner && owner !== this.win) return;

        const page = /** @type {HTMLElement | null} */ (document.querySelector('[data-ts-page]'));
        if (!page) return;

        owner = this.win;
        this.#page = page;
        this.#k = -1;
        this.#top = -page.getBoundingClientRect().top;
    }

    #stop() {
        if (owner === this.win) owner = null;
        this.#reset();
        this.#page = null;
    }

    #reset() {
        const page = this.#page;
        if (!page || this.#k === -1) return;

        this.#k = -1;
        const s = page.style;
        s.removeProperty('transform');
        s.removeProperty('transform-origin');
        s.removeProperty('clip-path');
        s.removeProperty('will-change');
        s.backgroundColor = this.#bg;
        document.documentElement.classList.remove('-ts-pageback');
    }

    /** @param {number} y */
    #paint(y) {
        const page = this.#page;
        if (!page) return;

        if (!this.#enabled) {
            this.#reset();
            return;
        }

        const { closed, full } = this.win.points;
        const k = Math.round(clamp((closed - y) / (closed - full || 1), 0, 1) * 1000) / 1000;
        if (k === this.#k) return;

        const s = page.style;
        if (this.#k === -1) {
            // Фон страницы — на контейнер, вокруг уменьшенной страницы — чёрный
            this.#bg = s.backgroundColor;
            const cs = getComputedStyle(page);
            if (cs.backgroundColor === 'rgba(0, 0, 0, 0)') s.backgroundColor = getComputedStyle(document.body).backgroundColor;
            s.transformOrigin = `50% ${this.#top}px`;
            s.willChange = 'transform';
        }
        this.#k = k;
        document.documentElement.classList.toggle('-ts-pageback', k > 0);

        if (k === 0) {
            s.transform = '';
            s.clipPath = '';
            return;
        }

        const shift = k * Math.max(MIN_SHIFT, this.win.safe.top * 0.5);
        const r = RADIUS * k;
        s.transform = `translate3d(0, ${shift.toFixed(2)}px, 0) scale(${(1 - SCALE * k).toFixed(4)})`;
        s.clipPath = `inset(${this.#top}px 0 0 0 round ${r.toFixed(1)}px ${r.toFixed(1)}px 0 0)`;
    }
}

TSheet.register(PageBack, { id: 'pageback' });
