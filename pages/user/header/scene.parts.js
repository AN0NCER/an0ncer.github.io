import { hexPath, rand } from "./paint.js";

/**
 * Что летает по шапке. У частицы: k — вид, x и y — место, s — размер, r — угол, v — вращение, c — цвет или разновидность
 */

/** Сколько на миллион точек экрана */
const COUNT = { snow: 260, petals: 70, rain: 420, sparks: 150, flies: 70, bubbles: 70, comets: 9, confetti: 150, leaves: 55, hexes: 60, links: 110, bolts: 1 };

/** Летают внутри шапки, а не падают через неё */
const LOOPED = ['links', 'flies', 'hexes'];

const RISING = ['sparks', 'bubbles', ...LOOPED];

function born(k, w, h, any) {
    const p = { k, x: rand(0, w), y: any ? rand(0, h) : -20, s: rand(.4, 1), r: rand(0, 6.28), v: rand(-1, 1), c: Math.random() };
    if (k === 'sparks' || k === 'bubbles') {
        p.y = any ? rand(0, h) : h + 20;
    }
    if (k === 'comets') {
        p.x = rand(-.2 * w, w);
        p.y = any ? rand(-h, h) : rand(-h * .8, 0);
    }
    if (LOOPED.includes(k)) {
        p.y = rand(0, h);
        p.vx = rand(-14, 14);
        p.vy = rand(-14, 14);
    }
    return p;
}

/** @param {string[]} kinds @returns частицы, сразу разложенные по всей шапке */
export const scatter = (kinds, w, h) => kinds.flatMap((k) => Array.from(
    { length: Math.max(1, Math.round(COUNT[k] * Math.min(1.5, w * h / 1e6 + .12))) },
    () => born(k, w, h, true)
));

/**
 * Один кадр: сдвинуть и нарисовать
 * @param {CanvasRenderingContext2D} g
 * @param {any[]} list - улетевшие заменяются новыми
 * @param {{ d: number, t: number, w: number, h: number, a: string, b: string, pointer: [number, number] | null }} at
 */
export function drawParts(g, list, at) {
    const { d, t, w, h } = at;

    list.forEach((p, i) => {
        g.save();
        STEP[p.k](p, g, d, t, at, w, h);
        g.restore();

        if (p.k === 'bolts') return;

        const gone = p.y > h + 30 || p.y < -h - 30 || p.x > w + 60 || p.x < -w * .25 || p.y < -30 && RISING.includes(p.k);
        if (gone) list[i] = LOOPED.includes(p.k) ? { ...p, x: (p.x + w) % w, y: (p.y + h) % h } : born(p.k, w, h);
    });

    linkUp(g, list.filter((p) => p.k === 'links'), at);
}

/** Созвездия: линии между соседями и к указателю */
function linkUp(g, stars, { a, pointer }) {
    if (stars.length === 0) return;

    const line = (from, x, y, far, alpha) => {
        const q = Math.hypot(from.x - x, from.y - y);
        if (q >= far) return;

        g.globalAlpha = alpha * (1 - q / far);
        g.beginPath();
        g.moveTo(from.x, from.y);
        g.lineTo(x, y);
        g.stroke();
    };

    g.save();
    g.strokeStyle = a;
    stars.forEach((star, i) => {
        for (const other of stars.slice(i + 1)) line(star, other.x, other.y, 110, .55);
        if (pointer) line(star, ...pointer, 150, .8);
    });
    g.restore();
}

