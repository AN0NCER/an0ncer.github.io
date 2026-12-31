// Drag — окно тянется пальцем, мышью и колесом.
// Жест сначала двигает окно, а когда оно встало во весь экран — прокручивает содержимое (и наоборот).
// Если жест начался прокруткой содержимого, работает обычная прокрутка браузера.

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";
import { rubber } from "../sheet.motion.js";
import { scrollsX } from "../sheet.stack.js";

/** Сдвиг мыши, после которого начинается перетаскивание; он же — порог «это было касание, а не жест», px */
const SLOP = 6;
/** Окно на столько ниже начального положения при остановке колеса — закрыть, доля пути */
const WHEEL_CLOSE = 0.3;
/** Колесо молчит столько — жест колесом закончился, мс */
const WHEEL_IDLE = 160;
const EDIT = 'input, textarea, select, [contenteditable]:not([contenteditable="false"])';

/**
 * @typedef {Object} Gesture
 * @property {'touch' | 'mouse'} kind
 * @property {number} id палец или указатель
 * @property {number} x0
 * @property {number} y0
 * @property {number} ly последняя точка
 * @property {boolean} inBody жест начался в прокручиваемом содержимом
 * @property {boolean} hscroll движение вбок — не окну: под пальцем карусель, вкладки или data-ts-nodrag="x"
 * @property {Element} target
 * @property {boolean} told элемент под пальцем уже знает, что жест ведёт окно
 * @property {number} dist наибольший сдвиг от начала, px
 * @property {boolean} startFull окно было во весь экран
 * @property {null | 'sheet' | 'native' | 'none'} owner кто ведёт жест
 * @property {number} raw положение окна без резинки
 * @property {'sheet' | 'scroll'} last что двигал последний сдвиг
 * @property {number[][]} samples [время, y] за последние 100 мс
 */

export class Drag extends Module {
    /** @type {Gesture | null} */
    #g = null;
    #mom = 0;
    #suppress = 0;
    #wheel = { t: 0, timer: 0, canPull: false, active: false };

    constructor(win, opts = {}) {
        super(win, { id: 'drag', ...opts });
    }

