// Landscape — телефон боком. Длинное окно во весь экран, вид задаёт опция land (data-land корня):
// full — шапка строкой, содержимое в две колонки (.ts-cols); aside — шапка колонкой слева,
// содержимое справа; side / video — панель справа, страница видна.
// В full и aside нижняя панель переезжает в шапку (значками), в остальных случаях остаётся внизу.

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";

/** Эти панели остаются внизу: над клавиатурой и итог выбора */
const KEEP = '.-keyboard, .-summary';

export class Landscape extends Module {
    /** Где панель стояла в окне @type {{ parent: Node, next: Node | null } | null} */
    #home = null;

    constructor(win, opts = {}) {
        super(win, { id: 'land', ...opts });
    }

    on() {
        // На show размеры ещё не сняты — ядро снимет их само перед анимацией
        this.listen('show', () => this.#apply(false));
        this.listen('view', () => this.#apply(true));
        this.listen('animhide', () => this.#apply(false));
    }

    off() {
        this.#restore();
        super.off();
    }

    /** Шапку или панель окна пересобрали: поставить панель на место заново */
    update() {
        const { head, dock } = this.win;
        if (this.#home && !head?.contains(dock)) {
            this.#home = null;
            this.win.root.classList.remove('-ts-dockhead');
        }
        this.#apply(true);
    }

    /** @param {boolean} refresh пересчитать положения окна после переезда панели */
    #apply(refresh) {
        const win = this.win;
        const dock = win.dock;
        const land = win.opts.land;

        const inHead = win.showed && win.view === 'land' && win.opts.size === 'tall' && !!win.head && !!dock &&
            !win.head.hidden && (land === 'full' || land === 'aside') && !dock.matches(KEEP);

        const moved = inHead ? this.#toHead() : this.#restore();
        if (moved && refresh && win.showed) win.refresh();
    }

    #toHead() {
        const { head, dock, root } = this.win;
        if (head.contains(dock)) return false;

        this.#home = { parent: dock.parentNode, next: dock.nextSibling };

        // Перед крестиком или галочкой справа
        const end = head.querySelector(':scope > .ts-done, :scope > .ts-x, :scope > .ts-go, :scope > .ts-row > .ts-x');
        if (end) end.parentNode.insertBefore(dock, end);
        else head.appendChild(dock);

        root.classList.add('-ts-dockhead');
        return true;
    }

    #restore() {
        const win = this.win;
        const home = this.#home;
        if (!home || !win) return false;

        this.#home = null;
        const next = home.next && home.next.parentNode === home.parent ? home.next : null;
        home.parent.insertBefore(win.dock, next);

        win.root.classList.remove('-ts-dockhead');
        return true;
    }
}

TSheet.register(Landscape, { id: 'land' });
