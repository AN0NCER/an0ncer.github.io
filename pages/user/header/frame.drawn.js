import { Frame, dot, hash, hexPath, rand, shade, spark } from "./paint.js";

/** Рисованные рамки аватара: подходят к любой форме. Метод — вид рамки */
export class DrawnFrame extends Frame {
    paint(g, f, t, dt, colors) {
        // Сохранённой рамки может уже не быть
        this[this.kind]?.(g, f, t, dt, colors);
    }

    shadow(g, f, t, dt) {
        this.loop(g, i => 9 + 5 * Math.sin(i * .16 + t * 1.6));
        g.fillStyle = 'rgba(18,8,40,.9)';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = '#8C4DFF';
        g.stroke();
        this.add(70, dt, () => {
            const [x, y, nx, ny] = this.pt(rand(0, 240), 4);
            return { x, y, vx: nx * 14, vy: rand(-50, -22) + ny * 8, a: 0, l: rand(.8, 1.7), r: rand(16, 34), d: Math.random() < .5 };
        });
        this.move(dt, (p, q) => {
            if (p.d) {
                dot(g, '#1A0B38', p.x, p.y, p.r * (1 + q * .4), (1 - q) * .95);
            } else {
                g.globalCompositeOperation = 'lighter';
                dot(g, '#7B35F5', p.x, p.y, p.r * (1 - q * .5), (1 - q) * .6);
                g.globalCompositeOperation = 'source-over';
            }
        });
        this.loop(f, 0);
        f.lineWidth = 2.5;
        f.strokeStyle = `rgba(190,140,255,${.55 + .35 * Math.sin(t * 3)})`;
        f.stroke();
    }

    ice(g, f, t, dt) {
        const S = this.sh ||= Array.from({ length: 44 }, (_, i) => {
            const at = i * 240 / 44 + hash(i) * 4;
            const v = hash(i + 50);
            return { at, l: 9 + v * v * 42, w: 6 + hash(i + 9) * 9, k: rand(-.45, .45), f: v < .45 };
        });
        this.loop(g, 5);
        g.lineWidth = 20;
        g.strokeStyle = 'rgba(140,205,255,.2)';
        g.stroke();
        for (const s of S) {
            const c = s.f ? f : g;
            const [x, y, nx, ny] = this.pt(s.at, s.f ? -3 : -6);
            const tx = -ny;
            const ty = nx;
            const l = s.l * (s.f ? .6 : 1) + 6;
            const ex = x + nx * l + tx * s.k * l;
            const ey = y + ny * l + ty * s.k * l;
            const q = c.createLinearGradient(x, y, ex, ey);
            q.addColorStop(0, '#5DB4F2');
            q.addColorStop(.5, '#BFE6FF');
            q.addColorStop(1, '#fff');
            c.fillStyle = q;
            c.beginPath();
            c.moveTo(x + tx * s.w, y + ty * s.w);
            c.lineTo(ex, ey);
            c.lineTo(x - tx * s.w, y - ty * s.w);
            c.fill();
            c.fillStyle = 'rgba(255,255,255,.45)';
            c.beginPath();
            c.moveTo(x, y);
            c.lineTo(ex, ey);
            c.lineTo(x - tx * s.w, y - ty * s.w);
            c.fill();
        }
        this.loop(f, 0);
        f.lineWidth = 5;
        f.strokeStyle = 'rgba(223,243,255,.85)';
        f.stroke();
        for (let i = 0; i < 9; i++) {
            const q = (t * .5 + hash(i)) % 1;
            const [x, y] = this.pt(hash(i + 3 + Math.floor(t * .5 + hash(i))) * 240, 10 + 22 * hash(i));
            spark(f, x, y, 11 * Math.sin(q * Math.PI), '#fff', Math.sin(q * Math.PI));
        }
        this.add(9, dt, () => ({ x: rand(-120, 120), y: rand(40, 110), vx: rand(-6, 6), vy: rand(8, 18), a: 0, l: 2.2, r: rand(14, 26) }));
        this.move(dt, (p, q) => dot(g, '#CDEBFF', p.x, p.y, p.r, Math.sin(q * Math.PI) * .22));
    }

