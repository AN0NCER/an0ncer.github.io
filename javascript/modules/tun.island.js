import { animate, createDraggable, spring } from "../library/anime.esm.min.js";
import { Template } from "./tun.template.js";

const FILES = {
    TEMPLATE: 'pop.island.tpl',
    STYLE: 'pop.island.css'
};

const TIMING = {
    TIMEOUT: 20000, // Время до скрытия по умолчанию
    SLIDE: 300,     // Выезд и уход
    SWAP: 130,      // Смена содержимого
    WIDTH: 450,     // Доводка ширины
    RETRY: 1000     // Повтор, пока показ запрещён
};

/** На сколько пикселей провести пальцем вверх, чтобы плашка ушла */
const SWIPE = 24;

/** Запас за краем экрана, пикселей */
const AWAY = 20;

const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

const ICONS = {
    bookmark: svg('<path d="M6 4h12v16l-6-4-6 4z"/>'),
    check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    gap: svg('<path d="M4 7h6M14 7h6M4 17h16M12 4v6"/>'),
    star: svg('<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z"/>'),
    repeat: svg('<path d="M4 11a7 7 0 0 1 12-4l3 3M20 13a7 7 0 0 1-12 4l-3-3M19 5v5h-5M5 19v-5h5"/>'),
    alert: svg('<path d="M12 8v5M12 16.5v.5M12 3l9.5 17h-19z"/>'),
    play: svg('<path d="M8 5.5l11 6.5-11 6.5z"/>'),
    clock: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    x: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
    minus: svg('<path d="M6 12h12"/>'),
    undo: svg('<path d="M9 6l-5 5 5 5M4 11h10a5 5 0 0 1 0 10h-3"/>'),
    add: svg('<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M12 8.5v7M8.5 12h7"/>')
};

/**
 * @typedef {Object} IslandAction
 * @property {string} label - Название в раскрытом списке
 * @property {string} [short] - Название на кнопке, если label длинный
 * @property {keyof typeof ICONS} [icon] - Иконка в раскрытом списке
 * @property {string} [hint] - Пояснение под названием
 * @property {boolean} [quiet] - Второстепенное действие
 * @property {() => (void | Promise<any>)} [run] - Пока промис не завершён, плашка ждёт
 */

/**
 * @typedef {Object} IslandConfig
 * @property {'ask' | 'ok' | 'gold' | 'warn'} [tone] - Цвет обводки и иконки
 * @property {keyof typeof ICONS} [icon]
 * @property {string} [image] - Картинка вместо иконки, например иконка приложения
 * @property {string} title - До 18 знаков
 * @property {string} info - До 24 знаков
 * @property {IslandAction[]} [actions] - Первое идёт на кнопку справа, от двух — все в раскрытый список
 * @property {number} [timeout] - Миллисекунд до скрытия, 0 — не скрывать
 * @property {() => void} [onhide] - Плашка ушла, сменилась другой или так и не показалась
 */

/** Плашка обновления сейчас на экране */
function updateShown() {
    const el = document.querySelector('.update-wrapper');
    return !!el && el.getBoundingClientRect().bottom > 0;
}

/** Ждёт загрузки подключённого файла стилей */
function styleReady(href) {
    const link = document.querySelector(`link[href="${href}"]`);
    if (!link || link.sheet) return Promise.resolve();

    return new Promise((resolve) => {
        link.addEventListener('load', resolve, { once: true });
        link.addEventListener('error', resolve, { once: true });
    });
}

/**
 * Плашка сверху экрана: строка с кнопкой главного действия,
 * по нажатию раскрывается в список остальных
 */