/** Шаг и рисование: частица, холст, секунд с прошлого кадра, время, цвета */
const STEP = {
    snow(p, g, d, t) {
        p.y += (26 + 60 * p.s) * d;
        p.x += Math.sin(t + p.r) * 14 * d;
        g.globalAlpha = .35 + .6 * p.s;
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(p.x, p.y, 1 + 2.4 * p.s, 0, 7);
        g.fill();
    },
    petals(p, g, d, t) {
        p.y += (34 + 40 * p.s) * d;
        p.x += (24 + Math.sin(t + p.r) * 34) * d;
        p.r += p.v * 1.4 * d;
        g.translate(p.x, p.y);
        g.rotate(p.r);
        g.scale(1, .45 + .4 * Math.sin(t * 1.6 + p.c * 9));
        g.fillStyle = p.c > .5 ? '#FFC3DA' : '#FF9DC2';
        g.globalAlpha = .9;
        const s = 6 + 7 * p.s;
        g.beginPath();
        g.moveTo(0, -s);
        g.quadraticCurveTo(s, -s * .3, 0, s);
        g.quadraticCurveTo(-s, -s * .3, 0, -s);
        g.fill();
    },
    rain(p, g, d) {
        p.y += (620 + 500 * p.s) * d;
        p.x -= 90 * d;
        g.globalAlpha = .16 + .3 * p.s;
        g.strokeStyle = '#CFE6FF';
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x + 3.4, p.y - 26 * p.s);
        g.stroke();
    },
    sparks(p, g, d, t, C) {
        p.y -= (40 + 90 * p.s) * d;
        p.x += Math.sin(t * 2 + p.r) * 26 * d;
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = (.4 + .6 * Math.abs(Math.sin(t * 3 + p.r))) * p.s;
        g.fillStyle = p.c > .4 ? C.a : C.b;
        g.beginPath();
        g.arc(p.x, p.y, 1 + 1.8 * p.s, 0, 7);
        g.fill();
        g.globalAlpha *= .22;
        g.beginPath();
        g.arc(p.x, p.y, 7 * p.s, 0, 7);
        g.fill();
    },
    flies(p, g, d, t, C) {
        p.x += (p.vx + Math.sin(t * .7 + p.r) * 16) * d;
        p.y += (p.vy + Math.cos(t * .6 + p.r) * 16) * d;
        const a = Math.max(0, Math.sin(t * .9 + p.c * 20));
        g.globalCompositeOperation = 'lighter';
        const r = 15 * p.s;
        const q = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
        q.addColorStop(0, '#fff');
        q.addColorStop(.22, p.c > .5 ? C.a : C.b);
        q.addColorStop(1, 'transparent');
        g.globalAlpha = a;
        g.fillStyle = q;
        g.fillRect(p.x - r, p.y - r, 2 * r, 2 * r);
    },
    bubbles(p, g, d, t) {
        p.y -= (18 + 46 * p.s) * d;
        p.x += Math.sin(t * 1.2 + p.r) * 12 * d;
        const r = 3 + 13 * p.s * p.c;
        g.globalAlpha = .6;
        g.strokeStyle = '#E8F7FF';
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(p.x, p.y, r, 0, 7);
        g.stroke();
        g.globalAlpha = .8;
        g.beginPath();
        g.arc(p.x - r * .1, p.y, r * .68, 3.5, 4.4);
        g.stroke();
    },
    comets(p, g, d, t, C) {
        p.x += 330 * p.s * d;
        p.y += 170 * p.s * d;
        const l = 150 * p.s;
        const q = g.createLinearGradient(p.x, p.y, p.x - l, p.y - l * .515);
        q.addColorStop(0, '#fff');
        q.addColorStop(.12, C.a);
        q.addColorStop(1, 'transparent');
        g.strokeStyle = q;
        g.lineWidth = 2.2 * p.s;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(p.x, p.y);
        g.lineTo(p.x - l, p.y - l * .515);
        g.stroke();
    },
    confetti(p, g, d, t, C) {
        p.y += (50 + 80 * p.s) * d;
        p.x += Math.sin(t * 1.5 + p.r) * 24 * d;
        g.translate(p.x, p.y);
        g.rotate(p.r + t * p.v * 2);
        g.scale(1, Math.cos(t * 3 * p.s + p.r));
        g.fillStyle = [C.a, C.b, '#FFD700', '#FF5A8A', '#3DDC97', '#fff'][p.c * 6 | 0];
        g.fillRect(-4, -2.5, 8, 5);
    },
    leaves(p, g, d, t) {
        p.y += (30 + 40 * p.s) * d;
        p.x += (18 + Math.sin(t * .9 + p.r) * 46) * d;
        g.translate(p.x, p.y);
        g.rotate(p.r + Math.sin(t + p.r));
        g.fillStyle = ['#F08A24', '#D9541E', '#E9AE52', '#B7412A'][p.c * 4 | 0];
        const s = 7 + 7 * p.s;
        g.beginPath();
        g.moveTo(0, -s);
        g.quadraticCurveTo(s * .95, 0, 0, s);
        g.quadraticCurveTo(-s * .95, 0, 0, -s);
        g.fill();
        g.strokeStyle = 'rgba(0,0,0,.25)';
        g.beginPath();
        g.moveTo(0, -s);
        g.lineTo(0, s * 1.3);
        g.stroke();
    },
    hexes(p, g, d, t, C) {
        p.x += p.vx * d;
        p.y += (p.vy - 10) * d;
        const r = 5 + 17 * p.s;
        g.globalAlpha = .28 + .5 * Math.abs(Math.sin(t * .6 + p.r));
        g.strokeStyle = p.c > .5 ? C.a : C.b;
        g.lineWidth = 1.8;
        g.lineJoin = 'round';
        hexPath(g, p.x, p.y, r);
        g.stroke();
        if (p.c > .72) {
            g.globalAlpha *= .4;
            g.fillStyle = g.strokeStyle;
            hexPath(g, p.x, p.y, r * .74);
            g.fill();
        }
    },
    links(p, g, d, t, C) {
        p.x += p.vx * d;
        p.y += p.vy * d;
        g.globalAlpha = .9;
        g.fillStyle = '#fff';
        g.beginPath();
        g.arc(p.x, p.y, 1.3, 0, 7);
        g.fill();
    },
    bolts(p, g, d, t, C, w, h) {
        p.t = (p.t ?? rand(.2, 1.5)) - d;
        if (p.t < 0) {
            p.t = rand(1.6, 4.2);
            p.l = .32;
            let x = rand(.1, .9) * w;
            let y = 0;
            p.p = [[x, y]];
            while (y < h * .85) {
                x += rand(-34, 34);
                y += rand(12, 34);
                p.p.push([x, y]);
            }
        }
        if (!(p.l > 0)) return;
        p.l -= d;
        const a = Math.max(0, p.l / .32) * (Math.random() > .25 ? 1 : .3);
        g.globalAlpha = a * .16;
        g.fillStyle = C.a;
        g.fillRect(0, 0, w, h);
        g.globalAlpha = a;
        g.shadowColor = C.a;
        g.shadowBlur = 18;
        g.strokeStyle = '#fff';
        g.lineWidth = 2.2;
        g.beginPath();
        p.p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q));
        g.stroke();
    }
};