    magic(g, f, t, dt, [a, b]) {
        g.lineCap = 'round';
        const ringOf = (r, col, w) => {
            g.beginPath();
            g.arc(0, 0, r, 0, 7);
            g.lineWidth = w;
            g.strokeStyle = col;
            g.stroke();
        };
        dot(g, a, 0, 0, 168, .35 + .08 * Math.sin(t * 2));
        ringOf(153, a, 3);
        ringOf(147, '#fff', 1);
        ringOf(126, a, 2);
        g.save();
        g.rotate(t * .35);
        g.strokeStyle = '#fff';
        g.lineWidth = 2.4;
        for (let i = 0; i < 22; i++) {
            g.save();
            g.rotate(i * Math.PI / 11);
            g.translate(0, -136.5);
            g.beginPath();
            for (let j = 0; j < 4; j++) {
                const v = hash(i * 9 + j);
                const u = hash(i * 5 + j + 40);
                g.moveTo((v - .5) * 12, (u - .5) * 14);
                g.lineTo((hash(i + j * 3 + 7) - .5) * 12, (hash(i * 2 + j + 70) - .5) * 14);
            }
            g.stroke();
            g.restore();
        }
        g.restore();
        for (const s of [0, 1]) {
            g.save();
            g.rotate(-t * .22 + s * Math.PI / 3);
            g.beginPath();
            for (let i = 0; i < 3; i++) {
                g.lineTo(150 * Math.sin(i * Math.PI * 2 / 3), -150 * Math.cos(i * Math.PI * 2 / 3));
            }
            g.closePath();
            g.lineWidth = 2.4;
            g.strokeStyle = s ? b : a;
            g.stroke();
            g.restore();
        }
        for (let i = 0; i < 6; i++) {
            const q = -t * .22 + i * Math.PI / 3;
            const x = 150 * Math.sin(q);
            const y = -150 * Math.cos(q);
            dot(g, i % 2 ? b : a, x, y, 17, .9);
            g.fillStyle = '#fff';
            g.beginPath();
            g.arc(x, y, 4, 0, 7);
            g.fill();
        }
        this.add(12, dt, () => {
            const q = rand(0, 7);
            return { x: Math.cos(q) * 120, y: Math.sin(q) * 120, vy: rand(-34, -12), a: 0, l: 1.3 };
        });
        this.move(dt, (p, q) => spark(f, p.x, p.y, 8 * Math.sin(q * Math.PI), '#fff', Math.sin(q * Math.PI)));
    }

