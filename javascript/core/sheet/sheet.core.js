// Окно-лист: положения, анимация, события, модули.
// Жесты, затемнение, скругления и прочие эффекты — в модулях (sheet.js подключает их).

import { ModuleManager } from "./sheet.module.js";
import { Popup } from "../../modules/tun.popup.js";
import { sheetConfig } from "./sheet.config.js";
import { glide, nearest, spring } from "./sheet.motion.js";
import { lift, push, remove } from "./sheet.stack.js";
import { isTouch, safeArea, viewOf, watchView } from "./sheet.view.js";

const EVENTS = ['init', 'show', 'hide', 'animshow', 'animhide', 'snap', 'move', 'view', 'screen'];

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

/** @type {{ Class: any, id: string, when: (win: TSheet) => boolean }[]} */
const registry = [];

/** Затемнение, когда край закрытого окна выглянул целиком (доля от полного) */
const PEEK_DIM = 0.55;
const easeOut = (p) => 1 - (1 - p) ** 2.2;
const easeInOut = (p) => p * p * (3 - 2 * p);

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Поставить переменную, если она изменилась @param {HTMLElement} el @param {string} name @param {string} value */
const put = (el, name, value) => {
    if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
};

/**
 * @typedef {'closed' | 'mid' | 'full'} TSheetState
 *
 * @typedef {Object} TSheetOptions
 * @property {'tall' | 'fit'} [size] tall — от начальной высоты до полного, fit — по содержимому
 * @property {(() => Element | number) | null} [start] для tall на телефоне: по какой элемент содержимого окно открыто сначала или высота в px; null — высота из настроек
 * @property {'any' | 'head'} [grow] за что окно растягивается до полного: any — и прокруткой содержимого, head — за полоску, шапку и панель,
 *   а содержимое прокручивается при любой высоте (окну нужна видимая страница над ним)
 * @property {'side' | 'dialog' | null} [desk] вид на ПК и планшете; null — из настроек
 * @property {'full' | 'aside' | 'side' | 'video'} [land] вид, когда телефон боком
 * @property {boolean} [closable] false — не закрывается смахиванием, нажатием мимо и Esc
 * @property {() => boolean} [verification]
 * @property {Record<string, boolean | object>} [modules] false — не подключать модуль, объект — его опции
 * @property {Function} [oninit]
 * @property {Function} [onshow]
 * @property {Function} [onhide]
 */

export class TSheet {
    /**
     * Модуль, который подключается к каждому новому окну.
     * @param {any} Class наследник Module
     * @param {{ id: string, when?: (win: TSheet) => boolean }} o
     */
    static register(Class, { id, when = () => true }) {
        registry.push({ Class, id, when });
    }

    #cb = Object.fromEntries(EVENTS.map(e => [e, []]));
    /** @type {{ f: Function, t0: number | null, name: string, resolve: Function } | null} */
    #anim = null;
    #raf = 0;
    #dirty = false;
    /** Высота края, с которого окно поехало (peek), — от неё считается затемнение; 0 — окно открыли как обычно */
    #peek = 0;
    /** Край выглядывает, окно закрыто */
    #peeking = false;
    #unwatch = null;
    /** Полоска сверху @type {HTMLElement | null} */
    #grab = null;
    /** Стоят у нижнего края экрана: панели окна и элементы с data-ts-dock @type {HTMLElement[]} */
    #docked = [];
    /** @type {ResizeObserver | null} */
    #ro = null;
    /** Прокрутка содержимого на каждом экране @type {Record<string, number>} */
    #scroll = {};

