// Модули окна: базовый класс и список подключённых к окну модулей.

let uid = 0;

export class Module {
    /** @type {{ el: EventTarget, type: string, ns: string | null, handler: Function, options: any }[]} */
    #listeners = [];
    /** @type {string[]} */
    #events = [];
    #sub = `module:${++uid}`;

    /**
     * @param {import('./sheet.core.js').TSheet} win
     * @param {{ enable?: boolean, id?: string }} [o]
     */
    constructor(win, { enable = true, id = null } = {}) {
        this.win = win;
        this.enable = enable;
        this.id = id;
    }

    /**
     * Подписка на событие элемента; снимается в off().
     * @param {EventTarget} el
     * @param {string} event тип, можно с пространством имён: 'pointermove.drag'
     * @param {Function} handler
     * @param {AddEventListenerOptions | boolean} [options]
     */
    addEventListener(el, event, handler, options) {
        const [type, ns = null] = event.split('.');
        el.addEventListener(type, handler, options);
        this.#listeners.push({ el, type, ns, handler, options });
    }

    /**
     * Снять подписки на события элементов.
     * @param {string} [ns] только с этим пространством имён; без него — все
     */
    removeEventListeners(ns) {
        this.#listeners = this.#listeners.filter(l => {
            if (ns !== undefined && l.ns !== ns) return true;
            l.el.removeEventListener(l.type, l.handler, l.options);
            return false;
        });
    }

    /**
     * Подписка на событие окна; снимается в off().
     * @param {string} event
     * @param {Function} fn
     */
    listen(event, fn) {
        this.win.on(event, fn, this.#sub);
        if (!this.#events.includes(event)) this.#events.push(event);
    }

    /** Включить модуль: подписаться на события */
    on() { }

    /** Выключить модуль: снять все подписки */
    off() {
        this.removeEventListeners();
        this.#events.forEach(e => this.win?.off(e, this.#sub));
        this.#events = [];
    }

    destroy() {
        this.off();
        this.win = null;
    }
}

export class ModuleManager {
    /** @param {import('./sheet.core.js').TSheet} win */
    constructor(win) {
        this.win = win;
        /** @type {Module[]} */
        this.list = [];
    }

    /**
     * @template {Module} T
     * @param {new (win: any, options: any) => T} Class
     * @param {object} [options]
     * @returns {T}
     */
    add(Class, options = {}) {
        const m = new Class(this.win, options);
        this.list.push(m);
        if (m.enable !== false) m.on();
        return m;
    }

    /** @param {string} id */
    get(id) {
        return this.list.find(m => m.id === id) || null;
    }

    /** @param {string} id */
    has(id) {
        return this.get(id) !== null;
    }

    /**
     * Включить или выключить модуль, не убирая его.
     * @param {string} id
     * @param {boolean} [on]
     */
    toggle(id, on = true) {
        const m = this.get(id);
        if (!m || m.enable === on) return;
        m.enable = on;
        if (on) m.on();
        else m.off();
    }

    /** @param {string} id */
    remove(id) {
        const i = this.list.findIndex(m => m.id === id);
        if (i === -1) return;
        this.list[i].destroy();
        this.list.splice(i, 1);
    }

    destroy() {
        this.list.forEach(m => m.destroy());
        this.list = [];
        this.win = null;
    }
}
