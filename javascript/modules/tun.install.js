import { Island } from "./tun.island.js";
import { detect, scenario } from "./install/install.detect.js";
import { markup, ICONS, NAMES, BARS, TABS } from "./install/install.view.js";
import { soon } from "./install/install.sketch.js";

const KEY = 'application_installed';
const STYLE = '/style/css/pop.install.css';

const DAY = 864e5;
const PAUSE = {
    SHOWN: 3 * DAY,  // Плашку показали
    LATER: 14 * DAY  // «Позже»
};
/** Задержка плашки после загрузки страницы */
const DELAY = 2500;

/** Камера предпросмотра по вкладкам: масштаб и точка телефона (390 × 844), которая встаёт в центр */
const CAM = [
    { s: 1.5, x: 152.75, y: 330 },
    { s: .84, x: 195, y: 152 },
    { s: 2.2, x: 152.75, y: 336 }
];

const DEFAULT = { icon: 'classic', bar: 'solid', name: NAMES[0] };

/** Строка, которую можно выбрать (у варианта нет пометки `soon`) */
const usable = (bar) => BARS.ios.some((b) => b.id === bar && !b.soon);

/**
 * @typedef {Object} InstallConfig
 * @property {string} icon
 * @property {'solid' | 'clear' | 'hide'} bar
 * @property {string} name
 */

/** @typedef {'safari' | 'tg' | 'inapp'} InstallEnv */

function load() {
    try {
        return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch {
        return {};
    }
}

function save(patch) {
    localStorage.setItem(KEY, JSON.stringify({ installed: false, date: '', ...load(), ...patch }));
}

/**
 * Код выбора для адреса запуска: `иконка.строка.номер подписи`
 * @param {InstallConfig} cfg
 */
export const encode = (cfg) => [cfg.icon, cfg.bar, NAMES.indexOf(cfg.name)].join('.');

/**
 * @param {string | null} code
 * @returns {InstallConfig | null}
 */
export function decode(code) {
    const [icon, bar, n] = String(code || '').split('.');
    const ok = ICONS.some((i) => i.id === icon)
        && ['solid', 'clear', 'hide'].includes(bar)
        && NAMES[n] !== undefined;
    return ok ? { icon, bar, name: NAMES[n] } : null;
}

function styleReady(href) {
    let link = document.querySelector(`link[href="${href}"]`);
    if (!link) {
        link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href });
        document.head.append(link);
    } else if (link.sheet) {
        return Promise.resolve();
    }

    return new Promise((resolve) => {
        link.addEventListener('load', resolve, { once: true });
        link.addEventListener('error', resolve, { once: true });
    });
}

function meta(name, content) {
    let el = document.querySelector(`meta[name="${name}"]`);
    if (!el) {
        el = Object.assign(document.createElement('meta'), { name });
        document.head.append(el);
    }
    el.content = content;
}

async function copyText(text) {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch {
        const area = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
        area.style.cssText = 'position:fixed;opacity:0;';
        document.body.append(area);
        area.select();
        const done = document.execCommand('copy');
        area.remove();
        return done;
    }
}

/**
 * Предложение поставить Tunime на экран «Домой»: плашка, окно настройки и подсказка по шагам
 */
