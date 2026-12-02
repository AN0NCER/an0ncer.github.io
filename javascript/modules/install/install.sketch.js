// Линии «от руки» с подёргиванием: рисунок строится в 3 кадрах с разной случайностью,
// кадры переключает атрибут data-boil у окна (0, 1, 2).

const TAU = Math.PI * 2;
const f1 = (n) => Math.round(n * 10) / 10;

function rng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function smooth(pts) {
    let d = `M${f1(pts[0][0])} ${f1(pts[0][1])}`;
    for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
    }
    return d;
}

function densify(pts, step) {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
        for (let j = 1; j <= n; j++) out.push([ax + (bx - ax) * j / n, ay + (by - ay) * j / n]);
    }
    return out;
}

/** Ломаная от руки: passes — сколько раз обвести, amp — дрожание, drift — сдвиг между обводками */
function rough(R, pts, { amp = 1.2, passes = 2, drift = 1, step = 18 } = {}) {
    const base = densify(pts, step), out = [];
    for (let p = 0; p < passes; p++) {
        const dx = (R() - .5) * drift * 2, dy = (R() - .5) * drift * 2;
        out.push(smooth(base.map(([x, y]) => [x + dx + (R() - .5) * amp * 2, y + dy + (R() - .5) * amp * 2])));
    }
    return out;
}

const arc = (cx, cy, rx, ry, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => {
    const a = TAU * (a0 + (a1 - a0) * i / n);
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
});

/** Скруглённый прямоугольник с небольшим заходом за начало — как обводят рукой */
function rrect(x, y, w, h, r) {
    const pts = [];
    [[x + w - r, y + r, -.25], [x + w - r, y + h - r, 0], [x + r, y + h - r, .25], [x + r, y + r, .5]]
        .forEach(([cx, cy, a0]) => pts.push(...arc(cx, cy, r, r, a0, a0 + .25, 6)));
    pts.push(pts[0], [pts[0][0] + w * .05, pts[0][1]]);
    return pts;
}

const path = (ds, cls) => ds.map((d) => `<path class="${cls}" d="${d}"/>`).join('');

/**
 * Пометка «скоро» на варианте: обводка карточки от руки и петля вокруг слова
 * @param {SVGSVGElement} svg - во весь вариант
 * @param {HTMLElement} word - слово «Скоро»
 */
export function soon(svg, word) {
    const box = svg.getBoundingClientRect();
    const w = Math.round(box.width), h = Math.round(box.height);
    if (!w || !h) return;

    const at = (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height };
    };
    const t = at(word);

    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    let s = '';

    for (let f = 0; f < 3; f++) {
        const R = rng(7919 + f * 104729);
        let g = path(rough(R, rrect(3, 3, w - 6, h - 6, 15), { amp: 1.1, step: 22 }), 'ln');

        const cx = t.x + t.w / 2, cy = t.y + t.h / 2;
        const loop = arc(cx, cy, t.w / 2 + 9, t.h / 2 + 5, .6, 2.45, 50).map(([x, y], i) => [x, y + i * .05]);
        g += path(rough(R, loop, { passes: 1, amp: 1, step: 12 }), 'hl');

        s += `<g class="fr">${g}</g>`;
    }
    svg.innerHTML = s;
}
