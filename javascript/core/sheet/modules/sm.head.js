// HeadState — шапка следит за прокруткой содержимого.
// Граница: содержимое прокручено — у корня -ts-scrolled, под шапкой появляется линия.
// Большой заголовок (.ts-head.-large): заголовок переезжает в начало содержимого и прокручивается с ним,
// в шапке остаётся маленький заголовок (.ts-mini), он появляется, когда большой ушёл под шапку (-ts-folded).
// Боком сворачивания нет: заголовок остаётся в шапке строкой.

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";

/** Прокрутка больше стольких px — содержимое ушло под шапку */
const SCROLLED = 2;

export class HeadState extends Module {
    /** Большой заголовок вынесен в содержимое @type {{ head: HTMLElement, title: HTMLElement, box: HTMLElement, mini: HTMLElement } | null} */
    #split = null;
    #frame = 0;

    constructor(win, opts = {}) {
        super(win, { id: 'head', ...opts });
    }

    on() {
        const win = this.win;
        this.listen('show', () => this.#apply());
        this.listen('view', () => this.#apply());
        this.listen('screen', () => this.update());
        this.listen('animhide', () => this.#paint());
        if (win.body) this.addEventListener(win.body, 'scroll', () => this.#queue(), { passive: true });
    }

    off() {
        cancelAnimationFrame(this.#frame);
        this.#join();
        const cls = this.win?.root.classList;
        cls?.remove('-ts-scrolled', '-ts-folded');
        super.off();
    }

    /** Шапку или содержимое окна пересобрали или сменили экран: разметить заново */
    update() {
        const s = this.#split;
        if (s && (!s.box.isConnected || !s.mini.isConnected)) {
            s.box.remove();
            s.mini.remove();
            this.#split = null;
        } else if (s && s.head !== this.win.head) {
            this.#join();
        }
        this.#apply();
    }

    #apply() {
        const { head, body, view } = this.win;
        const large = !!head && !!body && !head.hidden && head.classList.contains('-large') && view !== 'land';

        if (large) this.#divide();
        else this.#join();
        this.#paint();
    }

    /** Большой заголовок — в начало содержимого, в шапку — маленький */
    #divide() {
        const { head, body } = this.win;
        if (this.#split) return;

        const title = /** @type {HTMLElement | null} */ (head.querySelector(':scope > .ts-title'));
        if (!title) return;

        const box = document.createElement('div');
        box.className = 'ts-bigtitle';
        body.prepend(box);
        box.appendChild(title);

        const mini = document.createElement('b');
        mini.className = 'ts-mini';
        mini.setAttribute('aria-hidden', 'true');
        mini.textContent = title.querySelector('b')?.textContent || '';
        head.prepend(mini);

        head.classList.add('-ts-split');
        this.#split = { head, title, box, mini };
    }

    #join() {
        const s = this.#split;
        if (!s) return;
        this.#split = null;

        const head = s.head;
        if (s.title.parentNode === s.box) {
            head.insertBefore(s.title, s.mini.nextSibling);
        }
        s.box.remove();
        s.mini.remove();
        head.classList.remove('-ts-split');
    }

    #queue() {
        if (this.#frame) return;
        this.#frame = requestAnimationFrame(() => {
            this.#frame = 0;
            this.#paint();
        });
    }

    #paint() {
        const win = this.win;
        const top = win.body?.scrollTop || 0;
        const cls = win.root.classList;

        cls.toggle('-ts-scrolled', top > SCROLLED);

        const s = this.#split;
        // Большой заголовок почти целиком ушёл под шапку
        const folded = !!s && top > s.box.offsetHeight - 12;
        cls.toggle('-ts-folded', folded);
    }
}

TSheet.register(HeadState, { id: 'head' });