export const Install = new class {
    /** @type {HTMLElement | null} */
    #root = null;
    /** @type {Promise<void> | null} */
    #mounting = null;
    /** @type {HTMLElement | null} */
    #returnFocus = null;
    #boilTimer = 0;

    /** @type {InstallConfig} */
    #cfg = { ...DEFAULT };
    /** peek — смотрят вариант строки «скоро»: в предпросмотре он, в выборе — прежний */
    #st = { /** @type {InstallEnv} */ env: 'safari', screen: 'off', tab: 0, peek: false };

    /**
     * Кнопка в шапке — всегда, если устройство подходит. Плашка — если предложение не выключено и не отложено.
     * `?install=safari|tg|inapp` открывает окно сразу, `?install=offer` — плашку;
     * вместе с `?pwa=код` окно открывается на шагах установки с этим выбором.
     */
    offer() {
        const params = new URLSearchParams(location.search);
        const forced = params.get('install');

        if (forced) {
            const env = ['safari', 'tg', 'inapp'].includes(forced) ? forced : 'safari';
            this.#headerButton(env);
            if (forced === 'offer') return this.#invite(env);
            const cfg = decode(params.get('pwa'));
            return this.open(env, cfg ? 'guide' : 'setup', cfg);
        }

        const device = detect();
        const match = scenario(device);
        if (!match || device.display !== 'browser') return;

        // Кнопка в шапке — всегда; плашка — по правилам показа
        this.#headerButton(match.env);

        const { offer = {} } = load();
        if (offer.never || Date.now() < (offer.next || 0)) return;
        setTimeout(() => this.#invite(match.env, true), DELAY);
    }

    /**
     * Кнопка в шапке рядом с поиском и уведомлениями: стандартная иконка Tunime с «+», пульсирует.
     * Открывает окно настройки
     * @param {InstallEnv} env
     */
    async #headerButton(env) {
        const panel = document.querySelector('header .quick-panel');
        if (!panel || panel.querySelector('.ti-hb')) return;
        await styleReady(STYLE);

        const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'ti-hb' });
        btn.setAttribute('aria-label', 'Установить Tunime');
        btn.style.backgroundImage = `url(${ICONS[0].src})`;
        btn.addEventListener('click', () => this.open(env));
        panel.append(btn);
    }

    /**
     * @param {InstallEnv} [env]
     * @param {'setup' | 'guide'} [screen]
     * @param {InstallConfig | null} [cfg]
     */
    async open(env = 'safari', screen = 'setup', cfg = null) {
        await this.#mount();

        this.#cfg = { ...DEFAULT, ...decode(load().draft), ...cfg };
        this.#returnFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        this.#st = { env, screen: this.#st.screen, tab: 0, peek: false };
        if (!usable(this.#cfg.bar)) this.#cfg.bar = DEFAULT.bar;

        if (screen === 'guide' && !this.#prepare()) return;
        this.#root.offsetWidth;
        this.#go({ screen });
    }

    close() {
        if (!this.#root || this.#st.screen === 'off') return;
        // В Safari после закрытия перезагрузка не должна снова открывать шаги; во встроенном браузере ссылка
        // с ?install= ещё нужна для «Открыть в Safari»
        if (this.#st.env === 'safari') this.#dropParams('install');
        this.#go({ screen: 'off' });
        this.#returnFocus?.focus?.({ preventScroll: true });
    }

    /** Убирает параметры из адреса без перезагрузки */
    #dropParams(...keys) {
        const url = new URL(location.href);
        if (!keys.some((k) => url.searchParams.has(k))) return;
        keys.forEach((k) => url.searchParams.delete(k));
        history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }

    /** @param {InstallEnv} env */
    #invite(env, counted = false) {
        Island.show({
            tone: 'ask',
            image: ICONS[0].src,
            title: 'Поставить Tunime',
            info: 'PWA Приложение',
            actions: [
                { label: 'Установить', icon: 'add', hint: 'Иконка, строка, подпись', run: () => this.open(env) },
                { label: 'Позже', icon: 'clock', hint: 'Напомнить через две недели', quiet: true, run: () => this.#pause(PAUSE.LATER) },
                { label: 'Не предлагать', icon: 'x', hint: 'Уже стоит или не нужно', quiet: true, run: () => save({ offer: { never: true } }) }
            ]
        });
        if (counted) this.#pause(PAUSE.SHOWN);
    }

    #pause(ms) {
        save({ offer: { next: Date.now() + ms } });
    }

    #mount() {
        return this.#mounting ??= (async () => {
            await styleReady(STYLE);

            const root = document.createElement('div');
            root.className = 'tun-install';
            root.dataset.screen = 'off';
            root.innerHTML = markup;
            document.body.append(root);

            root.addEventListener('click', (e) => this.#onClick(e));
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') this.close();
            });
            addEventListener('resize', () => {
                this.#camera();
                this.#sketch();
            });

            this.#root = root;
        })();
    }

    /**
     * Подставляет выбор в страницу перед «На экран „Домой“» в Safari или в ссылку для Safari.
     * Подпись, иконку и адрес запуска Safari берёт из манифеста, прочитанного при загрузке страницы,
     * поэтому при новом выборе страница перезагружается с `?pwa=код` (манифест строит скрипт в `<head>`).
     * @returns {boolean} false — страница уходит на перезагрузку
     */
    #prepare() {
        const code = encode(this.#cfg);
        const url = `/?install=safari&pwa=${code}`;
        save({ draft: code });

        if (this.#st.env !== 'safari') {
            history.replaceState(history.state, '', url);
            return true;
        }

        if (new URLSearchParams(location.search).get('pwa') !== code) {
            location.replace(url);
            return false;
        }

        const { icon, bar, name } = this.#cfg;
        document.querySelectorAll('link[rel="apple-touch-icon"]').forEach((l) => l.remove());
        const touch = Object.assign(document.createElement('link'), { rel: 'apple-touch-icon', href: ICONS.find((i) => i.id === icon).src });
        touch.setAttribute('sizes', '180x180');
        document.head.append(touch);

        meta('apple-mobile-web-app-capable', 'yes');
        meta('apple-mobile-web-app-title', name);
        meta('apple-mobile-web-app-status-bar-style', bar === 'clear' ? 'black-translucent' : 'black');
        return true;
    }

    #go(patch) {
        Object.assign(this.#st, patch);
        const lock = this.#st.screen === 'setup';
        document.documentElement.classList.toggle('ti-lock', lock);
        this.#render();
        this.#boil(lock);
        if (lock) {
            this.#sketch();
            this.#root.querySelector('.ti-sheet').focus({ preventScroll: true });
        }
    }

    /** Рисунок «скоро» на варианте строки */
    #sketch() {
        const opt = this.#root?.querySelector('.ti-opt.-soon');
        if (opt) soon(opt.querySelector('.ti-sk'), opt.querySelector('small'));
    }

    /** Подёргивание линий, пока открыто окно настройки: кадры 0–2 раз в 140 мс */
    #boil(on) {
        clearInterval(this.#boilTimer);
        this.#root.dataset.boil = '0';
        if (on && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
            this.#boilTimer = setInterval(() => {
                this.#root.dataset.boil = String((+this.#root.dataset.boil + 1) % 3);
            }, 140);
        }
    }

    #onClick(e) {
        const btn = e.target.closest('[data-act]');
        if (!btn) return;
        const v = btn.dataset.v;

        switch (btn.dataset.act) {
            case 'scrim':
            case 'close':
                return this.close();
            case 'setup':
                return this.#go({ screen: 'setup' });
            case 'tab':
                return this.#go({ tab: +v, peek: false });
            case 'icon':
                if (v !== this.#cfg.icon) this.#fadeIcon();
                this.#cfg.icon = v;
                return this.#render();
            case 'bar':
                this.#st.peek = !usable(v);
                if (!this.#st.peek) this.#cfg.bar = v;
                return this.#render();
            case 'name':
                this.#cfg.name = v;
                return this.#render();
            case 'install':
                if (this.#st.tab < TABS.length - 1) return this.#go({ tab: this.#st.tab + 1, peek: false });
                if (this.#prepare()) this.#go({ screen: 'guide' });
                return;
            case 'done':
                save({ offer: { never: true } });
                this.#dropParams('install', 'pwa');
                return this.close();
            case 'copy':
                return copyText(location.href).then((ok) => {
                    btn.dataset.flash = '1';
                    btn.textContent = ok ? 'Ссылка скопирована' : 'Не получилось скопировать';
                    setTimeout(() => {
                        delete btn.dataset.flash;
                        this.#render();
                    }, 1600);
                });
        }
    }

    /** Прежняя иконка растворяется поверх новой */
    #fadeIcon() {
        const tile = this.#root.querySelector('.ti-me .ti-tile');
        tile.querySelector('.ti-old')?.remove();
        const old = document.createElement('div');
        old.className = 'ti-old';
        old.style.backgroundImage = `url(${ICONS.find((i) => i.id === this.#cfg.icon).src})`;
        old.addEventListener('animationend', () => old.remove());
        tile.append(old);
    }

    #camera() {
        if (!this.#root) return;
        const stage = this.#root.querySelector('.ti-stage');
        const c = CAM[this.#st.tab];
        const x = stage.clientWidth / 2 - c.x * c.s;
        const y = stage.clientHeight / 2 - c.y * c.s;
        this.#root.querySelector('.ti-dev').style.transform = `translate(${x}px, ${y}px) scale(${c.s})`;
    }

    #render() {
        const el = this.#root;
        const { env, screen, tab } = this.#st;
        const cfg = this.#cfg;
        const icon = ICONS.find((i) => i.id === cfg.icon) ?? ICONS[0];
        const safari = env === 'safari';

        if (!usable(cfg.bar)) cfg.bar = DEFAULT.bar;

        const set = (node, k, v) => { if (node.dataset[k] !== String(v)) node.dataset[k] = v; };
        const bind = (k, html) => el.querySelectorAll(`[data-bind="${k}"]`).forEach((n) => {
            if (n.innerHTML !== html) n.innerHTML = html;
        });

        set(el, 'screen', screen);
        set(el, 'env', env);
        const bar = this.#st.peek ? 'clear' : cfg.bar;
        set(el, 'bar', bar);
        el.style.setProperty('--ti-icon', `url(${icon.src})`);
        el.style.setProperty('--ti-tint', icon.tint);

        const dev = el.querySelector('.ti-dev');
        set(dev, 'view', tab === 1 ? 'app' : 'home');
        this.#camera();

        const tabs = el.querySelector('.ti-tabs');
        tabs.style.setProperty('--t', tab);
        tabs.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-selected', i === tab));
        el.querySelectorAll('.ti-tray > div').forEach((d, i) => {
            d.classList.toggle('on', i === tab);
            d.inert = i !== tab;
        });

        bind('name', cfg.name);
        bind('cta', tab < TABS.length - 1 ? 'Дальше' : safari ? 'На экран «Домой»' : 'Дальше в Safari');
        bind('guideSub', safari ? 'Осталось три нажатия в Safari' : env === 'tg' ? 'Из Telegram не поставить' : 'Отсюда не поставить');

        const tail = el.querySelector('.ti-cp');
        tail.dataset.act = safari ? 'done' : 'copy';
        if (!tail.dataset.flash) tail.textContent = safari ? 'Готово, Tunime на экране' : 'Скопировать ссылку';

        const pressed = { icon: cfg.icon, bar, name: cfg.name };
        for (const k in pressed) {
            el.querySelectorAll(`[data-act="${k}"]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === pressed[k]));
        }
    }
};