    /**
     * @param {string | HTMLElement} el корень окна (.tsheet)
     * @param {TSheetOptions} [opts]
     */
    constructor(el, {
        size = 'tall',
        start = null,
        grow = 'any',
        desk = null,
        land = 'full',
        closable = true,
        verification = () => true,
        modules = {},
        oninit,
        onshow,
        onhide
    } = {}) {
        this.root = typeof el === 'string' ? document.querySelector(el) : el;
        if (!this.root) throw new Error(`TSheet: не найден ${el}`);

        this.panel = this.root.querySelector('.ts-panel');
        this.scrim = this.root.querySelector('.ts-scrim');
        this.head = this.panel.querySelector('.ts-head');
        this.body = this.panel.querySelector('.ts-body');
        this.dock = this.panel.querySelector('.ts-dock');
        this.#grab = this.panel.querySelector('.ts-grab');
        this.#docked = [...this.panel.querySelectorAll('.ts-dock, [data-ts-dock]')];

        this.opts = { size, start, grow, desk, land, closable };
        this.verification = verification;

        this.showed = false;
        /** @type {TSheetState} */
        this.state = 'closed';
        this.y = 0;
        this.v = 0;
        /** Модуль жестов ставит, пока окно тянут: пересчёт размеров не двигает окно */
        this.dragging = false;
        this.view = viewOf();
        this.cfg = sheetConfig();
        this.H = 0;
        this.safe = { top: 0, right: 0, bottom: 0, left: 0 };
        /** @type {Record<TSheetState, number>} */
        this.points = { closed: 0, mid: 0, full: 0 };
        /** Верх окна во весь экран. У fit points.full ниже, если окно короче экрана */
        this.top = 0;
        /** Кнопка, от которой открыли окно: на ПК на неё возвращается фокус. Сбрасывается после закрытия.
         * @type {HTMLElement | null} */
        this.anchor = null;
        /** Вид на ПК для этого открытия @type {'side' | 'dialog'} */
        this.desk = 'side';
        /** Текущий экран; '' — у окна нет экранов (data-ts-screen) */
        this.screen = '';

        const first = /** @type {HTMLElement | null} */ (this.panel.querySelector('[data-ts-screen]'));
        if (first) this.#showScreen(first.dataset.tsScreen);

        this.root.classList.add('tsheet', size === 'fit' ? '-fit' : '-tall');
        this.root.dataset.state = 'closed';
        this.root.dataset.land = land;
        this.root.hidden = true;

        this.module = new ModuleManager(this);

        if (oninit) this.on('init', oninit, 'constructor');
        if (onshow) this.on('show', onshow, 'constructor');
        if (onhide) this.on('hide', onhide, 'constructor');

        for (const { Class, id, when } of registry) {
            const o = modules[id];
            if (o === false || !when(this)) continue;
            this.module.add(Class, typeof o === 'object' ? o : {});
        }

        this.#trigger('init');
    }

    /** Окно открыто или открывается */
    get open() {
        return this.showed;
    }

    /** Идёт анимация */
    get animating() {
        return this.#anim !== null;
    }

    /**
     * Как окно появляется: y — едет снизу (transform пишет ядро), fade — стили по --ts-o
     * (ПК, панель сбоку на телефоне боком).
     * @returns {'y' | 'fade'}
     */
    get motion() {
        if (this.view === 'desk') return 'fade';
        const land = this.opts.land;
        if (this.view === 'land' && this.opts.size === 'tall' && (land === 'side' || land === 'video')) return 'fade';
        return 'y';
    }

    /** Положение, в котором окно открывается */
    get openState() {
        return this.points.mid === this.points.full ? 'full' : 'mid';
    }