    dragon(g, f, t, dt, [a, b]) {
        const L = 168;
        const h0 = t * 26;
        const off = i => 9 + 11 * Math.sin(i * .131);
        const up = i => Math.cos(i * .131) > -.25;
        const dark = shade(a, .5);
        const mid = shade(a, .82);
        this.loop(g, 4);
        g.lineWidth = 12;
        g.strokeStyle = a;
        g.globalAlpha = .14;
        g.stroke();
        g.globalAlpha = 1;
        for (let j = L; j >= 0; j -= 1.5) {
            const i = h0 - j;
            const q = 1 - j / L;
            const w = 3 + 11 * Math.min(1, q * 1.7) * (j < 12 ? .82 + j / 66 : 1);
            const [x, y, nx, ny] = this.pt(i, off(i));
            const c = up(i) ? f : g;
            const n = Math.round(i / 1.5);
            c.fillStyle = '#0B0D11';
            c.beginPath();
            c.arc(x, y, w + 1.8, 0, 7);
            c.fill();
            this.seg ||= [];
            this.seg.push([c, x, y, w, nx, ny, n]);
        }
        for (const [c, x, y, w, nx, ny, n] of this.seg) {
            c.fillStyle = n % 4 < 2 ? a : mid;
            c.beginPath();
            c.arc(x, y, w, 0, 7);
            c.fill();
            c.fillStyle = b;
            c.beginPath();
            c.arc(x - nx * w * .62, y - ny * w * .62, w * .36, 0, 7);
            c.fill();
            if (n % 7 === 0 && w > 5) {
                c.fillStyle = b;
                c.beginPath();
                c.moveTo(x + nx * w * .6 - ny * 5, y + ny * w * .6 + nx * 5);
                c.lineTo(x + nx * (w + 9) + ny * 3, y + ny * (w + 9) - nx * 3);
                c.lineTo(x + nx * w * .6 + ny * 5, y + ny * w * .6 - nx * 5);
                c.fill();
            }
        }
        this.seg = [];
        const [x, y] = this.pt(h0 + 5, off(h0 + 5));
        const [x1, y1] = this.pt(h0 - 5, off(h0 - 5));
        f.save();
        f.translate(x, y);
        f.rotate(Math.atan2(y - y1, x - x1));
        f.lineJoin = f.lineCap = 'round';
        f.strokeStyle = b;
        f.lineWidth = 2.6;
        for (const s of [-1, 1]) {
            f.beginPath();
            f.moveTo(19, s * 6);
            f.bezierCurveTo(34, s * 18, 22 + 5 * Math.sin(t * 4), s * 28, 4 + 7 * Math.sin(t * 3 + s), s * 32);
            f.stroke();
        }
        f.fillStyle = b;
        f.strokeStyle = '#0B0D11';
        f.lineWidth = 1.8;
        for (const s of [-1, 1]) {
            f.beginPath();
            f.moveTo(-2, s * 9);
            f.quadraticCurveTo(-16, s * 14, -31, s * 25);
            f.quadraticCurveTo(-20, s * 9, -12, s * 5);
            f.closePath();
            f.fill();
            f.stroke();
        }
        f.fillStyle = a;
        f.beginPath();
        f.moveTo(-14, -11);
        f.quadraticCurveTo(4, -19, 14, -9);
        f.quadraticCurveTo(29, -9, 30, 0);
        f.quadraticCurveTo(29, 9, 14, 9);
        f.quadraticCurveTo(4, 19, -14, 11);
        f.closePath();
        f.fill();
        f.stroke();
        f.fillStyle = dark;
        for (const s of [-1, 1]) {
            f.beginPath();
            f.arc(25, s * 3.6, 1.7, 0, 7);
            f.fill();
        }
        for (const s of [-1, 1]) {
            f.fillStyle = '#0B0D11';
            f.beginPath();
            f.ellipse(6, s * 7.6, 6.4, 3.9, s * -.35, 0, 7);
            f.fill();
            f.fillStyle = '#FFF3B8';
            f.beginPath();
            f.ellipse(6.5, s * 7.8, 4.8, 2.5, s * -.35, 0, 7);
            f.fill();
            f.fillStyle = '#0B0D11';
            f.fillRect(6.6, s * 7.8 - 2.3, 1.7, 4.6);
        }
        f.restore();
    }

