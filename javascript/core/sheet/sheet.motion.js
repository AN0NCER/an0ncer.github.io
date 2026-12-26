// Физика окна: пружина, бросок, резинка. Без DOM, время в мс, скорость в px/мс.

/** Жёсткость пружины: обычная и для облегчённых окон */
export const SPRING = { normal: 0.022, lite: 0.04 };

/**
 * Пружина с критическим затуханием: приходит к цели без колебаний.
 * @param {{ from: number, to: number, v?: number, w: number }} o
 * @returns {(t: number) => { y: number, v: number, done: boolean }}
 */
export function spring({ from, to, v = 0, w }) {
    const c1 = from - to;
    const c2 = v + w * c1;

    return (t) => {
        const e = Math.exp(-w * t);
        const y = to + (c1 + c2 * t) * e;
        const vel = (c2 - w * (c1 + c2 * t)) * e;
        const done = Math.abs(y - to) < 0.5 && Math.abs(vel) < 0.02;
        return { y: done ? to : y, v: done ? 0 : vel, done };
    };
}

/**
 * Движение за заданное время.
 * @param {{ from: number, to: number, ms: number, wait?: number, ease: (p: number) => number }} o wait — пауза перед началом, мс
 * @returns {(t: number) => { y: number, v: number, done: boolean }}
 */
export function glide({ from, to, ms, wait = 0, ease }) {
    return (t) => {
        const p = Math.min(1, Math.max(0, (t - wait) / ms));
        return { y: from + (to - from) * ease(p), v: 0, done: p === 1 };
    };
}

/**
 * Сколько ещё пройдёт брошенное окно.
 * @param {number} v скорость, px/мс
 * @param {number} [decel] торможение за мс
 */
export function project(v, decel = 0.998) {
    return v * decel / (1 - decel);
}

/**
 * Резинка за краем: чем дальше тянут, тем меньше окно поддаётся.
 * @param {number} over на сколько вытянули за край, px (со знаком)
 * @param {number} limit предел, к которому стремится сдвиг
 */
export function rubber(over, limit = 120) {
    const s = Math.sign(over);
    const a = Math.abs(over);
    return s * limit * (1 - 1 / (a * 0.55 / limit + 1));
}

/**
 * Ближайшее положение с учётом броска.
 * @param {number} y где окно сейчас
 * @param {number} v скорость, px/мс (вниз — плюс)
 * @param {Record<string, number>} points положения: имя → y
 * @returns {string} имя положения
 */
export function nearest(y, v, points) {
    const aim = y + project(v);
    let best = null;
    let dist = Infinity;

    for (const [name, py] of Object.entries(points)) {
        const d = Math.abs(py - aim);
        if (d < dist) {
            dist = d;
            best = name;
        }
    }

    return best;
}
