/** Общее для рисования шапки: контуры аватара, свечение, искры */

/** Внешний и внутренний контур ромбика 186 × 211 */
export const ROM = 'M87.7965 1.89241C91.0184 0.0358637 94.9814 0.0358637 98.2034 1.89241L180.26 49.1779C183.501 51.0456 185.5 54.5086 185.5 58.2572V152.742C185.5 156.491 183.501 159.954 180.26 161.822L98.2034 209.107C94.9814 210.964 91.0184 210.964 87.7965 209.107L5.73989 161.822C2.49854 159.954 0.5 156.491 0.5 152.742V58.2572C0.5 54.5086 2.49854 51.0456 5.73989 49.1779L87.7965 1.89241Z';
export const ROM_INNER = 'M87.6172 9.00306C90.6406 7.26558 94.3594 7.26558 97.3828 9.00306L174.383 53.256C177.424 55.004 179.3 58.2449 179.3 61.7531V150.179C179.3 153.687 177.424 156.928 174.383 158.676L97.3828 202.929C94.3594 204.667 90.6406 204.667 87.6172 202.929L10.6172 158.676C7.57558 156.928 5.7002 153.687 5.7002 150.179V61.7531C5.7002 58.2449 7.57558 55.004 10.6172 53.256L87.6172 9.00306Z';

/** Рамка рисуется в единицах аватара от его середины до ±HALF */
export const HALF = 170;
export const BOX = { rom: [186, 211], round: [200, 200], sq: [200, 200] };

const edges = {};
const glows = {};

export const rand = (a, b) => a + Math.random() * (b - a);

/** Одно и то же «случайное» число для одного n */
export const hash = (n) => {
    const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
    return x - Math.floor(x);
};

export const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Цвет, затемнённый к фону страницы */
export const shade = (hex, k) => `rgb(${channels(hex).map((x, i) => Math.round(x * k + [16, 19, 24][i] * (1 - k))).join()})`;

/** Контур формы: 240 точек [x, y, нормаль x, нормаль y] по часовой стрелке */
const edge = shape => edges[shape] ||= (() => {
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const [w, h] = BOX[shape];
    const N = 240;
    const r = shape === 'round' ? 99.5 : 52;
    p.setAttribute('d', shape === 'rom' ? ROM : `M${r} .5H${200 - r}A${r} ${r} 0 0 1 199.5 ${r}V${200 - r}A${r} ${r} 0 0 1 ${200 - r} 199.5H${r}A${r} ${r} 0 0 1 .5 ${200 - r}V${r}A${r} ${r} 0 0 1 ${r} .5z`);
    const L = p.getTotalLength();
    const A = Array.from({ length: N }, (_, i) => {
        const q = p.getPointAtLength(L * i / N);
        return [q.x - w / 2, q.y - h / 2];
    });
    return A.map(([x, y], i) => {
        let dx = 0;
        let dy = 0;
        for (let j = 1; j < 5; j++) {
            const a = A[(i + j) % N];
            const b = A[(i - j + N) % N];
            dx += a[0] - b[0];
            dy += a[1] - b[1];
        }
        const l = Math.hypot(dx, dy) || 1;
        return [x, y, dy / l, -dx / l];
    });
})();

/** Мягкое пятно цвета, 64 × 64 */
const glow = c => glows[c] ||= (() => {
    const e = document.createElement('canvas');
    e.width = e.height = 64;
    const g = e.getContext('2d');
    const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    q.addColorStop(0, c);
    q.addColorStop(.4, c + '88');
    q.addColorStop(1, c + '00');
    g.fillStyle = q;
    g.fillRect(0, 0, 64, 64);
    return e;
})();

export const dot = (g, c, x, y, r, a = 1) => {
    g.globalAlpha = a;
    g.drawImage(glow(c), x - r, y - r, r * 2, r * 2);
    g.globalAlpha = 1;
};

