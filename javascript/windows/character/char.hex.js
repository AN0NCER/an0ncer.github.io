/**
 * Рамка, в которой человек двигает картинку персонажа: положение хранится в её пикселях.
 * Картинка закрывает рамку целиком: по высоте или по ширине.
 */

export const FRAME = [174, 200];

/** Картинка шире рамки: двигается вбок, а не вверх и вниз */
export const isWide = (width, height) => width / height > FRAME[0] / FRAME[1];

/** Размер картинки в пикселях рамки @returns {[number, number]} */
export function sizeIn(width, height) {
    const scale = isWide(width, height) ? FRAME[1] / height : FRAME[0] / width;
    return [width * scale, height * scale];
}

/** Не дальше края картинки */
export function clampIn([width, height], { x, y }) {
    const limit = (value, min) => Math.min(0, Math.max(min, value));
    return { x: limit(x, FRAME[0] - width), y: limit(y, FRAME[1] - height) };
}

/** Где картинка стоит, пока её не двигали: лицо обычно вверху */
export const restIn = ([width, height]) => ({ x: (FRAME[0] - width) / 2, y: (FRAME[1] - height) * .04 });