    cat(g, f, t) {
        const OUT = '#6B6040';
        const B = '#0B0B0E';
        const tw = Math.sin(t * .9) > .93 ? Math.sin(t * 40) * .06 : 0;
        g.lineJoin = g.lineCap = f.lineJoin = f.lineCap = 'round';
        const [tx, ty] = this.dir(38, -8);
        const s = Math.sin(t * 1.7) * 16;
        for (const [w, c] of [[25, OUT], [20, B]]) {
            g.beginPath();
            g.moveTo(tx, ty);
            g.bezierCurveTo(tx + 52, ty + 26, tx + 66 + s * .4, ty - 26, tx + 44 + s, ty - 62);
            g.lineWidth = w;
            g.strokeStyle = c;
            g.stroke();
        }
        for (const k of [-1, 1]) {
            const [x, y, nx, ny] = this.dir(-90 + k * 38, -10);
            g.save();
            g.translate(x, y);
            g.rotate(Math.atan2(nx, -ny) * .72 + tw * k);
            g.beginPath();
            g.moveTo(-34, 10);
            g.quadraticCurveTo(-26, -34, k * 13 - 4, -58);
            g.quadraticCurveTo(k * 13, -64, k * 13 + 4, -58);
            g.quadraticCurveTo(26, -34, 34, 10);
            g.closePath();
            g.fillStyle = B;
            g.fill();
            g.lineWidth = 3.4;
            g.strokeStyle = OUT;
            g.stroke();
            g.beginPath();
            g.moveTo(-18, 6);
            g.quadraticCurveTo(-14, -22, k * 10, -42);
            g.quadraticCurveTo(14, -22, 18, 6);
            g.fillStyle = '#8ED08F';
            g.fill();
            g.restore();
        }
        for (const k of [-1, 1]) {
            const [x, y, nx, ny] = this.dir(90 + k * 27, -5 + 1.5 * Math.sin(t * 2 + k));
            f.save();
            f.translate(x, y);
            f.rotate(Math.atan2(nx, -ny) + Math.PI);
            f.beginPath();
            f.ellipse(0, 0, 21, 16, 0, 0, 7);
            f.fillStyle = B;
            f.fill();
            f.lineWidth = 3;
            f.strokeStyle = OUT;
            f.stroke();
            f.lineWidth = 2.4;
            for (const d of [-7, 7]) {
                f.beginPath();
                f.moveTo(d, -14);
                f.lineTo(d, -5);
                f.stroke();
            }
            f.restore();
        }
    }

    wings(g, f, t, dt, [a, b]) {
        const fl = Math.sin(t * 2.1) * .12;
        for (const k of [-1, 1]) {
            g.save();
            g.scale(k, 1);
            g.translate(58, 18);
            for (const [row, n, len, w, c0] of [[0, 9, 118, 19, a], [1, 7, 84, 17, null], [2, 5, 52, 14, null]]) {
                for (let i = 0; i < n; i++) {
                    const q = -1.42 + i * (1.6 / n) + fl * (1 - i / n * .5);
                    const l = len * (1 - (i / (n - 1)) ** 1.3 * .5);
                    g.save();
                    g.rotate(q);
                    const p = g.createLinearGradient(20, 0, l + 20, 0);
                    p.addColorStop(0, '#fff');
                    p.addColorStop(.55, row ? '#F2F6FF' : '#DDE8FF');
                    p.addColorStop(.8, row ? '#E4EDFF' : '#C5D8FF');
                    p.addColorStop(1, c0 || '#B9CEF7');
                    g.fillStyle = p;
                    g.globalAlpha = row ? .96 : 1;
                    g.beginPath();
                    g.moveTo(8, 0);
                    g.quadraticCurveTo(l * .6, -w * 1.1, l + 20, 0);
                    g.quadraticCurveTo(l * .6, w * .9, 8, 0);
                    g.fill();
                    g.strokeStyle = 'rgba(40,60,110,.28)';
                    g.lineWidth = 1;
                    g.stroke();
                    g.restore();
                }
            }
            g.restore();
        }
        this.add(1.6, dt, () => {
            const k = Math.random() < .5 ? -1 : 1;
            return { x: k * rand(95, 140), y: rand(-60, 0), vx: rand(-8, 8), vy: rand(20, 32), a: 0, l: 3.2, r: rand(6, 9), w: rand(-1, 1), s: rand(0, 6), c: '#F2F6FF' };
        });
        this.move(dt, (p, q) => this.petal(f, p, q));
        this.loop(f, 0);
        f.lineWidth = 2.5;
        f.strokeStyle = 'rgba(255,255,255,.75)';
        f.stroke();
    }