export const spark = (g, x, y, r, c, a = 1) => {
    g.globalAlpha = a;
    g.fillStyle = c;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
        const q = i * Math.PI / 4;
        const d = i % 2 ? r * .16 : r;
        g.lineTo(x + Math.cos(q) * d, y + Math.sin(q) * d);
    }
    g.fill();
    g.globalAlpha = 1;
};

export function hexPath(g, x, y, r) {
    g.beginPath();
    for (let i = 0; i < 6; i++) {
        g[i ? 'lineTo' : 'moveTo'](x + r * Math.sin(i * Math.PI / 3), y + r * Math.cos(i * Math.PI / 3));
    }
    g.closePath();
}

/** Рамка аватара: контур и частицы. Рисование — в наследниках */
export class Frame {
    constructor(kind, shape) {
        Object.assign(this, { kind, shape, E: edge(shape), p: [], t: 0, next: 0, ready: true });
    }

    /** Точка контура: номер от 0 до 240 и отступ наружу */
    pt(i, off = 0) {
        const n = this.E.length;
        const k = ((i % n) + n) % n;
        const a = this.E[k | 0];
        const b = this.E[((k | 0) + 1) % n];
        const q = k % 1;
        const m = j => a[j] + (b[j] - a[j]) * q;
        return [m(0) + m(2) * off, m(1) + m(3) * off, m(2), m(3)];
    }
    // Точка контура в направлении угла (0 — вправо, −90° — вверх)
    dir(deg, off = 0) {
        const a = deg * Math.PI / 180;
        let best = 0;
        let v = -9;
        this.E.forEach((e, i) => {
            const d = (e[0] * Math.cos(a) + e[1] * Math.sin(a)) / Math.hypot(e[0], e[1]);
            if (d > v) {
                v = d;
                best = i;
            }
        });
        return this.pt(best, off);
    }

    loop(g, off) {
        g.beginPath();
        for (let i = 0; i < 240; i += 2) {
            const [x, y] = this.pt(i, typeof off === 'function' ? off(i) : off);
            g.lineTo(x, y);
        }
        g.closePath();
    }
    // Середину аватара эффект не закрывает
    hole(g, a = 1, off = -7) {
        g.globalCompositeOperation = 'destination-out';
        g.globalAlpha = a;
        this.loop(g, off);
        g.fill();
        g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
    }

    add(rate, dt, make) {
        this.next += rate * dt / 1000;
        while (this.next > 1) {
            this.next--;
            this.p.push(make());
        }
    }

    move(dt, f) {
        const s = dt / 1000;
        this.p = this.p.filter(p => {
            p.a += s;
            if (p.a >= p.l) return false;
            p.x += (p.vx || 0) * s;
            p.y += (p.vy || 0) * s;
            f(p, p.a / p.l);
            return true;
        });
    }

    petal(c, p, q) {
        c.save();
        c.translate(p.x + Math.sin(p.a * 2.4 + p.s) * 12, p.y);
        c.rotate(p.a * p.w + p.s);
        c.scale(1, .45 + .5 * Math.abs(Math.sin(p.a * 2 + p.s)));
        c.globalAlpha = Math.min(1, (1 - q) * 3, q * 8);
        c.fillStyle = p.c;
        c.beginPath();
        c.moveTo(0, -p.r);
        c.bezierCurveTo(p.r, -p.r * .6, p.r * .7, p.r * .8, 0, p.r);
        c.bezierCurveTo(-p.r * .7, p.r * .8, -p.r, -p.r * .6, 0, -p.r);
        c.fill();
        c.restore();
        c.globalAlpha = 1;
    }

    /**
     * @param {CanvasRenderingContext2D} g - холст позади аватара
     * @param {CanvasRenderingContext2D} f - холст поверх аватара
     * @param {number} dt - миллисекунды с прошлого кадра
     * @param {[string, string]} colors - цвета профиля
     */
    draw(g, f, dt, colors) {
        this.t += dt;
        this.paint(g, f, this.t / 1000, dt, colors);
    }
}
