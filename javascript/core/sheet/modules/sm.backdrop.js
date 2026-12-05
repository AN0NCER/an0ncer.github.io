// Backdrop — затемнение за окном и нажатие мимо.
// Эффекты: fadeClose — затемнение гаснет, пока окно тянут вниз; dimUp — темнее, когда окно во весь экран;
// blur — размытие страницы за окном (стилями, по атрибуту data-fx).

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";
import { isTop } from "../sheet.stack.js";

/** Насколько светлее затемнение в начальном положении при dimUp */
const DIM_MID = 0.7;

export class Backdrop extends Module {
    #last = -1;
    /** Затемнение в момент, когда окно начали тянуть (без fadeClose оно не меняется) */
    #held = null;

    constructor(win, opts = {}) {
        super(win, { id: 'backdrop', ...opts });
    }

    on() {
        const win = this.win;
        if (!win.scrim) return;

        this.listen('move', s => this.#paint(s));
        this.listen('hide', () => { this.#held = null; });
        this.addEventListener(win.scrim, 'click', () => this.#tapOut());
    }

    off() {
        super.off();
        if (this.win?.scrim) this.win.scrim.style.opacity = '';
        this.#last = -1;
    }

    /** @param {{ o: number, p: number }} s */
    #paint({ o, p }) {
        const win = this.win;
        const fx = win.cfg.fx;

        let a = o;
        if (fx.has('dimUp') && win.opts.size === 'tall' && win.view === 'phone') a *= DIM_MID + (1 - DIM_MID) * p;

        if (!fx.has('fadeClose') && win.showed) {
            if (win.dragging) {
                if (this.#held === null) this.#held = this.#last < 0 ? a : this.#last;
                a = this.#held;
            } else {
                this.#held = null;
            }
        }

        a = Math.round(a * 1000) / 1000;
        if (a === this.#last) return;
        this.#last = a;
        win.scrim.style.opacity = String(a);
    }

    #tapOut() {
        const win = this.win;
        if (!win.showed || !isTop(win)) return;

        if (win.cfg.tapOut) win.dismiss();
        else win.nudge();
    }
}

TSheet.register(Backdrop, { id: 'backdrop' });