    comb(g, f, t, dt, [a, b]) {
        const r = 13;
        const S = this.cells ||= (() => {
            const L = [];
            const sx = r * 1.7320508;
            const sy = r * 1.5;
            for (let y = -8; y <= 8; y++) {
                for (let x = -7; x <= 7; x++) {
                    const X = (x + (y & 1) / 2) * sx;
                    const Y = y * sy;
                    let d = 1e9;
                    let at = 0;
                    this.E.forEach((e, i) => {
                        const q = (X - e[0]) * e[2] + (Y - e[1]) * e[3];
                        const h = Math.hypot(X - e[0], Y - e[1]);
                        if (h < Math.abs(d)) {
                            d = q < 0 ? -h : h;
                            at = i;
                        }
                    });
                    if (d > -9 && d < 42 && Math.hypot(X, Y) < 156) {
                        L.push([X, Y, at, d]);
                    }
                }
            }
            return L;
        })();
        for (const [x, y, at, d] of S) {
            const w = Math.max(0, Math.sin(at / 240 * Math.PI * 4 - t * 2.2 + d * .05)) ** 3;
            const u = Math.max(0, Math.sin(at / 240 * Math.PI * 2 + t * 1.3)) ** 6;
            const on = Math.max(w, u);
            const far = Math.max(0, 1 - Math.max(0, d) / 46);
            hexPath(g, x, y, r * .9 * (.55 + .45 * Math.max(far, on)));
            g.globalAlpha = .28 * far + .72 * on;
            g.fillStyle = on > .12 ? (w > u ? a : b) : '#2B313B';
            g.fill();
            if (on > .8) {
                g.globalAlpha = (on - .8) * 4;
                g.strokeStyle = '#fff';
                g.lineWidth = 1.6;
                g.stroke();
            }
        }
        g.globalAlpha = 1;
    }

    water(g, f, t, dt, [a, b]) {
        [[26, .22, b, 1.1], [19, .42, a, -1.4], [11, .85, shade(a, .85), 1.7]].forEach(([o, al, c, s], k) => {
            this.loop(g, i => {
                const q = i / 240 * Math.PI * 2;
                return o * .55 + 7 * Math.sin(q * 5 + t * s * 1.6 + k) + 5 * Math.sin(q * 3 - t * s) + 3 * Math.sin(q * 9 + t * 2.2);
            });
            g.globalAlpha = al;
            g.fillStyle = c;
            g.fill();
            g.globalAlpha = Math.min(1, al * 1.4);
            g.lineWidth = 1.8;
            g.strokeStyle = '#fff';
            g.stroke();
            g.globalAlpha = 1;
        });
        this.add(5, dt, () => {
            const [x, y, nx, ny] = this.pt(rand(0, 240), 14);
            return { x, y, vx: nx * rand(14, 32), vy: ny * rand(14, 32) - 12, a: 0, l: rand(.8, 1.5), r: rand(3, 7) };
        });
        this.move(dt, (p, q) => {
            p.vy += dt * .05;
            const c = f;
            c.globalAlpha = 1 - q;
            c.fillStyle = a;
            c.beginPath();
            c.arc(p.x, p.y, p.r * (1 - q * .4), 0, 7);
            c.fill();
            c.fillStyle = '#fff';
            c.beginPath();
            c.arc(p.x - p.r * .3, p.y - p.r * .3, p.r * .28, 0, 7);
            c.fill();
            c.globalAlpha = 1;
        });
    }

    neon(g, f, t, dt, [a, b]) {
        const fl = Math.sin(t * 13) > .96 || t % 5 < .07 ? .35 : 1;
        [[8, a, 1], [19, b, fl]].forEach(([o, c, al], k) => {
            const tube = (from, n, w, col, q) => {
                g.beginPath();
                for (let i = 0; i <= n; i += 2) {
                    const p = this.pt(from + i, o);
                    g.lineTo(p[0], p[1]);
                }
                g.lineWidth = w;
                g.strokeStyle = col;
                g.globalAlpha = q * al;
                g.stroke();
            };
            g.lineCap = g.lineJoin = 'round';
            const s = (k ? -1 : 1) * t * 34;
            for (const [w, q] of [[22, .1], [13, .2], [6, .95]]) {
                for (const h of [0, 120]) {
                    tube(s + h, 96, w, c, q);
                }
            }
            for (const h of [0, 120]) {
                tube(s + h, 96, 2, '#fff', .9);
            }
        });
        g.globalAlpha = 1;
    }