    /** Можно показать край: окно закрыто и не едет вниз после закрытия */
    get canPeek() {
        return !this.showed && !calm.matches && (this.root.hidden || this.#peeking);
    }

    /**
     * Показать снизу край закрытого окна. Окно остаётся закрытым: не в стопке, событий show и hide нет, нажатия проходят
     * сквозь него. Содержимое заполнить до вызова. Дальше — show() (едет с этого места) или unpeek().
     * @param {number} px высота края без нижнего отступа экрана
     * @param {number} ms за сколько выедет
     */
    peek(px, ms) {
        if (!this.canPeek) return;
        this.view = viewOf();
        if (this.motion !== 'y') return;

        this.#prepare();
        this.root.inert = true;
        lift(this);
        this.#measure();

        const { closed, mid } = this.points;
        if (!this.#peeking) this.y = closed;
        this.#peeking = true;
        this.#peek = Math.min(px + this.safe.bottom, closed - mid);
        this.#render();
        this.#run(glide({ from: this.y, to: closed - this.#peek, ms, ease: easeOut }), 'closed');
    }

    /** Убрать край: на миг замирает и уезжает вниз */
    async unpeek() {
        if (!this.#peeking) return;

        const ok = await this.#run(glide({ from: this.y, to: this.points.closed, ms: 300, wait: 70, ease: easeInOut }), 'closed');
        if (!ok) return;

        this.#peek = 0;
        this.#peeking = false;
        this.root.inert = false;
        this.root.hidden = true;
    }

    /** Настройки и вид на момент показа */
    #prepare() {
        this.cfg = sheetConfig();
        this.view = viewOf();
        this.root.dataset.view = this.view;
        this.root.classList.toggle('-ts-touch', isTouch());
        this.root.classList.toggle('-ts-lite', this.cfg.lite);
        this.root.dataset.fx = [...this.cfg.fx].join(' ');

        this.desk = this.opts.desk || this.cfg.desk;
        this.root.dataset.desk = this.desk;
        this.root.hidden = false;
    }

    async show(pop = "Проверка не прошла!") {
        if (!this.verification()) {
            new Popup("win", pop);
            return false;
        }

        if (this.showed) return true;
        this.showed = true;
        this.#prepare();

        // Край уже выглядывает: окно едет дальше с этого места
        if (this.#peeking) {
            this.#stop();
            this.#peeking = false;
            this.root.inert = false;
        }

        // Пока заполняется содержимое (onshow), окно за нижним краем
        if (this.state === 'closed' && !this.#peek) {
            this.y = this.root.clientHeight;
            this.#render();
        }

        push(this);
        this.#unwatch = watchView(view => this.#onView(view));

        if (this.opts.size === 'fit') {
            this.#ro = new ResizeObserver(() => this.#relayout(true));
            this.#ro.observe(this.panel);
        }

        await this.#trigger('show');
        if (!this.showed) return false;

        this.#measure();
        if (this.state === 'closed' && !this.#peek) {
            this.y = this.points.closed;
            this.#render();
        }

        const ok = await this.snapTo(this.openState);
        if (ok && this.showed) await this.#trigger('animshow');
        return ok;
    }

    /**
     * @param {number} [v] скорость броска, px/мс
     */
    async hide(v = 0) {
        if (!this.showed) return true;
        this.showed = false;

        this.#unwatch?.();
        this.#unwatch = null;
        this.#ro?.disconnect();
        this.#ro = null;

        remove(this);
        await this.#trigger('hide');

        const ok = await this.#animate('closed', v);
        // Окно открыли снова, пока оно закрывалось
        if (!ok || this.showed) return false;

        this.#settle('closed');
        this.#peek = 0;
        this.root.hidden = true;
        this.anchor = null;
        await this.#trigger('animhide');
        return true;
    }

    /**
     * Перевести окно в положение.
     * @param {TSheetState} name
     * @param {number} [v] начальная скорость, px/мс
     * @returns {Promise<boolean>} false — анимацию прервали
     */
    async snapTo(name, v = 0) {
        if (name === 'closed') return this.hide(v);
        if (!this.showed) return false;
        if (name === 'mid' && this.openState === 'full') name = 'full';

        const ok = await this.#animate(name, v);
        if (ok) this.#settle(name);
        return ok;
    }

    /**
     * Отпустили окно: ближайшее положение с учётом броска.
     * @param {number} [v] скорость, px/мс (вниз — плюс)
     */
    fling(v = 0) {
        const pts = { mid: this.points.mid, full: this.points.full };
        if (this.opts.closable && this.cfg.swipe) pts.closed = this.points.closed;
        return this.snapTo(/** @type {TSheetState} */(nearest(this.y, v, pts)), v);
    }

    /**
     * Поставить окно в точку без анимации (жесты). Рисуется в следующем кадре.
     * @param {number} y
     */
    setY(y) {
        this.#stop();
        this.y = y;
        this.v = 0;

        if (this.#dirty) return;
        this.#dirty = true;
        requestAnimationFrame(() => {
            this.#dirty = false;
            this.#render();
        });
    }

    /**
     * Пересчитать положения, когда размер поменялся не от resize окна браузера
     * (клавиатура, высота корня).
     * @param {boolean} [smooth] доехать анимацией, а не прыжком
     */
    refresh(smooth = false) {
        this.#relayout(smooth);
    }

    /**
     * Сменить экран окна. Видны элементы с data-ts-screen этого экрана, остальные с data-ts-screen скрыты;
     * шапка и панель окна — видимые .ts-head и .ts-dock. Прокрутка содержимого запоминается для каждого экрана.
     * @param {string} name
     * @param {boolean} [back] возврат: экран въезжает слева
     */
    setScreen(name, back = false) {
        const prev = this.screen;
        if (!name || name === prev) return;

        if (this.body) this.#scroll[prev] = this.body.scrollTop;
        const shown = this.#showScreen(name);
        if (this.body) this.body.scrollTop = this.#scroll[name] || 0;

        if (this.showed && !calm.matches) {
            const dx = back ? -24 : 24;
            for (const el of shown) {
                el.animate({ opacity: [0, 1], transform: [`translate3d(${dx}px, 0, 0)`, 'none'] },
                    { duration: 260, easing: 'ease' });
            }
        }

        this.#emit('screen', name, prev);
        if (this.showed) this.#relayout(false);
    }

    /** @returns {HTMLElement[]} элементы, которые стали видны */
    #showScreen(name) {
        this.screen = name;
        this.root.dataset.screen = name;

        const shown = [];
        for (const el of /** @type {NodeListOf<HTMLElement>} */ (this.panel.querySelectorAll('[data-ts-screen]'))) {
            const on = el.dataset.tsScreen === name;
            if (on && el.hidden) shown.push(el);
            el.hidden = !on;
        }

        const pick = (sel) => /** @type {HTMLElement | null} */ (
            this.panel.querySelector(`:scope > ${sel}:not([hidden])`) || this.panel.querySelector(`${sel}:not([hidden])`));
        this.head = pick('.ts-head');
        this.dock = pick('.ts-dock');
        return shown;
    }

    /** Esc или нажатие мимо: закрыть, а если нельзя — вздрогнуть */
    dismiss() {
        if (this.opts.closable) return this.hide();
        return this.nudge();
    }

    /** Окно вздрагивает вниз и возвращается */
    nudge() {
        if (!this.showed || this.#anim) return Promise.resolve(false);
        return this.#animate(this.state === 'closed' ? this.openState : this.state, 0.6);
    }

    /**
     * @param {string} event init, show, hide, animshow, animhide, snap, move, view
     * @param {Function} fn
     * @param {string | null} [id]
     */
    on(event, fn, id = null) {
        this.#cb[event]?.push({ id, fn, once: false });
    }

    once(event, fn, id = null) {
        this.#cb[event]?.push({ id, fn, once: true });
    }

    off(event, id) {
        if (this.#cb[event]) this.#cb[event] = this.#cb[event].filter(cb => cb.id !== id);
    }

    async destroy() {
        if (this.showed) await this.hide();

        this.#stop();
        this.#cb = Object.fromEntries(EVENTS.map(e => [e, []]));
        this.module?.destroy();
        this.root.remove();

        this.module = null;
        this.verification = null;
    }

    /** Подписчики событий по очереди, с ожиданием (как у TWindow) */
    async #trigger(event, ...args) {
        const list = this.#cb[event];
        if (!list?.length) return;

        this.#cb[event] = list.filter(cb => !cb.once);
        for (const cb of list) await cb.fn(...args);
    }

    /** Без ожидания: для событий каждого кадра */
    #emit(event, ...args) {
        const list = this.#cb[event];
        if (!list?.length) return;

        this.#cb[event] = list.filter(cb => !cb.once);
        for (const cb of list) cb.fn(...args);
    }

    /** Высота экрана, отступы и положения */
    /** Высота окна, при которой видно всё по этот элемент и нижнюю панель @param {Element} el */
    #heightTo(el) {
        // В начальном положении полоска целая, а отступа под строку состояния нет
        if (this.#grab) put(this.#grab, '--ts-p', '0');
        const pad = parseFloat(this.panel.style.paddingTop) || 0;
        const h = el.getBoundingClientRect().bottom - this.panel.getBoundingClientRect().top - pad;
        return Math.round(h + (this.body?.scrollTop ?? 0) + (this.dock?.offsetHeight ?? 0));
    }

    #measure() {
        const H = this.root.clientHeight || window.innerHeight;
        this.H = H;
        this.safe = safeArea();

        // До расчёта высоты: от этих отступов зависит высота нижней панели
        const { root } = this;
        put(root, '--ts-safe-top', `${this.safe.top}px`);
        put(root, '--ts-safe-bottom', `${this.safe.bottom}px`);
        put(root, '--ts-safe-left', `${this.safe.left}px`);
        put(root, '--ts-safe-right', `${this.safe.right}px`);

        const full = this.view === 'phone' && this.cfg.top === 'under' ? this.safe.top : 0;
        let mid = full;

        if (this.opts.size === 'fit') {
            const h = this.panel.offsetHeight;
            // Боком короткое окно — по центру экрана
            mid = this.view === 'land' ? Math.max(0, Math.round((H - h) / 2)) : Math.max(full, H - h);
        } else if (this.view === 'phone' && this.opts.start) {
            const start = this.opts.start();
            mid = Math.max(full, H - (typeof start === 'number' ? Math.round(start) : this.#heightTo(start)));
        } else if (this.view === 'phone' && this.cfg.start !== 'full') {
            mid = this.cfg.start === 'half' ? Math.round(H / 2) : 120;
            mid = clamp(mid, full, Math.round(H / 2));
        }

        const fit = this.opts.size === 'fit';
        this.top = full;
        this.points = { closed: H, mid, full: fit ? mid : full };

        put(root, '--ts-full', `${full}px`);
        put(root, '--ts-dock-h', `${this.dock && this.opts.size === 'tall' ? this.dock.offsetHeight : 0}px`);
        // В среднем положении низ окна за экраном: на столько же больше отступ снизу у содержимого
        put(root, '--ts-low', `${this.motion === 'y' ? mid - full : 0}px`);
    }

    /**
     * Один раз в кадр: сдвиг окна и переменные для стилей. Переменные — на тех элементах, которым нужны:
     * с корня их наследует всё содержимое, и браузер пересчитывал бы его стили в каждом кадре
     */
    #render() {
        const { closed, mid, full } = this.points;
        const y = this.y;

        let o = closed > mid ? clamp((closed - y) / (closed - mid), 0, 1) : 1;
        // Край низкий, а затемнение уже заметное; дальше оно растёт до полного вместе с окном
        const edge = this.#peek;
        if (edge && closed - mid > edge) {
            const h = closed - y;
            o = h <= edge
                ? clamp(PEEK_DIM * h / edge, 0, 1)
                : clamp(PEEK_DIM + (1 - PEEK_DIM) * (h - edge) / (closed - mid - edge), 0, 1);
        }
        const p = mid > full ? clamp((mid - y) / (mid - full), 0, 1) : o;
        // Панель снизу стоит у нижнего края экрана, а при закрытии едет вместе с окном
        const dock = this.opts.size === 'fit' ? 0 : -(clamp(y, full, mid) - full);

        this.panel.style.transform = this.motion === 'y' ? `translate3d(0, ${y}px, 0)` : '';

        if (this.scrim) put(this.scrim, '--ts-o', o.toFixed(4));
        if (this.motion === 'fade') put(this.root, '--ts-o', o.toFixed(4));
        if (this.#grab) put(this.#grab, '--ts-p', p.toFixed(4));
        for (const el of this.#docked) put(el, '--ts-dock', `${dock}px`);
        // Окно вытянули выше верхнего положения: под ним открылся бы низ экрана
        put(this.root, '--ts-over', `${this.motion === 'y' ? Math.max(0, full - y) : 0}px`);

        this.#emit('move', { y, o, p, v: this.v });
    }

    /**
     * @param {TSheetState} name
     * @param {number} v
     * @returns {Promise<boolean>}
     */
    #animate(name, v = 0) {
        const to = this.points[name];

        if (Math.abs(this.y - to) < 0.5 && Math.abs(v) < 0.02) {
            this.#stop();
            this.y = to;
            this.v = 0;
            this.#render();
            return Promise.resolve(true);
        }

        return this.#run(spring({ from: this.y, to, v, w: this.cfg.w }), name);
    }

    /**
     * @param {(t: number) => { y: number, v: number, done: boolean }} f
     * @param {TSheetState} name куда едет
     * @returns {Promise<boolean>} false — анимацию прервали
     */
    #run(f, name) {
        this.#stop();

        return new Promise(resolve => {
            const anim = { f, t0: null, name, resolve };
            this.#anim = anim;

            const tick = (now) => {
                if (this.#anim !== anim) return;
                if (anim.t0 === null) anim.t0 = now;

                const s = anim.f(now - anim.t0);
                this.y = s.y;
                this.v = s.v;
                this.#render();

                if (s.done) {
                    this.#anim = null;
                    resolve(true);
                    return;
                }

                this.#raf = requestAnimationFrame(tick);
            };

            this.#raf = requestAnimationFrame(tick);
        });
    }

    /** Остановить анимацию; её промис вернёт false */
    #stop() {
        const a = this.#anim;
        if (!a) return;

        cancelAnimationFrame(this.#raf);
        this.#anim = null;
        a.resolve(false);
    }

    /** @param {TSheetState} name */
    #settle(name) {
        if (name !== 'closed') this.#peek = 0;
        if (this.state === name) return;
        this.state = name;
        this.root.dataset.state = name;
        this.#emit('snap', name);
    }

    /** @param {import('./sheet.view.js').TSheetView} view */
    #onView(view) {
        const prev = this.view;
        this.view = view;
        this.root.dataset.view = view;
        this.root.classList.toggle('-ts-touch', isTouch());
        this.#relayout(false);
        if (prev !== view) this.#emit('view', view, prev);
    }

    /**
     * Размеры поменялись: пересчитать положения и поставить окно туда же.
     * @param {boolean} smooth доехать анимацией, а не прыжком
     */
    #relayout(smooth) {
        this.#measure();
        if (this.dragging) return;

        const a = this.#anim;
        if (a) {
            a.f = spring({ from: this.y, to: this.points[a.name], v: this.v, w: this.cfg.w });
            a.t0 = null;
            return;
        }

        if (!this.showed) return;

        /** @type {TSheetState} */
        let name = this.state === 'closed' ? this.openState : this.state;
        if (name === 'mid' && this.openState === 'full') name = 'full';

        if (smooth) {
            this.snapTo(name);
            return;
        }

        this.y = this.points[name];
        this.v = 0;
        this.#render();
        this.#settle(name);
    }
}
