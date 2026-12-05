// Desktop — окно на ПК и планшете: панель справа или диалог по центру (win.desk).
// Появление и размеры — стилями по data-desk и --ts-o. Модуль сдвигает страницу под панель
// (winshift, экран от SHIFT_MIN), держит фокус внутри окна и возвращает его на кнопку.
// На планшете (-ts-touch) фокус не переносится и Tab не удерживается.

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";
import { SHIFT_MIN } from "../sheet.view.js";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
    'textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable=""], [contenteditable="true"]';

/** Окна, под которые сдвинута страница */
const shifted = new Set();

function setShift(win, on) {
    if (on) shifted.add(win);
    else shifted.delete(win);
    document.documentElement.classList.toggle('-ts-shift', shifted.size > 0);
}

export class Desktop extends Module {
    /** @type {HTMLElement | null} */
    #back = null;

    constructor(win, opts = {}) {
        super(win, { id: 'desk', ...opts });
    }

    on() {
        const win = this.win;
        if (!win.panel.hasAttribute('tabindex')) win.panel.tabIndex = -1;

        this.listen('show', () => this.#open());
        this.listen('hide', () => this.#close());
        this.listen('view', () => this.#apply());
        this.addEventListener(win.root, 'keydown', e => this.#trap(e));
    }

    off() {
        if (this.win) {
            setShift(this.win, false);
            this.win.root.classList.remove('-ts-shift');
        }
        super.off();
    }

    #open() {
        const win = this.win;
        const active = /** @type {HTMLElement | null} */ (document.activeElement);
        this.#back = win.anchor || (active && active !== document.body && !win.root.contains(active) ? active : null);

        this.addEventListener(window, 'resize.open', () => this.#apply());
        this.#apply();
        if (win.view !== 'desk' || win.root.classList.contains('-ts-touch')) return;

        requestAnimationFrame(() => {
            if (win.showed && !win.panel.contains(document.activeElement)) win.panel.focus({ preventScroll: true });
        });
    }

    #close() {
        const win = this.win;
        this.removeEventListeners('open');
        setShift(win, false);
        win.root.classList.remove('-ts-shift');

        const back = this.#back;
        this.#back = null;
        if (win.view === 'desk' && back?.isConnected && win.root.contains(document.activeElement)) {
            back.focus({ preventScroll: true });
        }
    }

    /** Вид поменялся или окно открылось: сдвиг страницы, aria-modal */
    #apply() {
        const win = this.win;
        if (!win.showed) return;

        const desk = win.view === 'desk';
        // Узкий экран (iPad вертикально): панель поверх страницы, иначе странице остаётся ~300 px
        const shift = desk && win.desk === 'side' && win.cfg.shift && window.innerWidth >= SHIFT_MIN;

        setShift(win, shift);
        win.root.classList.toggle('-ts-shift', shift);
        // Со сдвигом страница остаётся доступной: окно не модальное
        win.panel.setAttribute('aria-modal', String(!shift));
    }

    /** Tab не уходит из модального окна */
    #trap(e) {
        const win = this.win;
        const cls = win.root.classList;
        if (e.key !== 'Tab' || win.view !== 'desk' || cls.contains('-ts-shift') || cls.contains('-ts-touch')) return;

        const list = [...win.panel.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
        if (list.length === 0) {
            e.preventDefault();
            win.panel.focus({ preventScroll: true });
            return;
        }

        const first = list[0];
        const last = list[list.length - 1];
        const cur = document.activeElement;

        if (e.shiftKey && (cur === first || cur === win.panel)) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && cur === last) {
            e.preventDefault();
            first.focus();
        }
    }
}

TSheet.register(Desktop, { id: 'desk' });