    pixel(g, f, t, dt, [a, b]) {
        const z = 9;
        const S = this.cells ||= (() => {
            const L = [];
            for (let y = -17; y <= 17; y++) {
                for (let x = -17; x <= 17; x++) {
                    const X = x * z;
                    const Y = y * z;
                    let h = 1e9;
                    let d = 0;
                    let at = 0;
                    this.E.forEach((e, i) => {
                        const q = Math.hypot(X - e[0], Y - e[1]);
                        if (q < h) {
                            h = q;
                            d = (X - e[0]) * e[2] + (Y - e[1]) * e[3];
                            at = i;
                        }
                    });
                    if (d > -4 && h < 40) {
                        L.push([X, Y, at, h, x * 31 + y * 17]);
                    }
                }
            }
            return L;
        })();
        const k = Math.floor(t * 9);
        for (const [x, y, at, h, s] of S) {
            const run = ((at - k * 5) % 120 + 120) % 120;
            const v = hash(s + Math.floor(t * 3 + hash(s) * 9));
            const near = h < 9;
            const on = near ? 1 : v > .52 + h / 85 ? .9 : 0;
            if (!on) continue;
            g.fillStyle = run < 18 ? '#fff' : run < 60 ? a : v > .8 ? '#fff' : near ? shade(a, .55) : b;
            g.globalAlpha = near ? 1 : .85 * (1 - h / 60);
            g.fillRect(x - z / 2, y - z / 2, z - 1, z - 1);
        }
        g.globalAlpha = 1;
    }

    gold(g, f, t, dt) {
        const q = g.createLinearGradient(-100, 110, 100, -110);
        ['#7A4E12', '#F6D568', '#B67A1E', '#FFF3B8', '#C98F2A', '#FFE07A', '#7A4E12'].forEach((c, i) => q.addColorStop(i / 6, c));
        this.loop(g, 11);
        g.fillStyle = q;
        g.fill();
        this.loop(g, 6.5);
        g.lineWidth = 2;
        g.strokeStyle = 'rgba(70,40,5,.75)';
        g.stroke();
        for (let i = 0; i < 48; i++) {
            const p = this.pt(i * 5, 13.5);
            g.fillStyle = q;
            g.beginPath();
            g.arc(p[0], p[1], 3.2, 0, 7);
            g.fill();
        }
        for (let i = 0; i < 6; i++) {
            const [x, y, nx, ny] = this.dir(-90 + i * 60, 12);
            const s = i % 3 ? 11 : 19;
            f.save();
            f.translate(x, y);
            f.rotate(Math.atan2(nx, -ny));
            f.beginPath();
            f.moveTo(0, -s * 1.35);
            f.lineTo(s * .8, 0);
            f.lineTo(0, s * .9);
            f.lineTo(-s * .8, 0);
            f.closePath();
            f.fillStyle = '#FFE28A';
            f.fill();
            f.lineWidth = 2;
            f.strokeStyle = '#7A4E12';
            f.stroke();
            f.fillStyle = i % 3 ? '#FFF6CF' : '#2393F1';
            f.beginPath();
            f.moveTo(0, -s * .7);
            f.lineTo(s * .4, 0);
            f.lineTo(0, s * .45);
            f.lineTo(-s * .4, 0);
            f.fill();
            f.restore();
        }
        f.lineCap = 'round';
        for (const [w, al] of [[13, .16], [6, .45], [2.4, 1]]) {
            f.beginPath();
            for (let i = 0; i < 26; i += 2) {
                const p = this.pt(t * 62 + i, 7);
                f.lineTo(p[0], p[1]);
            }
            f.lineWidth = w;
            f.strokeStyle = '#FFFBE6';
            f.globalAlpha = al;
            f.stroke();
        }
        f.globalAlpha = 1;
        for (let i = 0; i < 8; i++) {
            const v = t * .55 + hash(i);
            const z = v % 1;
            const [x, y] = this.pt(hash(i * 3 + Math.floor(v)) * 240, 8 + 26 * hash(i + Math.floor(v)));
            spark(f, x, y, 15 * Math.sin(z * Math.PI), '#FFF3B8', Math.sin(z * Math.PI));
        }
    }
}
