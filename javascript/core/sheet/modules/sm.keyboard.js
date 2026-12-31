// Keyboard — окно над клавиатурой.
// iOS не уменьшает экран под клавиатуру: уменьшается только visualViewport, а fixed-элементы остаются
// под клавиатурой. Пока клавиатура открыта, корень окна занимает видимую часть экрана: окно и его
// нижняя панель встают над клавиатурой. Длинное окно с клавиатурой — во весь экран (кроме grow: 'head').
// Android по умолчанию уменьшает сам экран — там срабатывает обычный resize, модуль ничего не делает.

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";

/** Видимая часть меньше экрана на столько — значит, открыта клавиатура, px */
const KB_MIN = 80;
/** Поля, к которым открывается клавиатура */
const FIELD = 'input, textarea, select, [contenteditable]';

export class Keyboard extends Module {
    #frame = 0;
    #timer = 0;
    /** @type {{ top: number, height: number } | null} */
    #box = null;

    constructor(win, opts = {}) {
        super(win, { id: 'keyboard', ...opts });
    }

    on() {
        this.listen('show', () => this.#attach());
        this.listen('hide', () => this.#detach());
        this.addEventListener(this.win.panel, 'focusin', () => this.#reveal());
    }

    off() {
        this.#detach();
        super.off();
    }

    #attach() {
        const vv = window.visualViewport;
        if (!vv) return;

        const q = () => this.#queue();
        this.addEventListener(vv, 'resize.vv', q);
        this.addEventListener(vv, 'scroll.vv', q);
        this.#queue();
    }

    #detach() {
        this.removeEventListeners('vv');
        cancelAnimationFrame(this.#frame);
        clearTimeout(this.#timer);
        this.#set(null);
    }

    #queue() {
        cancelAnimationFrame(this.#frame);
        this.#frame = requestAnimationFrame(() => this.#update());
    }

    #update() {
        const win = this.win;
        const vv = window.visualViewport;
        if (!win?.showed || !vv) return;

        const open = window.innerHeight - vv.height > KB_MIN;
        this.#set(open ? { top: Math.round(vv.offsetTop), height: Math.round(vv.height) } : null);
    }

    /** @param {{ top: number, height: number } | null} box */
    #set(box) {
        const prev = this.#box;
        if (prev === box || (prev && box && prev.top === box.top && prev.height === box.height)) return;
        this.#box = box;

        const win = this.win;
        if (!win) return;
        const s = win.root.style;

        if (box) {
            s.top = `${box.top}px`;
            s.bottom = 'auto';
            s.height = `${box.height}px`;
        } else {
            s.removeProperty('top');
            s.removeProperty('bottom');
            s.removeProperty('height');
        }

        win.root.classList.toggle('-ts-kb', !!box);
        if (!win.showed) return;

        win.refresh();
        if (box && !prev && win.opts.size === 'tall' && win.opts.grow === 'any' && win.state !== 'full') win.snapTo('full');
        if (box) this.#reveal();
    }

    /** Поле ввода с фокусом — в видимую часть содержимого */
    #reveal() {
        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => {
            const el = document.activeElement;
            const body = this.win?.body;
            if (!el?.matches(FIELD) || !body?.contains(el)) return;
            el.scrollIntoView({ block: 'nearest' });
        }, 300);
    }
}

TSheet.register(Keyboard, { id: 'keyboard' });
