// Swipe — смахивание окна на планшете (вид desk, -ts-touch): панель справа — вправо, диалог — вниз.
// Окно сдвигается на --ts-sx / --ts-sy (стили прибавляют сдвиг к появлению); отпустили дальше трети
// или быстро — окно закрывается, иначе возвращается на место.

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";
import { scrollsX } from "../sheet.stack.js";

const SLOP = 8;
/** Какая доля размера окна закрывает его */
const CLOSE_PART = 0.3;
/** Скорость, с которой окно закрывается при любом сдвиге, px/мс */
const CLOSE_V = 0.5;
const EDIT = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

export class Swipe extends Module {
    /** @type {null | { axis: 'x' | 'y', x0: number, y0: number, on: boolean | null, base: number,
     *  d: number, t: number, v: number, target: Element }} */
    #g = null;
    #timer = 0;

    constructor(win, opts = {}) {
        super(win, { id: 'swipe', ...opts });
    }

    on() {
        const p = this.win.panel;
        this.addEventListener(p, 'touchstart', e => this.#start(e), { passive: true });
        this.addEventListener(p, 'touchmove', e => this.#move(e), { passive: false });
        this.addEventListener(p, 'touchend', () => this.#end());
        this.addEventListener(p, 'touchcancel', () => this.#end(true));
        this.listen('show', () => this.#set(0));
        this.listen('animhide', () => this.#set(0));
    }

    off() {
        clearTimeout(this.#timer);
        this.#g = null;
        this.#set(0);
        super.off();
    }

    /** @returns {'x' | 'y' | null} */
    #axis() {
        const win = this.win;
        if (!win.showed || win.view !== 'desk' || !win.root.classList.contains('-ts-touch')) return null;
        if (win.desk === 'side') return 'x';
        if (win.desk === 'dialog') return 'y';
        return null;
    }

    /** @param {TouchEvent} e */
    #start(e) {
        if (this.#g || e.touches.length !== 1) return;
        const axis = this.#axis();
        if (!axis) return;

        const target = /** @type {Element} */ (e.target);
        if (target.closest?.('[data-ts-nodrag]')) return;
        const field = target.closest?.(EDIT);
        if (field && field.contains(document.activeElement)) return;

        const t = e.touches[0];
        this.#g = { axis, x0: t.clientX, y0: t.clientY, on: null, base: 0, d: 0, t: e.timeStamp, v: 0, target };
    }

    /** @param {TouchEvent} e */
    #move(e) {
        const g = this.#g;
        if (!g) return;

        const t = e.touches[0];
        const dx = t.clientX - g.x0;
        const dy = t.clientY - g.y0;

        if (g.on === null) {
            if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return;

            const win = this.win;
            g.on = g.axis === 'x'
                ? dx > 0 && Math.abs(dx) > Math.abs(dy) && !scrollsX(g.target, win.panel)
                : dy > 0 && Math.abs(dy) > Math.abs(dx) && !(win.body?.contains(g.target) && win.body.scrollTop > 0);

            if (!g.on) {
                this.#g = null;
                return;
            }

            g.base = g.axis === 'x' ? dx : dy;
            clearTimeout(this.#timer);
            win.root.classList.remove('-ts-back');
            win.root.classList.add('-ts-dragging');
        }

        if (e.cancelable) e.preventDefault();

        const d = Math.max(0, (g.axis === 'x' ? dx : dy) - g.base);
        const dt = Math.max(16, e.timeStamp - g.t);
        g.v = 0.6 * ((d - g.d) / dt) + 0.4 * g.v;
        g.d = d;
        g.t = e.timeStamp;
        this.#set(d);
    }

    #end(cancel = false) {
        const g = this.#g;
        this.#g = null;
        if (!g?.on) return;

        const win = this.win;
        win.root.classList.remove('-ts-dragging');

        // Палец остановился перед тем, как отпустить, — броска нет
        const v = performance.now() - g.t > 80 ? 0 : g.v;
        const size = g.axis === 'x' ? win.panel.offsetWidth : win.panel.offsetHeight;
        const close = !cancel && (g.d > size * CLOSE_PART || (v > CLOSE_V && g.d > SLOP));

        if (close && win.opts.closable && win.cfg.swipe) {
            win.hide();
            return;
        }

        win.root.classList.add('-ts-back');
        this.#set(0);
        this.#timer = setTimeout(() => win.root.classList.remove('-ts-back'), 300);
    }

    /** @param {number} d */
    #set(d) {
        const s = this.win?.root.style;
        if (!s) return;
        if (d) {
            s.setProperty('--ts-sx', `${this.win.desk === 'side' ? d : 0}px`);
            s.setProperty('--ts-sy', `${this.win.desk === 'dialog' ? d : 0}px`);
        } else {
            s.removeProperty('--ts-sx');
            s.removeProperty('--ts-sy');
        }
    }
}

TSheet.register(Swipe, { id: 'swipe' });
