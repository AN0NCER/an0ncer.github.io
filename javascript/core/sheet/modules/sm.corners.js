// Corners — скругление верхних углов и отступ под строку состояния.
// Скругление уменьшается в последние RANGE px до верха: во весь экран углов нет (или они маленькие,
// если окно останавливается под строкой состояния). Без эффекта radius и в облегчённых окнах — скачком.
// Когда окно заходит под строку состояния, панель получает отступ сверху, чтобы шапка не уходила под неё.

import { TSheet } from "../sheet.core.js";
import { Module } from "../sheet.module.js";

/** Скругление окна не во весь экран */
export const RADIUS = 32;
/** Скругление во весь экран, когда окно останавливается под строкой состояния */
export const RADIUS_UNDER = 18;
/** За сколько px до верха скругление начинает уменьшаться */
const RANGE = 80;

/**
 * Скругление для положения окна.
 * @param {number} y
 * @param {number} full верх окна во весь экран (TSheet.top)
 * @param {{ smooth: boolean, under: boolean }} o
 */
export function radiusAt(y, full, { smooth, under }) {
    const end = under ? RADIUS_UNDER : 0;
    const d = y - full;

    if (!smooth) return d <= 0.5 ? end : RADIUS;

    const k = Math.min(1, Math.max(0, d / RANGE));
    return end + (RADIUS - end) * k;
}

export class Corners extends Module {
    #r = -1;
    #pad = -1;

    constructor(win, opts = {}) {
        super(win, { id: 'corners', ...opts });
    }

    on() {
        this.listen('move', ({ y }) => this.#paint(y));
        this.listen('view', () => this.#paint(this.win.y));
    }

    off() {
        super.off();
        if (this.win) this.#reset();
    }

    #reset() {
        const { panel } = this.win;
        panel.style.borderRadius = '';
        panel.style.paddingTop = '';
        panel.querySelector('.ts-grab')?.style.removeProperty('--ts-pad');
        this.#r = this.#pad = -1;
    }

    /** Стили — на самой панели, а не переменными: переменную наследовало бы всё содержимое @param {number} y */
    #paint(y) {
        const win = this.win;
        const s = win.panel.style;

        // Боком и на ПК скругление задают стили вида
        if (win.view !== 'phone') {
            if (this.#r !== -1) this.#reset();
            return;
        }

        const under = win.cfg.top === 'under';
        const smooth = win.cfg.fx.has('radius') && !win.cfg.lite;
        // От верха экрана, а не от points.full: короткое окно (fit) там стоит и должно быть скруглено
        const r = Math.round(radiusAt(y, win.top, { smooth, under }) * 10) / 10;
        const pad = Math.round(Math.min(win.safe.top, Math.max(0, win.safe.top - y)));

        if (r !== this.#r) {
            this.#r = r;
            s.borderRadius = `${r}px ${r}px 0 0`;
        }

        if (pad !== this.#pad) {
            this.#pad = pad;
            s.paddingTop = `${pad}px`;
            // У шапки с картинкой полоска лежит поверх неё и опускается сама
            win.panel.querySelector('.ts-grab')?.style.setProperty('--ts-pad', `${pad}px`);
        }
    }
}

TSheet.register(Corners, { id: 'corners' });
