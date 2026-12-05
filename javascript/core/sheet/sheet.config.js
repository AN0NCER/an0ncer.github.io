// Настройки окон: $PARAMETERS.windows + облегчённые окна + prefers-reduced-motion.

import { SPRING } from "./sheet.motion.js";

/** Эффекты, которые можно выключить в настройках */
export const FX = ['fadeClose', 'dimUp', 'pageBack', 'radius', 'shadow', 'grabHide', 'blur'];

/** Эффекты, которые облегчённые окна выключают всегда */
export const LITE_OFF = ['pageBack', 'blur', 'shadow'];

const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * @typedef {Object} TSheetConfig
 * @property {'120' | 'half' | 'full'} start начальная высота длинного окна
 * @property {'full' | 'under'} top до верха экрана или под строку состояния
 * @property {Set<string>} fx включённые эффекты
 * @property {boolean} lite облегчённые окна
 * @property {boolean} reduced меньше движения (системная настройка)
 * @property {boolean} swipe закрывать смахиванием
 * @property {boolean} tapOut закрывать нажатием мимо
 * @property {boolean} haptic
 * @property {boolean} wide окна для широкого экрана включены (winwide)
 * @property {'side' | 'dialog'} desk вид на ПК и планшете
 * @property {boolean} shift сдвигать страницу под панель на ПК
 * @property {number} w жёсткость пружины
 */

/** Окна для широкого экрана (ПК и планшет) включены: winwide 'off' — всегда лист снизу */
export function wideAllowed() {
    const p = (typeof $PARAMETERS !== 'undefined' && $PARAMETERS.windows) || {};
    return p.winwide !== 'off';
}

/** @returns {TSheetConfig} */
export function sheetConfig() {
    // $PARAMETERS объявлен через const в parametrs.js — его нет в globalThis
    const p = (typeof $PARAMETERS !== 'undefined' && $PARAMETERS.windows) || {};
    const lite = p.winlite === true;
    const reduced = REDUCED.matches;

    const fx = new Set(Array.isArray(p.winfx) ? p.winfx : FX);
    if (lite) LITE_OFF.forEach(f => fx.delete(f));

    let w = lite ? SPRING.lite : SPRING.normal;
    if (reduced) w *= 2;

    return {
        start: p.winstart || '120',
        top: p.wintop || 'full',
        fx,
        lite,
        reduced,
        swipe: p.winswipe !== false,
        tapOut: p.wintapout !== false,
        haptic: p.winhaptic === true,
        wide: p.winwide !== 'off',
        desk: p.windesk === 'dialog' ? 'dialog' : 'side',
        shift: p.winshift !== false,
        w
    };
}
