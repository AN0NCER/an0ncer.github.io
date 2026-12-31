import { el } from "../modules/mod.dom.js";
import { METALS, coinFile } from "./coin.data.js";
import { drawCoin } from "./coin.draw.js";
import { orbit } from "./coin.orbit.js";
import { FEW } from "../modules/data.achievements.js";

/**
 * Монеты уровней на странице. Полученные покачиваются, большую можно крутить. Двигаются только те, что видны.
 */

const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Точек холста, не больше */
const SIZE = 640;

const TURN = Math.PI * 2;

/** Появляясь, большая монета делает два оборота */
const SPIN = 1500;

/** Сколько монета, которую отпустили, смотрит не лицом, мс */
const BACK = 2500;

/** @type {Map<HTMLCanvasElement, object>} */
const shown = new Map();

const pointer = { x: 0, y: 0, at: -Infinity };
addEventListener('pointermove', (event) => Object.assign(pointer, { x: event.clientX, y: event.clientY, at: performance.now() }), { passive: true });

const clamp = (x, edge) => Math.max(-edge, Math.min(edge, x));

/** Монету закрывает окно: двигать незачем */
function covered(canvas) {
    const sheet = canvas.closest('.tsheet');
    return sheet ? sheet.classList.contains('-ts-under') : document.documentElement.classList.contains('-ts-lock');
}

let frame = 0;
let last = 0;
let odd = false;

function tick(now) {
    const step = Math.min(64, now - last);
    last = now;
    odd = !odd;

    for (const [canvas, coin] of shown) {
        // Маленьким хватает половины кадров
        if ((coin.big || odd) && !(coin.done && covered(canvas))) draw(canvas, coin, coin.big ? step : step * 2, now);
    }

    frame = shown.size > 0 ? requestAnimationFrame(tick) : 0;
}

function wake() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
}

const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
        if (isIntersecting) shown.set(target, coins.get(target));
        else shown.delete(target);
    }
    if (shown.size > 0) wake();
});

/** @type {WeakMap<HTMLCanvasElement, object>} */
const coins = new WeakMap();

function draw(canvas, coin, step, now) {
    const { big, off } = coin;
    const quiet = calm.matches;
    const still = off && !big;

    const size = Math.min(SIZE, Math.round(canvas.offsetWidth * Math.min(2, devicePixelRatio || 1)));
    if (!size) return;
    if (size !== canvas.width) {
        canvas.width = canvas.height = size;
        coin.done = false;
    }
    if (coin.done && (still || quiet && !coin.held && !coin.speed)) return;

    coin.time += step / 1000;
    coin.age += step;
    coin.idle += step;

    if (!coin.held) {
        coin.turn += coin.speed * step / 1000;
        coin.speed *= Math.exp(-step / 700);
        if (Math.abs(coin.speed) < .05) coin.speed = 0;
        coin.tilt *= Math.exp(-step / 400);

        // Возвращается лицом
        if (coin.idle > BACK && !coin.speed) {
            const face = Math.round(coin.turn / TURN) * TURN;
            coin.turn += (face - coin.turn) * (quiet || Math.abs(face - coin.turn) < .005 ? 1 : Math.min(1, step / 260));
        }
    }

    let light = [Math.sin(coin.time * .7) * .5, Math.cos(coin.time * .5) * .4];
    if (now - pointer.at < 4000) {
        const box = canvas.getBoundingClientRect();
        light = [clamp((pointer.x - box.left - box.width / 2) / 340, 1), clamp((pointer.y - box.top - box.height / 2) / 340, 1)];
    }
    coin.light = coin.light.map((x, i) => x + (light[i] - x) * Math.min(1, step / 160));

    const rest = 1 - Math.min(1, coin.age / SPIN);
    const view = still || quiet
        ? { time: 2, turn: .3 + coin.turn, tilt: .14 + coin.tilt, light: [0, 0] }
        : {
            time: coin.time + 20,
            turn: coin.turn + (coin.held ? 0 : Math.sin(coin.time * .95) * .32) - rest ** 3 * TURN * 2,
            tilt: coin.tilt + .1 + Math.cos(coin.time * .7) * .1,
            light: coin.light
        };

    coin.done = drawCoin(canvas, coin.file, coin.metal, { ...view, off });
    if (!coin.done) return;

    canvas.classList.add('-ok');
    coin.orbit?.draw(now, canvas.offsetWidth, quiet);
}

/** Крутят пальцем или мышью; просто нажали — монета подпрыгивает оборотом */
function turnable(canvas, coin) {
    canvas.addEventListener('pointerdown', (event) => {
        if (event.button > 0) return;

        const width = canvas.getBoundingClientRect().width;
        const from = { x: event.clientX, y: event.clientY };
        let { clientX: x, clientY: y } = event;
        let at = performance.now();

        coin.held = true;
        coin.speed = 0;
        coin.age = SPIN;
        canvas.setPointerCapture(event.pointerId);

        const move = (e) => {
            const now = performance.now();
            const by = (e.clientX - x) / width * 3.6;

            coin.turn += by;
            coin.tilt = clamp(coin.tilt + (e.clientY - y) / width * 1.2, .5);
            coin.speed = coin.speed * .5 + by / Math.max(8, now - at) * 500;
            coin.idle = 0;
            ({ clientX: x, clientY: y } = e);
            at = now;
        };

        const end = (e) => {
            coin.held = false;
            coin.idle = 0;
            coin.speed = performance.now() - at > 90 ? 0 : clamp(coin.speed, 22);
            if (e.type === 'pointerup' && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 4) coin.speed = calm.matches ? 0 : 9;

            canvas.removeEventListener('pointermove', move);
            canvas.removeEventListener('pointerup', end);
            canvas.removeEventListener('pointercancel', end);
        };

        canvas.addEventListener('pointermove', move);
        canvas.addEventListener('pointerup', end);
        canvas.addEventListener('pointercancel', end);
    });
}

/**
 * Монета уровня. Пока у достижения нет рисунка — гладкий кружок того же металла
 * @param {string} id - достижение
 * @param {number} index - уровень с нуля
 * @param {{ off?: boolean, big?: boolean, rare?: boolean }} [options] - off: не получена, big: крупная, её можно крутить,
 *     rare: вокруг редкой летают осколки
 */
export function coin(id, index, { off = false, big = false, rare = false } = {}) {
    const metal = METALS[index];
    const file = coinFile(id, index);

    if (!file) {
        const disc = el('i', { className: `coin -flat${off ? ' -off' : ''}` });
        disc.style.setProperty('--rim', metal.shades[1]);
        disc.style.setProperty('--metal', metal.shades[2]);
        return disc;
    }

    const canvas = el('canvas', { className: `coin${big ? ' -big' : ''}`, width: 1, height: 1 });
    const state = {
        file, metal, off, big, orbit: rare && !off && index + 1 >= FEW[id] ? orbit(metal, big) : null, done: false, held: false,
        time: Math.random() * 6, age: big && !calm.matches ? 0 : SPIN, idle: BACK, turn: 0, speed: 0, tilt: 0, light: [0, 0]
    };

    coins.set(canvas, state);
    seen.observe(canvas);
    if (big) {
        // Иначе палец потянет окно
        canvas.dataset.tsNodrag = '';
        turnable(canvas, state);
    }

    return state.orbit ? el('span', { className: 'coin-few' }, state.orbit.under, canvas, state.orbit.over) : canvas;
}
