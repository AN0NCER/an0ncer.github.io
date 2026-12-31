/**
 * Какая часть картинки видна в рамке: x и y — от 0 (левый, верхний край) до 1, zoom — приближение.
 * Доли, а не точки: рамка на телефоне и компьютере разная, а выбранное место остаётся тем же.
 * @typedef {{ x: number, y: number, zoom: number }} TView
 */

export const ZOOM_MAX = 4;

/** Своя картинка в шапке, пока её не двигали: чуть выше середины */
export const HEADER_VIEW = Object.freeze({ x: .5, y: .325, zoom: 1 });

/** Своя картинка вместо аватара */
export const AVATAR_VIEW = Object.freeze({ x: .5, y: .5, zoom: 1 });

const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const round = (x) => Math.round(x * 1000) / 1000;

/** @param {TView} view @returns {TView} */
export const tidyView = ({ x, y, zoom }) => ({ x: round(clamp(x, 0, 1)), y: round(clamp(y, 0, 1)), zoom: round(clamp(zoom, 1, ZOOM_MAX)) });

/**
 * Где стоит картинка, чтобы закрыть рамку w × h
 * @param {TView} view
 * @param {number} aspect - ширина картинки к высоте
 */
export function fitView({ x, y, zoom }, aspect, w, h) {
    const width = Math.max(w, h * aspect) * zoom;
    const height = width / aspect;
    return { x: (w - width) * x, y: (h - height) * y, width, height };
}

/** Обратно: картинка сдвинута в точку left, top рамки. Сдвигать некуда — остаётся прежняя доля */
export function moveView(view, aspect, w, h, left, top) {
    const { width, height } = fitView(view, aspect, w, h);
    const share = (free, at, before) => free < -.5 ? clamp(at / free, 0, 1) : before;
    return { ...view, x: share(w - width, left, view.x), y: share(h - height, top, view.y) };
}

/** Приблизить так, чтобы точка px, py рамки осталась на месте */
export function zoomView(view, aspect, w, h, zoom, px = w / 2, py = h / 2) {
    const next = { ...view, zoom: clamp(zoom, 1, ZOOM_MAX) };
    const from = fitView(view, aspect, w, h);
    const k = next.zoom / view.zoom;
    return moveView(next, aspect, w, h, px - (px - from.x) * k, py - (py - from.y) * k);
}
