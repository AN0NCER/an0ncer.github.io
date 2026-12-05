// Вид окна по размеру экрана: телефон, телефон боком, компьютер или планшет.

import { wideAllowed } from "./sheet.config.js";

const DESK = matchMedia('(min-width: 900px) and (pointer: fine)');
const FINE = matchMedia('(pointer: fine)');

/** Меньшая сторона экрана от стольких px — планшет: окна как на ПК */
export const TABLET_MIN = 600;
/** Ширина, с которой на ПК и планшете страница сдвигается под панель справа */
export const SHIFT_MIN = 900;

/** @typedef {'phone' | 'land' | 'desk'} TSheetView */

/** @returns {TSheetView} */
export function viewOf() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (wideAllowed() && (DESK.matches || Math.min(w, h) >= TABLET_MIN)) return 'desk';
    if (w > h && h < 500) return 'land';

    return 'phone';
}

/** Основной ввод — палец (планшет): на виде desk работают смахивания, полосы прокрутки нет */
export function isTouch() {
    return !FINE.matches;
}

let probe = null;

/** Безопасные отступы экрана (вырез, остров, полоска «Домой») */
export function safeArea() {
    if (!probe) {
        probe = document.createElement('div');
        probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;inset:0 auto auto 0;' +
            'padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
        document.body.appendChild(probe);
    }

    const cs = getComputedStyle(probe);
    return {
        top: parseFloat(cs.paddingTop) || 0,
        right: parseFloat(cs.paddingRight) || 0,
        bottom: parseFloat(cs.paddingBottom) || 0,
        left: parseFloat(cs.paddingLeft) || 0
    };
}

const listeners = new Set();
let frame = 0;

function notify() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
        const view = viewOf();
        listeners.forEach(fn => fn(view));
    });
}

/**
 * Подписка на смену размера экрана и поворот. Вызывается не чаще раза в кадр.
 * @param {(view: TSheetView) => void} fn
 * @returns {() => void} отписка
 */
export function watchView(fn) {
    if (listeners.size === 0) {
        window.addEventListener('resize', notify);
        window.addEventListener('orientationchange', notify);
        DESK.addEventListener('change', notify);
        FINE.addEventListener('change', notify);
    }

    listeners.add(fn);

    return () => {
        listeners.delete(fn);
        if (listeners.size === 0) {
            window.removeEventListener('resize', notify);
            window.removeEventListener('orientationchange', notify);
            DESK.removeEventListener('change', notify);
            FINE.removeEventListener('change', notify);
        }
    };
}