export const Island = new class {
    /** @type {HTMLElement | null} */
    #root = null;
    /** @type {HTMLElement | null} */
    #body = null;
    /** @type {HTMLElement | null} */
    #main = null;
    /** @type {HTMLElement | null} */
    #scrim = null;
    /** @type {HTMLElement | null} */
    #wrapper = null;
    /** @type {Promise<void> | null} */
    #mounting = null;

    /** Перетаскивание плашки */
    #drag = null;
    /** Анимация выезда или ухода */
    #slide = null;

    /** @type {IslandConfig | null} */
    #pending = null;
    /** @type {IslandConfig | null} Плашка на экране */
    #current = null;
    /** Номер последнего запроса на показ */
    #serial = 0;
    /** Причины, по которым показ запрещён */
    #blocks = new Set();

    #ring = { total: 0, left: 0, at: 0 };
    #hover = false;
    #busy = false;
    /** Плашку тянули: нажатие после этого не считается */
    #dragged = false;
    #raf = 0;
    #timers = { swap: 0, width: 0, retry: 0 };

    constructor() {
        document.addEventListener('fullscreenchange', () => this.#flush());
        document.addEventListener('visibilitychange', () => this.#flush());
    }

    get #open() {
        return this.#root?.dataset.open === 'true';
    }

    /**
     * Показывает плашку. Если она уже на экране — заменяет содержимое.
     * В полноэкранном режиме, в скрытой вкладке и при плашке обновления
     * показ откладывается; ждёт только последняя плашка
     * @param {IslandConfig} cfg
     */
    show(cfg) {
        const skipped = this.#pending;

        this.#serial++;
        this.#pending = cfg;
        if (skipped !== cfg) skipped?.onhide?.();
        this.#flush();
    }

    /**
     * Плашка на экране или ждёт показа
     * @param {IslandConfig} cfg
     */
    shows(cfg) {
        return this.#pending === cfg || this.#current === cfg;
    }

    /**
     * Скрывает плашку
     * @param {IslandConfig} [cfg] - только если на экране или в ожидании именно она
     */
    hide(cfg) {
        if (cfg && this.#pending === cfg) {
            this.#pending = null;
            clearTimeout(this.#timers.retry);
            cfg.onhide?.();
            return;
        }

        if (cfg && this.#current !== cfg) return;

        const gone = this.#current;
        this.#current = null;
        gone?.onhide?.();
        cancelAnimationFrame(this.#raf);
        this.#ring.total = 0;

        const root = this.#root;
        if (!root || root.hidden) return;

        this.#scrim.classList.remove('-show');

        this.#move(false, () => {
            root.hidden = true;
            root.classList.remove('-busy');
            root.dataset.open = 'false';
        });
    }

    /**
     * Выезд сверху или уход вверх
     * @param {boolean} show
     * @param {() => void} [onComplete]
     */
    #move(show, onComplete) {
        const wrapper = this.#wrapper;
        const away = -(wrapper.offsetTop + wrapper.offsetHeight + AWAY);
        const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : TIMING.SLIDE;

        this.#slide?.cancel();
        this.#slide = animate(wrapper, {
            y: show ? [away, 0] : away,
            duration,
            onComplete
        });
    }

    /**
     * Запрещает или разрешает показ по причине key
     * @param {string} key
     * @param {boolean} on
     */
    block(key, on) {
        if (on) return void this.#blocks.add(key);

        this.#blocks.delete(key);
        this.#flush();
    }

    #blocked() {
        return this.#blocks.size > 0
            || !!document.fullscreenElement
            || document.visibilityState !== 'visible'
            || updateShown();
    }

    async #flush() {
        if (!this.#pending) return;

        clearTimeout(this.#timers.retry);

        if (this.#blocked()) {
            this.#timers.retry = setTimeout(() => this.#flush(), TIMING.RETRY);
            return;
        }

        await this.#mount();

        if (!this.#root || !this.#pending) return;
        if (this.#blocked()) return this.#flush();

        const cfg = this.#pending;
        this.#pending = null;
        this.#render(cfg);
    }

    #mount() {
        return this.#mounting ??= (async () => {
            const template = await Template(FILES.TEMPLATE);
            template.css(FILES.STYLE);
            await styleReady(`/style/css/${FILES.STYLE}`);

            document.body.insertAdjacentHTML('beforeend', template.text());

            const root = document.querySelector('.tun-island');
            if (!root) return;

            this.#root = root;
            this.#body = root.querySelector('.island-body');
            this.#main = root.querySelector('.island-main');
            this.#scrim = document.querySelector('.island-scrim');
            this.#wrapper = document.querySelector('.island-wrapper');

            const close = root.querySelector('.island-close');
            close.innerHTML = ICONS.x;

            this.#main.addEventListener('click', () => {
                if (!this.#dragged) this.#setOpen(!this.#open);
            });
            close.addEventListener('click', () => this.#setOpen(false));
            this.#scrim.addEventListener('click', () => this.#setOpen(false));

            root.addEventListener('pointerenter', () => { this.#hover = true; });
            root.addEventListener('pointerleave', () => { this.#hover = false; });
            root.addEventListener('pointerdown', () => { this.#dragged = false; }, true);
            this.#swipe(root);
        })();
    }

    /**
     * Свайп вверх считается по пальцу, а не по сдвигу плашки: она идёт за пальцем с сильным сопротивлением
     * и стоит у края экрана. Касание, прерванное системой у края, тоже считается
     * @param {HTMLElement} root
     */
    #swipe(root) {
        let from = null;
        let at = 0;
        root.addEventListener('pointerdown', (e) => { from = at = e.clientY; }, true);
        addEventListener('pointermove', (e) => { if (from !== null) at = e.clientY; }, { passive: true });
        const end = () => {
            if (from === null) return;
            const up = from - at;
            from = null;
            if (up >= SWIPE && !root.hidden) this.hide();
        };
        addEventListener('pointerup', end);
        addEventListener('pointercancel', end);
    }

    /** Плашку можно тянуть, вверх — уходит */
    #draggable() {
        this.#drag ??= createDraggable(this.#root, {
            container: [0, 0, 0, 0],
            containerFriction: 0.95,
            scrollThreshold: 0,
            releaseStiffness: 200,
            releaseEase: spring({
                stiffness: 300,
                damping: 15,
                mass: 0.8,
            }),
            onDrag: () => {
                this.#dragged = true;
            }
        });
    }

    /** @param {IslandConfig} cfg */
    #render(cfg) {
        const root = this.#root;
        const timeout = cfg.timeout ?? TIMING.TIMEOUT;

        const before = this.#current;
        this.#current = cfg;
        if (before !== cfg) before?.onhide?.();

        const apply = () => {
            this.#fill(cfg);
            root.dataset.open = 'false';
            root.classList.remove('-busy');
            this.#main.setAttribute('aria-expanded', 'false');
            this.#scrim.classList.remove('-show');
        };

        this.#busy = false;

        if (root.hidden) {
            clearTimeout(this.#timers.swap);
            this.#body.classList.remove('-swap');
            root.style.width = '';
            apply();
            root.hidden = false;
            this.#draggable();
            this.#move(true);
        } else {
            // Плашка могла уже уходить
            this.#slide?.cancel();
            this.#slide = animate(this.#wrapper, { y: 0, duration: TIMING.SLIDE });
            this.#morph(apply, true);
        }

        cancelAnimationFrame(this.#raf);
        this.#ring = { total: timeout, left: timeout, at: performance.now() };
        root.style.setProperty('--left', '100%');
        if (timeout) this.#raf = requestAnimationFrame((now) => this.#tick(now));
    }

    /** @param {IslandConfig} cfg */
    #fill(cfg) {
        const root = this.#root;
        const q = (selector) => root.querySelector(selector);
        const { tone = 'ask', icon, image, title, info, actions = [] } = cfg;
        const many = actions.length > 1;

        root.dataset.tone = tone;
        root.dataset.more = String(many);
        const slot = q('.island-icon');
        slot.classList.toggle('-image', !!image);
        slot.style.backgroundImage = image ? `url("${image}")` : '';
        slot.innerHTML = image ? '' : ICONS[icon] ?? '';
        q('.island-text b').textContent = title;
        q('.island-text small').textContent = info;
        q('.island-quick').hidden = actions.length === 0;

        const btn = q('.island-btn');
        if (actions[0]) {
            btn.textContent = actions[0].short ?? actions[0].label;
            btn.classList.toggle('-quiet', !!actions[0].quiet);
            btn.onclick = () => this.#act(actions[0]);
        }

        const list = q('.island-list');
        list.replaceChildren();
        if (!many) return;

        actions.forEach((action, i) => {
            const opt = document.createElement('button');
            opt.type = 'button';
            opt.className = `island-opt${i === 0 ? ' -main' : ''}${action.quiet ? ' -quiet' : ''}`;
            opt.innerHTML = `<span class="island-opt-icon">${ICONS[action.icon] ?? ICONS.check}</span><span class="island-opt-text"><b></b><small></small></span>`;
            opt.querySelector('b').textContent = action.label;
            opt.querySelector('small').textContent = action.hint ?? '';
            opt.onclick = () => this.#act(action);
            list.appendChild(opt);
        });
    }

    /**
     * Выполняет действие. Плашка уходит, если действие не показало новую
     * @param {IslandAction} action
     */
    async #act(action) {
        if (this.#dragged || this.#busy) return;

        const serial = this.#serial;
        const result = action.run?.();

        if (result instanceof Promise) {
            this.#busy = true;
            this.#root.classList.add('-busy');
            await result.catch((err) => console.error('[island]: action error', err));
        }

        if (serial !== this.#serial) return;

        this.#busy = false;
        this.hide();
    }

    #setOpen(open) {
        const root = this.#root;
        if (root.dataset.more !== 'true' || this.#open === open || this.#busy) return;

        this.#morph(() => {
            root.dataset.open = String(open);
            this.#main.setAttribute('aria-expanded', String(open));
            this.#scrim.classList.toggle('-show', open);
        }, false);
    }

    /**
     * Меняет содержимое и плавно доводит ширину до новой
     * @param {() => void} mutate
     * @param {boolean} swap - Спрятать строку на время замены
     */
    #morph(mutate, swap) {
        const root = this.#root;
        const from = root.offsetWidth;

        const apply = () => {
            mutate();
            root.style.width = '';
            const to = root.offsetWidth;
            root.style.width = `${from}px`;
            root.offsetWidth;
            root.style.width = `${to}px`;
            this.#body.classList.remove('-swap');

            clearTimeout(this.#timers.width);
            this.#timers.width = setTimeout(() => { root.style.width = ''; }, TIMING.WIDTH);
        };

        clearTimeout(this.#timers.swap);
        if (!swap) return apply();

        this.#body.classList.add('-swap');
        this.#timers.swap = setTimeout(apply, TIMING.SWAP);
    }

    #tick(now) {
        const ring = this.#ring;
        if (!ring.total) return;

        // Плашка обновления занимает то же место
        if (updateShown()) return this.hide();

        const paused = this.#hover || this.#open || this.#busy || this.#blocked();
        if (!paused) ring.left -= now - ring.at;
        ring.at = now;

        this.#root.style.setProperty('--left', `${Math.max(0, ring.left / ring.total * 100)}%`);

        if (ring.left <= 0) return this.hide();
        this.#raf = requestAnimationFrame((time) => this.#tick(time));
    }
}();