    on() {
        const p = this.win.panel;

        this.addEventListener(p, 'touchstart', e => this.#touchStart(e), { passive: true });
        this.addEventListener(p, 'touchmove', e => this.#touchMove(e), { passive: false });
        this.addEventListener(p, 'touchend', e => this.#touchEnd(e), { passive: true });
        this.addEventListener(p, 'touchcancel', e => this.#touchEnd(e), { passive: true });

        this.addEventListener(p, 'pointerdown', e => this.#mouseDown(e));
        this.addEventListener(p, 'wheel', e => this.#onWheel(e), { passive: false });
        this.addEventListener(p, 'click', e => this.#onClick(e), { capture: true });

        this.listen('hide', () => this.#reset());
    }

    off() {
        this.#reset();
        super.off();
    }

    // Палец

    /** @param {TouchEvent} e */
    #touchStart(e) {
        if (this.#g || e.touches.length > 1) return;
        const t = e.changedTouches[0];
        this.#begin('touch', t.identifier, t.clientX, t.clientY, /** @type {Element} */(e.target));
    }

    /** @param {TouchEvent} e */
    #touchMove(e) {
        const g = this.#g;
        if (!g || g.kind !== 'touch') return;

        if (e.touches.length > 1) {
            this.#end();
            return;
        }

        const t = [...e.changedTouches].find(x => x.identifier === g.id);
        if (!t) return;
        if (this.#move(t.clientX, t.clientY) && e.cancelable) e.preventDefault();
    }

    /** @param {TouchEvent} e */
    #touchEnd(e) {
        const g = this.#g;
        if (!g || g.kind !== 'touch') return;
        if (![...e.changedTouches].some(x => x.identifier === g.id)) return;
        this.#end();
    }

    // Мышь: тянуть можно за любое место, содержимое при этом прокручивается

    /** @param {PointerEvent} e */
    #mouseDown(e) {
        if (e.pointerType === 'touch' || e.button !== 0 || this.#g) return;
        if (!this.#begin('mouse', e.pointerId, e.clientX, e.clientY, /** @type {Element} */(e.target))) return;

        this.addEventListener(window, 'pointermove.mouse', ev => {
            if (ev.pointerId !== this.#g?.id) return;
            if (this.#move(ev.clientX, ev.clientY)) ev.preventDefault();
        });
        const up = ev => {
            if (ev.pointerId !== this.#g?.id) return;
            this.removeEventListeners('mouse');
            this.#end();
        };
        this.addEventListener(window, 'pointerup.mouse', up);
        this.addEventListener(window, 'pointercancel.mouse', up);
    }

    // Общая часть жеста

    /**
     * @returns {boolean} жест начат
     */
    #begin(kind, id, x, y, target) {
        const win = this.win;
        if (!win.showed || win.motion !== 'y') return false;
        const own = target?.closest?.('[data-ts-nodrag]');
        const ownX = own?.getAttribute('data-ts-nodrag') === 'x';
        if (own && !ownX) return false;

        // Поле с фокусом: палец двигает курсор и выделяет текст. Без фокуса поле тянется, как всё окно
        const field = target?.closest?.(EDIT);
        if (field && field.contains(document.activeElement)) return false;

        this.#stopMomentum();
        const body = win.body;

        this.#g = {
            kind,
            id,
            x0: x,
            y0: y,
            ly: y,
            inBody: !!body && body.contains(target),
            hscroll: ownX || (!!target && scrollsX(target, win.panel)),
            target,
            told: false,
            dist: 0,
            startFull: win.state === 'full' && !win.animating,
            owner: null,
            raw: win.y,
            last: 'sheet',
            samples: [[performance.now(), y]]
        };

        return true;
    }

    /**
     * @returns {boolean} жест ведёт окно (браузеру прокручивать не надо)
     */
    #move(x, y) {
        const g = this.#g;
        if (!g) return false;

        const dx = x - g.x0;
        const dy = y - g.y0;
        g.dist = Math.max(g.dist, Math.abs(dx), Math.abs(dy));

        if (!g.owner) {
            // iOS решает, прокручивать ли, на первом touchmove: ждать порога нельзя
            const slop = g.kind === 'touch' ? 0 : SLOP;
            if (Math.abs(dx) <= slop && Math.abs(dy) <= slop) return false;

            if (Math.abs(dx) > Math.abs(dy) && g.hscroll) {
                g.owner = 'none';
                return false;
            }

            g.owner = this.#decide(dy, g);
            if (g.owner !== 'sheet') return false;

            this.win.dragging = true;
            this.win.root.classList.add('-ts-dragging');
            g.raw = this.win.y;
            g.ly = y;
        }

        if (g.owner !== 'sheet') return false;

        // Элементу, который сам следит за пальцем, пора его отпустить
        if (!g.told && g.dist > SLOP) {
            g.told = true;
            g.target?.dispatchEvent(new CustomEvent('ts-drag', { bubbles: true }));
        }

        const now = performance.now();
        g.samples.push([now, y]);
        while (g.samples.length > 2 && now - g.samples[0][0] > 100) g.samples.shift();

        this.#apply(y - g.ly, g);
        g.ly = y;
        return true;
    }

    /**
     * Кто ведёт жест.
     * @param {number} dir направление: вниз — плюс
     * @param {Gesture} g
     */
    #decide(dir, g) {
        const win = this.win;
        if (g.kind === 'mouse' || !g.inBody) return 'sheet';

        // Окно не во весь экран — сначала поднимается само окно
        if (win.y > win.points.full + 0.5 && win.opts.grow === 'any') return 'sheet';

        const b = win.body;
        // Содержимому некуда прокручиваться — иначе iOS прокрутит страницу под окном
        if (b.scrollHeight <= b.clientHeight) return 'sheet';

        // Содержимое в начале — вниз тянется окно
        if (dir > 0 && b.scrollTop <= 0) return 'sheet';

        // Содержимое в конце, палец вверх — то же самое
        if (dir < 0 && b.scrollTop + b.clientHeight >= b.scrollHeight - 1) return 'sheet';

        return 'native';
    }

    /**
     * Сдвиг пальца делится между окном и прокруткой содержимого.
     * @param {number} d сдвиг, вниз — плюс
     * @param {Gesture} g
     */
    #apply(d, g) {
        const win = this.win;
        const b = win.body;
        const { full, mid } = win.points;
        const scrolls = g.inBody && b && b.scrollHeight > b.clientHeight;
        // Облегчённые окна: жест не переходит из окна в прокрутку
        const handoff = !win.cfg.lite || g.startFull;

        if (d < 0) {
            let rest = d;
            if (g.raw > full) {
                const take = Math.max(d, full - g.raw);
                g.raw += take;
                rest -= take;
                g.last = 'sheet';
            }
            if (rest < 0) {
                if (scrolls && handoff) {
                    b.scrollTop -= rest;
                    g.last = 'scroll';
                } else {
                    g.raw += rest;
                }
            }
        } else if (d > 0) {
            let rest = d;
            if (scrolls && b.scrollTop > 0 && g.raw <= full) {
                const s = Math.min(rest, b.scrollTop);
                b.scrollTop -= s;
                rest -= s;
                g.last = 'scroll';
            }
            if (rest > 0) {
                g.raw += rest;
                g.last = 'sheet';
            }
        }

        let y = g.raw;
        if (y < full) y = full + rubber(y - full, 40);

        const canClose = win.opts.closable && win.cfg.swipe;
        if (!canClose && y > mid) y = mid + rubber(y - mid, 120);

        win.setY(y);
    }

    #end() {
        const g = this.#g;
        this.#g = null;
        if (!g || g.owner !== 'sheet') return;

        const win = this.win;
        win.dragging = false;
        win.root.classList.remove('-ts-dragging');

        // Отпустили после перетаскивания — клик по кнопке под пальцем не нужен
        if (g.dist > SLOP) this.#suppress = performance.now();

        // Касание с дрожанием пальца — не бросок
        const v = g.dist > SLOP ? this.#velocity(g) : 0;
        const { full } = win.points;

        if (win.y > full + 0.5) {
            win.fling(v);
            return;
        }

        if (win.y < full - 0.5) {
            win.snapTo('full');
            return;
        }

        if (g.last === 'scroll') {
            win.snapTo('full');
            this.#momentum(-v);
            return;
        }

        win.fling(v);
    }

    /** Скорость пальца в конце жеста, px/мс (вниз — плюс) */
    #velocity(g) {
        const s = g.samples;
        if (s.length < 2) return 0;

        const [t0, y0] = s[0];
        const [t1, y1] = s[s.length - 1];
        // Палец остановился перед тем, как отпустить
        if (performance.now() - t1 > 80) return 0;

        return (y1 - y0) / Math.max(16, t1 - t0);
    }

    /**
     * Прокрутка по инерции после жеста, который вело окно.
     * @param {number} v скорость прокрутки, px/мс (вниз по содержимому — плюс)
     */
    #momentum(v) {
        const b = this.win.body;
        if (!b || Math.abs(v) < 0.05) return;

        let last = performance.now();
        const step = (now) => {
            const dt = Math.min(48, now - last);
            last = now;

            const before = b.scrollTop;
            b.scrollTop += v * dt;
            v *= Math.pow(0.998, dt);

            if (Math.abs(v) < 0.02 || b.scrollTop === before) {
                this.#mom = 0;
                return;
            }

            this.#mom = requestAnimationFrame(step);
        };

        this.#mom = requestAnimationFrame(step);
    }

    #stopMomentum() {
        if (!this.#mom) return;
        cancelAnimationFrame(this.#mom);
        this.#mom = 0;
    }

    // Колесо и тачпад

    /** @param {WheelEvent} e */
    #onWheel(e) {
        const win = this.win;
        if (!win.showed || win.motion !== 'y' || e.ctrlKey || this.#g) return;

        const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * win.H : e.deltaY;
        if (!dy) return;

        const w = this.#wheel;
        const b = win.body;
        const inBody = !!b && b.contains(/** @type {Node} */(e.target));
        const now = performance.now();

        // Новый жест колесом: окно тянется вниз, только если содержимое было в начале
        if (now - w.t > WHEEL_IDLE) w.canPull = !inBody || b.scrollTop <= 0;
        w.t = now;

        const { full, mid } = win.points;
        let y = null;

        if (dy > 0 && win.y > full + 0.5 && (win.opts.grow === 'any' || !inBody)) {
            y = Math.max(full, win.y - dy);
        } else if (dy < 0 && w.canPull && (!inBody || b.scrollTop <= 0)) {
            y = win.y - dy;
            const canClose = win.opts.closable && win.cfg.swipe;
            if (!canClose) y = Math.min(y, mid + 60);
        }

        if (y === null) return;

        e.preventDefault();
        this.#stopMomentum();
        w.active = true;
        win.dragging = true;
        win.setY(y);

        clearTimeout(w.timer);
        w.timer = setTimeout(() => this.#wheelEnd(), WHEEL_IDLE);
    }

    #wheelEnd() {
        const w = this.#wheel;
        if (!w.active) return;
        w.active = false;

        const win = this.win;
        win.dragging = false;
        if (!win.showed) return;

        const { full, mid, closed } = win.points;
        const canClose = win.opts.closable && win.cfg.swipe;

        if (canClose && win.y > mid + (closed - mid) * WHEEL_CLOSE) {
            win.hide();
            return;
        }

        win.snapTo(win.y < (mid + full) / 2 ? 'full' : 'mid');
    }

    /** @param {MouseEvent} e */
    #onClick(e) {
        if (!this.#suppress || performance.now() - this.#suppress > 400) return;
        this.#suppress = 0;
        e.preventDefault();
        e.stopPropagation();
    }

    #reset() {
        this.#stopMomentum();
        this.removeEventListeners('mouse');
        clearTimeout(this.#wheel.timer);
        this.#wheel.active = false;

        if (this.#g && this.win) {
            this.win.dragging = false;
            this.win.root.classList.remove('-ts-dragging');
        }
        this.#g = null;
    }
}

TSheet.register(Drag, { id: 'drag' });
