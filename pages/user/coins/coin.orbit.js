import { el } from "../modules/mod.dom.js";
import { CELLS } from "./coin.glsl.js";

/**
 * Осколки вокруг редкой монеты. Летят по наклонному кругу, поэтому рисуются на двух холстах: под монетой и над ней.
 * Точка холста — один пиксель рисунка.
 */

const TURN = Math.PI * 2;

const SHARDS = 3;

/** Наклон круга, радиан */
const LEAN = -.38;

/** Радиан в секунду */
const SPEED = 1.5;

/** Осколки вылетают из монеты один за другим и раскручиваются до своего круга, с */
const DELAY = .3;
const NEXT = .16;
const FLIGHT = 1.1;

/** Вспышка, с которой появляется большая монета, с */
const FLASH = .75;

/** Радиус монеты от ширины её холста */
const RADIUS = .447;

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Кольцо расходится от монеты, искры летят за ним */
function flash(put, radius, reach, colors, part) {
    const ease = 1 - (1 - part) ** 3;
    const ring = radius * .8 + (reach - radius * .8) * ease;
    const end = Math.ceil(reach);

    for (let y = -end; y < end; y++) {
        for (let x = -end; x < end; x++) {
            const inside = ring - Math.hypot(x + .5, y + .5);
            // Под конец кольцо редеет через клетку
            if (inside > 0 && inside < 4 * (1 - part) + .6 && !(part > .6 && (x + y) & 1)) put(x, y, colors[inside < 1.4 ? 5 : 4], 1 - part * .5);
        }
    }

    const arm = part < .35 ? 2 : part < .7 ? 1 : 0;
    for (let i = 0; i < 18; i++) {
        const angle = (i + (i * .618 % 1) * .7) / 18 * TURN;
        const far = radius * .9 + (reach - radius) * ease * (.55 + (i * .382 % 1) * .5);
        const [x, y] = [Math.round(Math.cos(angle) * far), Math.round(Math.sin(angle) * far)];

        put(x, y, colors[5], 1);
        for (let r = 1; r <= arm; r++) for (const [p, q] of [[r, 0], [-r, 0], [0, r], [0, -r]]) put(x + p, y + q, colors[4], 1);
    }
}

/**
 * @param {import('./coin.data.js').TMetal} metal
 * @param {boolean} big - крупная монета: пиксель как у её рисунка, появляется со вспышкой
 * @returns {{ under: HTMLCanvasElement, over: HTMLCanvasElement, draw: (now: number, width: number, quiet: boolean) => void }}
 */
export function orbit(metal, big) {
    const [under, over] = ['', ' -over'].map((x) => {
        const canvas = el('canvas', { className: `coin-orbit${x}`, width: 1, height: 1 });
        canvas.setAttribute('aria-hidden', 'true');
        return canvas;
    });

    const colors = [...metal.shades.map(rgb), [255, 255, 255]];
    const seed = Math.random() * TURN;

    let layers = [];
    let half = 0;
    let radius = 0;
    let from = 0;
    let last = 0;

    function resize(width) {
        // У маленькой монеты пиксель крупнее, чем в рисунке: иначе осколков не видно
        const pixel = big ? width / (CELLS * 1.12) : 1.75;
        const next = Math.ceil(width * 1.46 / pixel / 2);
        if (next === half) return;

        half = next;
        radius = width * RADIUS / pixel;
        layers = [under, over].map((canvas) => {
            canvas.width = canvas.height = half * 2;
            const context = canvas.getContext('2d');
            const image = context.createImageData(half * 2, half * 2);

            return {
                context, image,
                put(x, y, color, alpha) {
                    if (x < -half || y < -half || x >= half || y >= half) return;
                    const at = ((y + half) * half * 2 + x + half) * 4;
                    image.data[at] = color[0];
                    image.data[at + 1] = color[1];
                    image.data[at + 2] = color[2];
                    image.data[at + 3] = alpha * 255;
                }
            };
        });
    }

    /** Где осколок: x и y от центра, z > 0 — перед монетой, part — сколько пролетел до своего круга */
    function place(i, age) {
        const part = Math.min(1, Math.max(0, (age - DELAY - i * NEXT) / FLIGHT));
        const angle = seed + age * SPEED + i * TURN / SHARDS - (1 - part) ** 3 * 5;
        // Немного вылетает за круг и возвращается
        const far = 1 + 2.2 * (part - 1) ** 3 + 1.2 * (part - 1) ** 2;

        const x = Math.cos(angle) * Math.min(radius * 1.42, half - (big ? 5 : 3)) * far;
        const y = Math.sin(angle) * radius * .5 * far;
        return { x: x * Math.cos(LEAN) - y * Math.sin(LEAN), y: x * Math.sin(LEAN) + y * Math.cos(LEAN), z: Math.sin(angle), part };
    }

    function trail(i, age) {
        const steps = big ? 28 : 11;
        const step = big ? .023 : .06;
        let next = place(i, age - steps * step);

        for (let k = steps; k > 0; k--) {
            const point = next;
            next = place(i, age - (k - 1) * step);
            if (point.part === 0) continue;

            const { put } = layers[point.z > 0 ? 1 : 0];
            const left = 1 - k / (steps + 1);

            // Пока осколок разгоняется, точки далеко друг от друга
            const between = Math.max(1, Math.ceil(Math.max(Math.abs(next.x - point.x), Math.abs(next.y - point.y))));
            for (let n = 0; n < between; n++) {
                const x = Math.round(point.x + (next.x - point.x) * n / between);
                const y = Math.round(point.y + (next.y - point.y) * n / between);
                put(x, y, colors[left > .5 ? 4 : 3], .2 + left * .8);
                if (left > .4) put(x, y + 1, colors[3], left);
                if (big && left > .7) put(x, y - 1, colors[3], left);
            }
        }
    }

    function shard(i, age) {
        const { x, y, z, part } = place(i, age);
        if (part === 0) return;

        const { put } = layers[z > 0 ? 1 : 0];
        const size = Math.round((big ? 4 : 2) * Math.min(1, part * 2.2));
        // Крутится вокруг себя
        const wide = Math.max(.34, Math.abs(Math.cos(age * 3 + i * 2)));

        for (let q = -size; q <= size; q++) {
            for (let p = -size; p <= size; p++) {
                if (Math.abs(p) / wide + Math.abs(q) > size + .4) continue;
                put(Math.round(x) + p, Math.round(y) + q, colors[p < 0 ? (q < 0 ? 5 : 4) : q < 0 ? 3 : 1], 1);
            }
        }
    }

    return {
        under, over,
        draw(now, width, quiet) {
            if (now - last < 30 && !quiet) return;
            last = now;
            from ||= now;
            resize(width);

            const age = quiet ? 10 : (now - from) / 1000;
            for (const { image } of layers) image.data.fill(0);
            for (let i = 0; i < SHARDS; i++) trail(i, age);
            for (let i = 0; i < SHARDS; i++) shard(i, age);
            if (big && age < FLASH) flash(layers[1].put, radius, Math.min(half, radius * 1.33), colors, age / FLASH);
            for (const { context, image } of layers) context.putImageData(image, 0, 0);
        }
    };
}
